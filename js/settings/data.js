// 眠花糖机 — 设置 → 辅助功能 → 数据管理：占用圆环、导入备份；最后画一次聊天列表

// =============================================
// 设置 — 数据管理：占用分析圆环 + 备份 / 导入（全部 mphone_ 数据）
// =============================================
(function() {
  var exportRow = document.getElementById('dataBackupExport');
  var importRow = document.getElementById('dataTransferRow');
  var importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = '.json,.txt,.gz,application/json,text/plain,application/gzip';   // 安卓分享出去的备份可能是 .txt
  importInput.style.display = 'none';
  document.body.appendChild(importInput);

  // 占用分类：按数据 key 归类，所有 key 里的图片单独统计
  var DATA_GROUPS = [
    { name: '聊天记录', color: '#E8909E', keys: ['mphone_chat_histories', 'mphone_drama_histories'] },
    { name: '媒体附件',     color: '#9BB8D8', keys: null },
    { name: '角色',     color: '#C4A6DC', keys: ['mphone_chars', 'mphone_unread', 'mphone_auto_next'] },
    { name: '动态',     color: '#F2C28C', keys: ['mphone_feed', 'mphone_feed_cover'] },
    { name: '笔记',     color: '#A8D4B8', keys: ['mphone_notes_shelves'] },
    { name: '世界书',   color: '#E0B8A0', keys: ['mphone_worldbook', 'mphone_wb_folders'] },
    { name: '记忆', color: '#83B7BE', keys: ['mphone_memories','mphone_memory_days','mphone_mem_know','mphone_mem_milestones','mphone_mem_fading'] },
    { name: '其他',     color: '#D6D0D6', keys: [] }
  ];

  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  // 按 JSON 的 UTF-8 字节数估算。附件只计入一个类别，角色明细是同一批数据的另一种视图。
  function analyze() {
    var sizes = DATA_GROUPS.map(function() { return 0; });
    var sessions = new Map(), media = new Map(), seen = new Set(), duplicate = 0, packedSize = 0;
    var encoder = new TextEncoder(), buffer = new Uint8Array(16384);
    function bytes(s) {
      var n = 0;
      while (s.length) {
        var step = encoder.encodeInto(s, buffer);
        n += step.written;
        s = s.slice(step.read);
      }
      return n;
    }
    function count(v, kind) {
      if (typeof v === 'string') {
        var match = /^data:(image|audio|video)\//i.exec(v);
        if (!match) return bytes(JSON.stringify(v));
        var size = /;base64,[a-z0-9+/=]+$/i.test(v) ? v.length : bytes(JSON.stringify(v)) - 2;
        var name = match[1] === 'audio' ? '语音与音频' : match[1] === 'video' ? '视频' : kind || '其他图片';
        media.set(name, (media.get(name) || 0) + size);
        if (seen.has(v)) duplicate += size;
        else {
          seen.add(v);
          var comma = v.indexOf(',');
          packedSize += /;base64,[a-z0-9+/]+={0,2}$/i.test(v)
            ? comma + 1 + Math.floor((v.length - comma - 1) * 0.75) - (v.endsWith('==') ? 2 : v.endsWith('=') ? 1 : 0)
            : size;
        }
        return size + 2;
      }
      if (!v || typeof v !== 'object' || v.toJSON) return bytes(JSON.stringify(v) || 'null');
      var n = 2;
      if (Array.isArray(v)) {
        for (var i = 0; i < v.length; i++) n += (i ? 1 : 0) + count(v[i], kind);
      } else {
        var first = true;
        Object.keys(v).forEach(function(k) {
          if (['undefined','function','symbol'].includes(typeof v[k])) return;
          var label = k === 'sticker' ? '聊天表情包' : k === 'photoVersions' ? '历史生图' :
            k === 'imgSrc' && (v.imageInfo || v.textImg || v.photoVersions) && kind !== '历史生图' ? '当前生图' : kind;
          n += (first ? 1 : 2) + bytes(JSON.stringify(k)) + count(v[k], label);
          first = false;
        });
      }
      return n;
    }
    function mediaTotal() {
      var n = 0;
      media.forEach(function(size) { n += size; });
      return n;
    }
    mphoneStore.keys().forEach(function(k) {
      var value = mphoneStore.load(k, null);
      var gi = DATA_GROUPS.findIndex(function(g) { return g.keys?.includes(k); });
      if (gi < 0) gi = sizes.length - 1;
      var before = mediaTotal(), total = 0;
      if (gi === 0 && value && typeof value === 'object') {
        total = 2;
        Object.keys(value).forEach(function(id, i) {
          var size = count(value[id], '聊天图片');
          sessions.set(id, (sessions.get(id) || 0) + size);
          total += (i ? 2 : 1) + bytes(JSON.stringify(id)) + size;
        });
      } else total = count(value, k === 'mphone_stickers' ? '表情包图片' : '');
      var attachments = mediaTotal() - before;
      sizes[1] += attachments;
      sizes[gi] += total - attachments;
    });
    var detail = document.getElementById('dataBreakdown');
    if (!detail) {
      detail = document.createElement('div');
      detail.id = 'dataBreakdown';
      detail.className = 'data-quota';
      detail.style.fontSize = '12px';
      document.getElementById('dataLegend').after(detail);
    }
    detail.replaceChildren();
    function section(title, entries) {
      if (!entries.size) return;
      var fold = document.createElement('details'), summary = document.createElement('summary');
      summary.textContent = title;
      fold.appendChild(summary);
      Array.from(entries).sort(function(a,b) { return b[1]-a[1]; }).forEach(function(pair) {
        var row = document.createElement('div'), label = pair[0];
        if (entries === sessions) {
          var c = charList.find(function(item) { return String(item.id) === label; });
          label = c?.charAlias || c?.charName || '未匹配会话';
        }
        row.style.overflowWrap = 'anywhere';
        row.textContent = label + ' · ' + fmtBytes(pair[1]);
        fold.appendChild(row);
      });
      detail.appendChild(fold);
    }
    section('按会话查看（原始大小，含附件）', sessions);
    section('按附件类型查看（原始大小）', media);
    var active = mphoneStore.mediaEnabled();
    var box = document.createElement('div');
    box.style.cssText = 'margin:10px 0;padding:12px;border-radius:12px;background:rgba(173,99,125,.07);line-height:1.65';
    var title = document.createElement('strong');
    title.textContent = active ? '本地附件库 · 已启用' : '本地附件库 · 试用';
    var info = document.createElement('div');
    info.textContent = '原始数据中重复附件 ' + fmtBytes(duplicate) + '。' +
      (active ? '相同原件已共用。' : '相同原件只存一份，保留图片和音频原有质量。') +
      '完整备份仍含全部原件。';
    var estimate = document.createElement('div');
    estimate.textContent = (active ? '共用后附件约 ' : '预计附件从 ' + fmtBytes(mediaTotal()) + ' 降至 ') +
      fmtBytes(packedSize) + '（不含索引）';
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'mediaLibrarySwitch';
    button.className = 'data-library-switch';
    button.style.cssText = 'display:block;width:100%;min-height:40px;margin-top:8px;border:none;border-radius:10px;background:#99556d;color:white;font-size:13px';
    button.textContent = active ? '恢复原存储方式' : '启用附件库';
    if (!mphoneStore.usingIndexedDB() || !window.crypto?.randomUUID) {
      button.disabled = true;
      button.textContent = '当前环境不支持附件库';
    }
    button.onclick = function() {
      openConfirm(active ? '恢复原存储方式？' : '已保存完整备份？', async function() {
        button.disabled = true;
        button.textContent = '正在处理，请保持页面打开…';
        try {
          await mphoneStore.switchMedia(!active);
          renderUsage();
          showToast(active ? '已恢复原存储方式' : '已启用附件库', 'success');
        } catch (err) {
          renderUsage();
          showToast('切换失败，未改变存储方式。请检查可用空间并关闭其他窗口。', 'error');
        }
      }, {
        desc: (active ? '将每处引用还原为原件，需要更多空间。' : '请先导出并保存完整备份。旧版程序无法直接读取附件库。') +
          '请关闭其他小手机窗口，操作期间保持页面打开。空间不足时会回滚。',
        okText: active ? '确认恢复' : '已备份，启用', wait: 3
      });
    };
    box.append(title, estimate, info, button);
    detail.appendChild(box);
    if (active) sizes[1] = packedSize;
    var label = document.querySelector('.data-donut-center small');
    if (label) label.textContent = active ? '共用估算' : '原始估算';
    detail.appendChild(document.createTextNode('会话和附件明细有重叠。估算值与实际磁盘占用可能不同。'));
    return sizes;
  }

  function renderUsage() {
    var sizes = analyze();
    var total = sizes.reduce(function(a, b) { return a + b; }, 0);
    var svg = document.getElementById('dataDonut');
    var R = 15.915;   // 周长 ≈ 100，便于按百分比画弧
    var html = '<circle cx="21" cy="21" r="' + R + '" fill="none" stroke="rgba(0,0,0,0.06)" stroke-width="5"></circle>';
    var offset = 0;
    sizes.forEach(function(s, i) {
      if (!total || !s) return;
      var pct = s / total * 100;
      html += '<circle cx="21" cy="21" r="' + R + '" fill="none" stroke="' + DATA_GROUPS[i].color + '" stroke-width="5"' +
              ' stroke-dasharray="' + pct.toFixed(3) + ' ' + (100 - pct).toFixed(3) + '" stroke-dashoffset="' + (-offset).toFixed(3) + '"></circle>';
      offset += pct;
    });
    svg.innerHTML = html;
    document.getElementById('dataTotal').textContent = fmtBytes(total);

    var legend = document.getElementById('dataLegend');
    legend.innerHTML = '';
    sizes.forEach(function(s, i) {
      if (!s) return;
      var item = document.createElement('span');
      item.className = 'data-legend-item';
      item.innerHTML = '<span class="data-legend-dot" style="background:' + DATA_GROUPS[i].color + '"></span>';
      item.appendChild(document.createTextNode(DATA_GROUPS[i].name + ' ' + fmtBytes(s)));
      legend.appendChild(item);
    });

    var quota = document.getElementById('dataQuota');
    var mode = mphoneStore.usingIndexedDB() ? '存储方式：IndexedDB' : '存储方式：localStorage（约 5MB 上限）';
    quota.textContent = mode;
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function(est) {
        if (est && est.quota) quota.textContent = mode + ' · 浏览器可用配额约 ' + fmtBytes(est.quota);
      }).catch(function() {});
    }
  }

  // 只在打开数据管理所在页时统计，切换主 API 时无需遍历所有聊天和图片。
  var assistTab = document.querySelector('#settingsSubnav [data-stab="assist"]');
  var usageTimer = null;
  function queueUsage() {
    clearTimeout(usageTimer);
    usageTimer = setTimeout(function() {
      if (assistTab.classList.contains('active') && document.getElementById('settingsScreen').classList.contains('active')) renderUsage();
    }, 60);
  }
  assistTab.addEventListener('click', queueUsage);
  dockSettings.addEventListener('click', queueUsage);

  // 导出：选「分享 / 下载」（见 js/settings/backup.js）
  exportRow.addEventListener('click', function() { openBackupExport(); });

  importRow.addEventListener('click', function() {
    openConfirm('导入备份', function() {
      importInput.value = '';
      importInput.click();
    }, {
      storageChoice: true,
      okText: '导入本机备份',
      alt: '其他小手机',
      onAlt: xfOpen
    });
  });

  importInput.addEventListener('change', function() {
    var file = this.files && this.files[0];
    if (!file) return;
    readBackupText(file).then(function(text) {
      var section = parseSectionBackup(text);
      if (section) { confirmBackupSection(section); return; }
      var data = parseFullBackup(text);
      confirmFullBackup(data, file.name, function() {
        restoreFullBackup(data, '恢复成功');
      });
    }).catch(function() {
      showToast('✗ 文件格式不正确或无法读取', 'error');
    });
  });
})();

// 初始渲染聊天角色列表
renderChatCharList();
