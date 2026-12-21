// 本地存储：同步读取内存，批量写入 IndexedDB，无法打开时使用 localStorage。
var mphoneStore = (function() {
  var DB_NAME = mphoneStoragePrefix + 'mphone', STORE = 'kv';
  var cache = Object.create(null);
  var dirty = new Set();
  var db = null;
  var flushTimer = null;
  var lastWrite = Promise.resolve();
  var restoring = null;
  var awaitingReload = false;
  var saveListeners = [];
  var warned = false;

  function warn() {
    if (warned) return;
    warned = true;
    setTimeout(function() {
      if (typeof showToast === 'function') showToast('✗ 存储空间不足或写入失败，部分数据未保存', 'error');
    }, 0);
  }

  function readLegacy() {
    var out = Object.create(null);
    try {
      mphoneLocal.keys().forEach(function(k) {
        if (k.indexOf('mphone_') !== 0) return;
        var raw = mphoneLocal.getItem(k);
        try { out[k] = JSON.parse(raw); } catch (_) { out[k] = raw; }
      });
    } catch (_) {}
    return out;
  }

  function openDb() {
    return new Promise(function(resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function() { req.result.createObjectStore(STORE); };
      req.onsuccess = function() { resolve(req.result); };
      req.onerror = function() { reject(req.error); };
    });
  }

  // 数组键与应用的字符串键隔离。内存和 V2 备份继续使用原始 data URL。
  var LIB = ['media-index'], mediaIndex = null, mediaIds = new Map(), switching = null;
  function encodeBytes(bytes) {
    var pieces = [];
    for (var i = 0; i < bytes.length; i += 24576) {
      pieces.push(btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + 24576))));
    }
    return pieces.join('');
  }

  // 只收录能原样往返的完整附件，保留原始 MIME、大小写和所有字节。
  function binary(src) {
    var comma = src.indexOf(',');
    if (comma < 0 || !/^data:(image|audio|video)\/[^,]*;base64$/i.test(src.slice(0, comma))) return null;
    var body = src.slice(comma + 1), raw;
    try { raw = atob(body); } catch (_) { return null; }
    if (!raw.length || btoa(raw) !== body) return null;
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return { header: src.slice(0, comma + 1), bytes: bytes };
  }

  function original(record) {
    if (!(record?.bytes instanceof Uint8Array)) throw new Error('附件原件缺失');
    return record.header + encodeBytes(record.bytes);
  }

  function usedIds(index) {
    var used = new Set();
    if (index) index.forEach(function(ids) { ids.forEach(function(id) { used.add(id); }); });
    return used;
  }

  function pruneIds() {
    var used = usedIds(mediaIndex);
    mediaIds.forEach(function(id, src) { if (!used.has(id)) mediaIds.delete(src); });
  }

  // Map 中的标记与正文共享对象身份，不把用户输入的文本或同名字段解释成引用。
  function pack(value, store, fresh, verify) {
    var tokens = new Map(), refs = new Map();
    function visit(v) {
      if (typeof v === 'string' && /^data:(image|audio|video)\//i.test(v)) {
        var id = mediaIds.get(v);
        if (!id) {
          var record = binary(v);
          if (!record) return v;
          id = crypto.randomUUID();
          mediaIds.set(v, id);
          var key = ['media', id];
          store.add(record, key);
          if (verify) store.get(key).onsuccess = function(e) {
            if (original(e.target.result) !== v) store.transaction.abort();
          };
        }
        if (!tokens.has(id)) {
          var token = {};
          tokens.set(id, token);
          refs.set(token, id);
        }
        return tokens.get(id);
      }
      if (Array.isArray(v)) return v.map(visit);
      if (!v || typeof v !== 'object' || Object.prototype.toString.call(v) !== '[object Object]') return v;
      var out = Object.create(null);
      Object.keys(v).forEach(function(k) { out[k] = visit(v[k]); });
      return out;
    }
    var root = visit(value);
    if (!refs.size) return value;
    tokens.forEach(function(_, id) { fresh.push(id); });
    return new Map([[root, refs]]);
  }

  function unpack(value, sources) {
    if (!(value instanceof Map)) return value;
    var entry = value.entries().next().value, refs = entry[1];
    function visit(v) {
      if (!v || typeof v !== 'object') return v;
      if (refs.has(v)) {
        var src = sources.get(refs.get(v));
        if (!src) throw new Error('无法读取附件');
        return src;
      }
      if (Array.isArray(v)) return v.map(visit);
      if (Object.prototype.toString.call(v) === '[object Object]') {
        Object.keys(v).forEach(function(k) { v[k] = visit(v[k]); });
      }
      return v;
    }
    return visit(entry[0]);
  }

  function readAll(conn) {
    return new Promise(function(resolve, reject) {
      var out = Object.create(null), sources = new Map();
      var tx = conn.transaction(STORE, 'readonly');
      tx.objectStore(STORE).openCursor().onsuccess = function(e) {
        var cur = e.target.result;
        if (!cur) return;
        var k = cur.key;
        if (typeof k === 'string') out[k] = cur.value;
        else if (k[0] === 'media-index') { mediaIndex = new Map(cur.value.keys); mediaIndex.rev = cur.value.rev; }
        else if (k[0] === 'media') {
          var src = original(cur.value);
          sources.set(k[1], src);
          mediaIds.set(src, k[1]);
        }
        cur.continue();
      };
      tx.oncomplete = function() {
        try {
          Object.keys(out).forEach(function(k) { out[k] = unpack(out[k], sources); });
          resolve(out);
        } catch (err) { reject(err); }
      };
      tx.onabort = function() { reject(tx.error || new Error('无法读取本地数据')); };
    });
  }

  // 每次写入、迁移和回退均在单个事务完成。跨窗口写入冲突时拒绝覆盖。
  function writeIndexed(keys, values, replace, toggle) {
    return new Promise(function(resolve, reject) {
      var previousIds = replace ? new Map(mediaIds) : null;
      var tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE);
      var enabled = toggle === undefined ? !!mediaIndex : toggle;
      var index = enabled ? new Map(replace ? [] : mediaIndex) : null;
      var old = usedIds(mediaIndex), failure;
      tx.oncomplete = function() { mediaIndex = index; pruneIds(); resolve(); };
      tx.onabort = function() { if (previousIds) mediaIds = previousIds; pruneIds(); reject(failure || tx.error || new Error('无法写入本地数据')); };
      function put(k, v) {
        var ids = [];
        if (v === undefined) store.delete(k);
        else {
          var payload = enabled ? pack(v, store, ids, toggle === true) : v;
          if (toggle === true && !ids.length) return;
          store.put(payload, k);
          if (toggle === true) {
            store.get(k).onsuccess = function(e) {
              var entry = e.target.result.entries().next().value;
              var pending = new Set(ids);
              function check(node) {
                if (!node || typeof node !== 'object') return;
                if (entry[1].has(node)) pending.delete(entry[1].get(node));
                else Object.keys(node).forEach(function(key) { check(node[key]); });
              }
              check(entry[0]);
              if (pending.size) tx.abort();
            };
          }
        }
        if (index) {
          if (ids.length) index.set(k, ids);
          else index.delete(k);
        }
      }
      function finish() {
        if (index) {
          if (!replace && toggle === undefined && !keys.some(function(k) {
            return mediaIndex.has(k) || index.has(k);
          })) {
            index.rev = mediaIndex.rev;
            return;
          }
          index.rev = crypto.randomUUID();
          store.put({ rev: index.rev, keys: Array.from(index) }, LIB);
        } else if (mediaIndex) store.delete(LIB);
        var keep = usedIds(index);
        if (!replace) old.forEach(function(id) { if (!keep.has(id)) store.delete(['media', id]); });
      }
      store.get(LIB).onsuccess = function(e) {
        if (e.target.result?.rev !== mediaIndex?.rev) {
          failure = new Error('其他窗口已更新附件库，请重新打开');
          tx.abort();
          return;
        }
        if (toggle !== undefined) {
          var sources = new Map();
          mediaIds.forEach(function(id, src) { sources.set(id, src); });
          // 从事务内的最新记录迁移，不用可能滞后的页面快照覆盖数据库。
          store.openCursor(IDBKeyRange.bound('', [], false, true)).onsuccess = function(event) {
            var cur = event.target.result;
            if (!cur) { finish(); return; }
            var v = cur.value;
            if (enabled) put(cur.key, v);
            else if (v instanceof Map) put(cur.key, unpack(v, sources));
            cur.continue();
          };
          return;
        }
        if (replace) { store.clear(); mediaIds.clear(); }
        keys.forEach(function(k) { put(k, values[k]); });
        finish();
      };
    });
  }

  function switchMedia(enable) {
    if (!db || !window.crypto?.randomUUID || switching || restoring || awaitingReload || enable === !!mediaIndex) {
      return Promise.reject(new Error('当前无法切换附件库'));
    }
    switching = flush().then(function() {
      if (dirty.size) throw new Error('仍有数据待保存，请稍后重试');
      return writeIndexed([], null, false, enable);
    }).finally(function() {
      switching = null;
      if (dirty.size) scheduleFlush();
    });
    return switching;
  }

  function writeLocal(key, value) {
    if (value === undefined) mphoneLocal.removeItem(key);
    else mphoneLocal.setItem(key, JSON.stringify(value));
  }

  // localStorage 没有事务。写入中途失败时，用原始文本逐项还原。
  function replaceLocal(data) {
    var keys = new Set(Object.keys(readLegacy()).concat(Object.keys(cache), Object.keys(data)));
    var previous = [];
    try {
      keys.forEach(function(k) {
        var raw = mphoneLocal.getItem(k);
        writeLocal(k, data[k]);
        previous.push([k, raw]);
      });
    } catch (err) {
      for (var i = previous.length - 1; i >= 0; i--) {
        var entry = previous[i];
        if (entry[1] === null) mphoneLocal.removeItem(entry[0]);
        else mphoneLocal.setItem(entry[0], entry[1]);
      }
      throw err;
    }
  }

  function flush() {
    clearTimeout(flushTimer);
    flushTimer = null;
    if (switching) return switching.catch(function() {});
    if (restoring || awaitingReload) return lastWrite;
    if (!dirty.size) return lastWrite;
    var keys = Array.from(dirty);
    dirty.clear();
    if (!db) {
      keys.forEach(function(k) {
        try { writeLocal(k, cache[k]); } catch (_) { dirty.add(k); warn(); }
      });
      return lastWrite;
    }
    lastWrite = lastWrite.then(function() { return writeIndexed(keys, cache, false); }).catch(function() {
      keys.forEach(function(k) { dirty.add(k); });
      warn();
    });
    return lastWrite;
  }

  function scheduleFlush() {
    if (!restoring && !flushTimer) flushTimer = setTimeout(flush, 250);
  }

  function replaceAll(data) {
    if (switching || restoring || awaitingReload) return Promise.reject(new Error('正在恢复另一份备份'));
    clearTimeout(flushTimer);
    flushTimer = null;
    restoring = lastWrite.then(function() {
      var before = dirty;
      dirty = new Set();
      return Promise.resolve().then(function() {
        if (db) return writeIndexed(Object.keys(data), data, true);
        replaceLocal(data);
      }).then(function() {
        // 当前界面仍持有恢复之前的对象。刷新前的后台保存不能覆盖刚恢复的数据。
        awaitingReload = true;
        dirty.clear();
        cache = data;
      }, function(err) {
        before.forEach(function(k) { dirty.add(k); });
        throw err;
      });
    }).finally(function() {
      restoring = null;
      if (dirty.size) scheduleFlush();
    });
    return restoring;
  }

  document.addEventListener('visibilitychange', function() { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);

  return {
    init: function() {
      return openDb().then(function(conn) {
        db = conn;
        return readAll(conn);
      }).then(function(all) {
        cache = all;
        // 仅在首次使用 IndexedDB 时迁入旧数据，保留 localStorage 原件。
        if (!Object.keys(all).length) {
          cache = readLegacy();
          if (!Object.keys(cache).length) return;
          return writeIndexed(Object.keys(cache), cache, false).catch(warn);
        }
      }).then(function() {
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function() {});
      }).catch(function() {
        if (db) {
          db.close();
          document.body.textContent = '本地数据读取失败，已暂停写入。请重新打开小手机，不要清除数据。';
          throw new Error('读取本地数据失败');
        }
        db = null;
        cache = readLegacy();
      });
    },
    load: function(key, def) {
      return cache[key] === undefined ? def : cache[key];
    },
    save: function(key, val, options) {
      if (awaitingReload) return false;
      // trusted: 调用方保证 val 不会再被外部修改，可跳过深拷贝
      if (options && options.trusted) {
        cache[key] = val;
      } else {
        cache[key] = val === undefined ? undefined : JSON.parse(JSON.stringify(val));
      }
      dirty.add(key);
      scheduleFlush();
      saveListeners.forEach(function(fn) { fn(key); });
      return true;
    },
    remove: function(key) {
      if (awaitingReload) return;
      cache[key] = undefined;
      dirty.add(key);
      scheduleFlush();
    },
    onSave: function(fn) { saveListeners.push(fn); },
    keys: function() {
      return Object.keys(cache).filter(function(k) { return cache[k] !== undefined; });
    },
    mediaEnabled: function() { return !!mediaIndex; },
    switchMedia: switchMedia,
    replaceAll: replaceAll,
    usingIndexedDB: function() { return !!db; },
    flush: flush,
    hasPending: function(key) { return dirty.has(key); }
  };
})();
