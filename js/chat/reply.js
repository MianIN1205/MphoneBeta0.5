// 眠花糖机 — 收到回复：拆成多条（|||、撤回、表情包、日程）、发送和生成中的 ⏹、重新生成

// 取出 <status>…</status>。角色有时忘了写结尾：遇到 |||、别的标记或者到结尾，就算状态结束
var STATUS_RE = /<status>([\s\S]*?)(?:<\/status>|(?=\|\|\||<\/?(?:签名|个性签名|网名|情绪|拍一拍|前情|记忆|日程|提醒|闹钟|撤回)[\s>\/])|$)/i;
function takeStatus(text) {
  var status = '';
  text = String(text || '').replace(STATUS_RE, function(_, s) { status = s.trim(); return ''; });
  return { text: text.replace(/\s+$/, ''), status: status };
}

// 把角色的一次原始回复拆成多条消息（||| 分隔）并取出 <status>，写入记录并显示
// =============================================
// 回复里的标签表：角色在回复里写的、不该让用户看到的标签都登记在这里，只登记这一次。
// · names：标签名。边生成边出的预览里一律藏掉（replyHideTags），写了一半的也藏
// · take：正式收到时取走并做事的函数名（私聊的回复和主动消息都走 replyTakeTags；群里不取）
// 没有 take 的由 commitAssistantReply 自己取（思考、状态栏、签名、照片、文件…）。以后加新标签：在这里加一行就行
// =============================================
var REPLY_TAGS = [
  { names: ['status'] },
  { names: ['记忆'] },
  { names: ['签名'] },
  { names: ['个性签名'] },
  { names: ['网名'] },
  { names: ['照片', '配图'] },
  { names: ['语音'] },
  { names: ['看图记录', '回查记录', '语音记录'] },
  { names: ['前情'] },
  { names: ['文件'] },
  { names: ['日程', '提醒', '闹钟'] },
  { names: ['记住纪念日', '提过纪念日'] },
  { names: ['改密码'], take: 'peekTakeLockTag' },                     // TA 决定改手机密码（js/chat/peek.js）
  { names: ['星星'], take: 'starTakeTag' },                           // 悄悄叠的星星放进星星瓶（js/desk/starjar.js）
  { names: ['待关心', '已关心', '补人设'], take: 'lifeTakeTags' },     // js/char/life.js
  { names: ['记下持有'], take: 'assetTakeTags' },                     // js/chat/assets.js
  { names: ['骰子', '猜拳', '硬币'] }                                 // 结果由小手机随机（js/chat/games.js），预览里藏掉
];
var REPLY_HIDE_RE = new RegExp('<(' + REPLY_TAGS.reduce(function(a, t) { return a.concat(t.names); }, []).join('|') + ')(?![\\u4e00-\\u9fffA-Za-z])[\\s\\S]*?(<\\/\\1>|$)', 'gi');
function replyHideTags(text) {
  var shown = String(text || '').replace(REPLY_HIDE_RE, '').replace(/<拍一拍[^>]*>(<\/拍一拍>)?/g, '');
  if (typeof EMO_TAG_RE !== 'undefined') shown = shown.replace(EMO_TAG_RE, '').replace(/<情绪(?=[\s/>]|$)[^>]*$/g, '');
  return shown;
}
function replySeparators(text) {
  return String(text || '').split(/(```[\s\S]*?(?:```|$))/).map(function(part, i) {
    if (i % 2) return part;   // 代码块不动
    part = part.replace(/\x60?(?:\\?[|｜¦][ \t]*){3,}\x60?/g, '|||');
    // 保留代码、链接和成对剧透，识别漏写一根竖线的对话。
    return part.split(/(\x60[^\x60\n]*\x60|https?:\/\/\S+|<[^>]+>)/g).map(function(chunk, j) {
      if (j % 2) return chunk;
      return chunk.split('\n').map(function(line) {
        // 两侧都有正文、两处分隔符内外都有空格时，按连续三段对话处理。
        var multi = /\S[ \t]+[|｜¦]{2}[ \t]+[^|｜¦\n]*\S[ \t]+[|｜¦]{2}[ \t]+\S/.test(line);
        if (!multi && /(?:^|\s)[|｜¦]{2}[^|｜¦\n]+[|｜¦]{2}(?=\s|$|[，。！？])/.test(line)) return line;
        if (/^\s*(?:\\?[|｜¦]){2}(?![|｜¦])/.test(line)) return line.replace(/^\s*(?:\\?[|｜¦]){2}\s*/, '|||');
        if (/[=;{}]|&&|\b(?:if|return|while|const|let|var)\b/.test(line)) return line;
        return line.replace(/([^|｜¦\s])([ \t]*)[|｜¦]{2}(?![|｜¦])([ \t]*)(?=\S)/g, function(all, prev, before, after, pos) {
          var left = line.slice(0, pos + 1), right = line.slice(pos + all.length);
          if (!/[\u3400-\u9fff\u3040-\u30ff]/.test(line) &&
              !(/[A-Za-z]{2,}[.!?]?$/.test(left) && /^[A-Z][a-z]/.test(right))) return all;
          return prev + '|||';
        });
      }).join('\n');
    }).join('');
  }).join('');
}
// 一段漏写分隔符时，用下一条译标前的换行或动作恢复原文边界。
function chatTranslationPairs(text) {
  if (typeof text !== 'string' || !text.includes('〔译〕') || text.includes('\x60\x60\x60') || msgHtmlLike(text)) return [text];
  var groups = text.split('〔译〕'), main = groups.shift().trim(), result = [];
  for (var i = 0; i < groups.length; i++) {
    var tr = groups[i].trim(), next = '';
    if (i < groups.length - 1) {
      var boundary = tr.search(/\s*\*[^*\n]+\*\s*\S/);
      if (boundary < 0) boundary = tr.indexOf('\n');
      if (boundary < 0) boundary = tr.search(/(?<=[。！？!?])\s*(?=[ぁ-んァ-ンA-Za-z])/);
      if (boundary < 0) return [text];
      next = tr.slice(boundary).trim();
      tr = tr.slice(0,boundary).trim();
      if (!tr || !next) return [text];
    }
    result.push((main ? main + '\n' : '') + '〔译〕' + tr);
    main = next;
  }
  return result;
}

function splitPrivateChatParts(text) {
  var normal = replySeparators(text);
  var result = [];
  normal.split(/(\x60{3}[\s\S]*?(?:\x60{3}|$))/).forEach(function(part, index) {
    if (index % 2) {
      var html = /^\x60{3}html[ \t]*\r?\n([\s\S]*?)\x60{3}$/i.exec(part);
      result.push(html && msgHtmlLike(html[1]) ? html[1].trim() : part);
    } else {
      splitReplyParts(part).forEach(function(chunk) {
        chunk = cleanChatMarks(chunk);
        if (!chunk) return;
        chatTranslationPairs(chunk).forEach(function(pair) {
          var last = result[result.length - 1];
          if (/^〔译〕/.test(pair) && last && !last.includes('〔译〕') && !msgHtmlLike(last) && !last.startsWith('\x60\x60\x60')) {
            result[result.length - 1] += '\n' + pair;
          } else result.push(pair);
        });
      });
    }
  });
  return result;
}
function splitReplyParts(text) {
  var parts = [''];
  replySeparators(text).split(/(```[\s\S]*?(?:```|$))/).forEach(function(part, index) {
    if (index % 2) { parts[parts.length - 1] += part; return; }
    var split = part.split('|||');
    parts[parts.length - 1] += split.shift();
    parts.push.apply(parts, split);
  });
  return parts.map(function(part) { return part.trim(); }).filter(Boolean);
}
// 每个回复版本只保存这次写入的差异。旧消息没有差异时不推测、不清理。
function replyCopy(value) {
  return value == null ? null : JSON.parse(JSON.stringify(value));
}
function replySame(a, b) {
  return JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b);
}
function replyMemoryValue(m) {
  if (!m) return null;
  var record = Object.assign({}, m);
  // 向量可重建，读取次数与同步标记独立于回复内容。
  ['emb', 'embModel', 'replyHits', 'lastReplyAt'].forEach(function(k) { delete record[k]; });
  return replyCopy(record);
}
function replyTrackMemory(changes, m, isNew) {
  if (!changes || changes.some(function(d) { return d.kind === 'memory' && d.id === m.id; })) return;
  changes.push({kind:'memory', id:m.id, before:isNew ? null : replyMemoryValue(m)});
}
function replyStateStart(char) {
  return replyCopy({emoState:char.emoState, intimacy:char.intimacy, selfFacts:char.selfFacts || [], followUps:char.followUps || []});
}
function replyStateFinish(char, before, changes) {
  changes.forEach(function(d) {
    if (d.kind === 'memory') d.after = replyMemoryValue((memStore[char.id] || []).find(function(m) { return m.id === d.id; }));
  });
  ['emoState', 'intimacy'].forEach(function(k) {
    if (!replySame(before[k], char[k])) changes.push({kind:k, before:before[k] || null, after:replyCopy(char[k])});
  });
  ['selfFacts', 'followUps'].forEach(function(k) {
    var prev = before[k], next = char[k] || [];
    function key(v) { return k === 'selfFacts' ? v : v.id; }
    prev.forEach(function(v, i) {
      if (!next.some(function(x) { return key(v) === key(x); })) changes.push({kind:k, before:v, after:null, index:i});
    });
    next.forEach(function(v, i) {
      if (!prev.some(function(x) { return key(v) === key(x); })) changes.push({kind:k, before:null, after:replyCopy(v), index:i});
    });
  });
}
// 只在当前值仍等于版本写入值时切换，保留后续手动编辑。
function applyReplyChanges(char, message, undo, temporary) {
  if (!char || !message || !Array.isArray(message.replyChanges)) return;
  var changes = message.replyChanges.slice();
  if (undo) changes.reverse();
  changes.forEach(function(d) {
    if (d.detached) return;
    var from = undo ? d.after : d.before, to = undo ? d.before : d.after;
    var k = d.kind, list, at;
    function conflict() { if (!temporary) d.detached = true; }
    if (k === 'emoState' || k === 'intimacy') {
      if (!replySame(char[k], from)) return conflict();
      if (to) char[k] = replyCopy(to);
      else delete char[k];
      return;
    }
    if (k === 'memory') {
      list = memStore[char.id] || (memStore[char.id] = []);
      at = list.findIndex(function(m) { return m.id === d.id; });
      if (!replySame(replyMemoryValue(list[at]), from)) return conflict();
      if (!to) { if (at >= 0) list.splice(at, 1); }
      else if (at >= 0) {
        var old = list[at], restored = replyCopy(to);
        ['emb','embModel','replyHits','lastReplyAt'].forEach(function(key) {
          if (old[key] !== undefined) restored[key] = old[key];
        });
        list[at] = restored;
      } else if (!list.some(function(m) { return m.text === to.text && m.scene === to.scene && !!m.tl === !!to.tl; })) list.push(replyCopy(to));
      else return conflict();
      return;
    }
    if (k === 'day') {
      if (!memDayValid(d.date)) return;
      var book = memDays[char.id] || (memDays[char.id] = { days:{}, periods:[] });
      var day = book.days[d.date] || (book.days[d.date] = {notes:[]});
      list = day.notes;
      at = list.findIndex(function(n) { return replySame(n, d.after); });
      if (at >= 0 && at < (day.reviewed || 0)) return conflict();
    } else if (k === 'selfFacts' || k === 'followUps') {
      list = char[k] || (char[k] = []);
      var value = from || to;
      at = list.findIndex(function(x) { return k === 'selfFacts' ? x === value : x.id === value.id; });
    } else return;
    if (!replySame(list[at], from)) return conflict();
    if (to) list.splice(d.index, 0, replyCopy(to));
    else if (at >= 0) list.splice(at, 1);
  });
  if (!temporary) {
    if (changes.some(function(d) { return d.kind === 'memory'; })) saveMemStore();
    if (changes.some(function(d) { return d.kind === 'day'; })) saveMemDays(char, memDayBook(char));
    saveCharList();
  }
}

// 逆序撤销旧分支的变化。只在同步构造请求、提交完整回复期间使用副本。
function withHistoryRewind(char, hist, pending, run, commit) {
  var id = char.id;
  memList(id);
  var memories = memStore[id], days = memDays[id], original = {};
  var keys = ['selfFacts','followUps','emoState','intimacy','memory'];
  keys.forEach(function(k) { original[k] = char[k]; });
  var kept = false;
  try {
    keys.forEach(function(k) {
      if (char[k]) char[k] = k === 'memory' ? Object.assign({}, char[k]) : replyCopy(char[k]);
    });
    memStore[id] = (memories || []).map(function(m) { return Object.assign({}, m); });
    if (days) memDays[id] = replyCopy(days);
    for (var i = pending.messages.length - 1; i >= 0; i--) {
      var item = pending.messages[i];
      if (item.role === 'assistant' && item.replyChanges) applyReplyChanges(char, item, true, true);
    }
    var mem = char.memory;
    if (mem && Array.isArray(mem.summaries) && Number.isInteger(pending.completeRounds)) {
      mem.summaries = mem.summaries.filter(function(s) {
        if (!s.sourceHash || !Number.isInteger(s.to) || s.to <= pending.completeRounds) return true;
        mem.upTo = Math.min(mem.upTo || 0, s.from || 0);
        return false;
      });
      mem.upTo = Math.min(mem.upTo || 0, pending.completeRounds);
    }
    var result = run();
    kept = commit && result && result.length > 0;
    return result;
  } finally {
    if (!kept) {
      keys.forEach(function(k) { if (original[k] === undefined) delete char[k]; else char[k] = original[k]; });
      if (memories) memStore[id] = memories; else delete memStore[id];
      if (days) memDays[id] = days; else delete memDays[id];
      if (commit) hist.length = pending.start;
    }
    if (commit) {
      saveMemStore();
      if (memDays[id] || days) saveMemDays(char, memDayBook(char));
      saveCharList();
    }
  }
}

// 重抽请求期间旧版仍在存档中。只在同步拼接提示词时临时移开旧版的变化。
// 仅前移程序追加的说明，保留世界书、预设、媒体与聊天的相对顺序。
function orderPrivateReplyRules(all, boundary, index) {
  if (!Number.isInteger(index) || index < 0 || index >= boundary ||
      all.slice(boundary).some(function(m) { return m.role !== 'system'; })) return all;
  return all.slice(0,index).concat(all.slice(boundary), all.slice(index,boundary));
}

function buildReplyContext(idx, hist, session) {
  var pending = pendingRegenerations.get(hist), first = pending && pending.messages[0];
  if (pending && pending.fromHistory) {
    return withHistoryRewind(charList[idx], hist, pending, function() { return buildMsgs(idx, hist, session); }, false);
  }
  if (!first || !first.replyChanges) return buildMsgs(idx, hist, session);
  var char = charList[idx], id = char.id, memories = memStore[id], days = memDays[id];
  var fields = ['selfFacts','followUps','emoState','intimacy'], original = {};
  memList(id);
  memories = memStore[id];
  try {
    fields.forEach(function(k) { original[k] = char[k]; if (Array.isArray(char[k])) char[k] = char[k].slice(); });
    memStore[id] = (memories || []).slice();
    if (days) memDays[id] = replyCopy(days);
    applyReplyChanges(char, first, true, true);
    return buildMsgs(idx, hist, session);
  } finally {
    fields.forEach(function(k) { if (original[k] === undefined) delete char[k]; else char[k] = original[k]; });
    if (memories) memStore[id] = memories; else delete memStore[id];
    if (days) memDays[id] = days; else delete memDays[id];
  }
}

function replyTakeTags(char, text) {
  REPLY_TAGS.forEach(function(t) { if (t.take && t.take !== 'lifeTakeTags' && typeof window[t.take] === 'function') text = window[t.take](char, text); });
  return text;
}

function commitAssistantReply(hist, raw, list, empty, firstMeta, processVisible, receivedAt) {
  // ── 第一阶段：从原始回复中提取各种标签和元数据 ──
  var status = '', headStatus = '', recap = '', patBack = false;
  var protectedFiles = [];
  var token = '\uE000mphone-' + Math.random().toString(36).slice(2) + '-';
  var masked = String(raw || '').replace(/<文件\s+名字\s*=\s*["“]([^"”<>\n]{1,60})["”]\s*>([\s\S]*?)<\/文件>/g, function(_, name, body) {
    protectedFiles.push(fileFromText(name, body));
    return token + (protectedFiles.length - 1) + '\uE001';
  });
  var th = takeThink(masked);
  var sc = charOfHistory(hist), sDrama = !!(sc && dramaHistories[sc.id] === hist);
  var scenePair = sDrama && takeWritingTranslation(th.text);
  if (scenePair) th.text = scenePair.source;
  if (processVisible) th.text = processVisible(th.text);
  var outFiles = [];
  var fileToken = new RegExp(token + '(\\d+)\uE001', 'g');
  // 文件正文与聊天解析隔离。思维链内部的文件也不会出现在聊天里。
  th.think = th.think.replace(fileToken, '');
  raw = th.text.replace(fileToken, function(_, i) {
    if (protectedFiles[i]) outFiles.push(protectedFiles[i]);
    return '';
  }).replace(/<长文本>([\s\S]*?)<\/长文本>/g, function(_, body) {
    var file = fileFromText('长文本.txt', body);
    if (file) outFiles.push(file);
    return '';
  });
  raw = replySeparators(raw);
  var st = takeStatus(raw);
  raw = st.text; status = st.status;
  // 状态栏：聊天和剧情按各自选中的规则提取并渲染。
  var sLook = sc && (chatHistories[sc.id] === hist || (sDrama && statusOnFor(sc, true))) ? statusLookFor(sc, sDrama) : null;
  var systemStatus = !sDrama && sc && chatHistories[sc.id] === hist && typeof isSystemStatus === 'function' && isSystemStatus(sc);
  var sSpec = !systemStatus && sLook && sLook.statusOn ? statusSpec(sLook) : null;
  if (sSpec && typeof statusRegexTake === 'function') {
    var rt = statusRegexTake(sSpec, status || raw);
    if (rt.status) { if (!status) raw = rt.text; status = rt.status; }
  }
  raw = raw.replace(/<签名>([\s\S]*?)<\/签名>/g, function(_, s) { headStatus = s.replace(/\s+/g, ' ').trim().slice(0, 20); return ''; });
  var charHandle = '', charBio = '';
  raw = raw.replace(/<网名>([\s\S]*?)(<\/网名>|$)/g, function(_, value) { charHandle = charHandleLimit(value.replace(/[\r\n]+/g, '').trim()); return ''; });
  raw = raw.replace(/<个性签名>([\s\S]*?)(<\/个性签名>|$)/g, function(_, s) { charBio = s.replace(/\s+/g, ' ').trim().slice(0, 30); return ''; });
  raw = raw.replace(/<拍一拍\s*\/?>(\s*<\/拍一拍>)?/g, function() { patBack = true; return ''; });
  if (typeof gameMarkText === 'function') raw = gameMarkText(raw);
  // 剧情回复里藏着的前情：记在这一轮最后一条消息上，不显示
  raw = raw.replace(/<前情>([\s\S]*?)<\/前情>/g, function(_, s) { recap = s.replace(/\s+/g, ' ').trim().slice(0, 80); return ''; });
  // 内置助手的操作块（添加世界书、改样式…）单独成为确认卡片
  var actions = [];
  if (typeof extractAssistantActions === 'function') raw = extractAssistantActions(hist, raw, actions);
  // 先分离标签，待确认本次有可交付消息后再执行。
  var memories = [], life = [], emotions = [];
  if (sc) raw = raw.replace(/<(待关心|已关心|补人设)(?:\s[^>]*)?>([\s\S]*?)(?:<\/\1>|$)/g, function(tag) { life.push(tag); return ''; });
  if (typeof memExtractTags === 'function') {
    raw = raw.replace(MEM_TAG_RE, function(tag) { memories.push(tag); return ''; });
  }
  var twilightPrivate = sc && !sc.builtinAssistant && !sc.isGroup && chatHistories[sc.id] === hist;
  if (twilightPrivate && typeof emoExtractTag === 'function') {
    raw = raw.replace(EMO_TAG_RE, function(tag) { emotions.push(tag); return ''; });
  }
  var moodText = raw;
  // 聊天窗口关了动描：新回复里 *星号* 包住的动作描写直接去掉（已经存下的消息不动）
  var rc = charOfHistory(hist);
  if (rc && headStatus && chatHistories[rc.id] === hist) {
    if (rc.headStatus !== headStatus) rc.headStatusAt = Date.now();   // 「此刻」那排圆圈用：签名换了就亮一圈（js/chat/moments.js）
    rc.headStatus = headStatus;
    saveCharList();
    if (charList[openingChatCharIdx] === rc) paintChatSubTitle(rc);
  }
  if (rc && !rc.builtinAssistant && charHandle && chatHistories[rc.id] === hist && rc.charHandle !== charHandle) { rc.charHandle = charHandle; saveCharList(); }
  if (rc && charBio && chatHistories[rc.id] === hist && rc.charBio !== charBio) { rc.charBio = charBio; rc.charBioAt = Date.now(); saveCharList(); }
  // 聊天窗口：TA 帮忙记的提醒 / 闹钟 / 日程，记进桌面「纪念日」，后面单独成一张卡片
  var calItems = [];
  if (rc && chatHistories[rc.id] === hist && typeof extractCalTags === 'function') raw = extractCalTags(rc, raw, calItems);
  if (rc && chatHistories[rc.id] === hist && !Object.assign({}, DEFAULT_CHAT_CFG, rc.chatCfg || {}).actionOn) {
    raw = raw.replace(actionRe(), '').replace(/[ \t]{2,}/g, ' ');
  }
  // 剧情配图：<配图>这一幕的画面</配图> 拿出来，回复后面单独一条（设置里剧情配图选了生图才会写）
  var illus = '', isDramaHist = !!(rc && dramaHistories[rc.id] === hist);
  raw = raw.replace(/<配图>([\s\S]*?)(<\/配图>|$)/g, function(_, s) { illus = s.replace(/\s+/g, ' ').trim(); return ''; });
  // ── 第二阶段：拆条、构建消息数组 ──
  var privateChat = rc && !rc.isGroup && chatHistories[rc.id] === hist;
  var parts = privateChat ? splitPrivateChatParts(raw) : splitReplyParts(raw);
  if (typeof gameSplitParts === 'function') parts = gameSplitParts(parts);
  // 聊天窗口：角色发的照片 <照片>画面</照片> 拆成单独一条（js/chat/img-use.js）
  if (rc && chatHistories[rc.id] === hist && typeof photoSplitParts === 'function') parts = photoSplitParts(parts);
  if (rc && chatHistories[rc.id] === hist && typeof voiceSplitParts === 'function') parts = voiceSplitParts(parts);
  // 聊天窗口：像微信那样一句一个气泡（每次回复条数设成 1 的角色除外）
  var formatChat = rc && chatHistories[rc.id] === hist && !charBigBubble(rc);
  if (formatChat && privateChat) {
    var limit = Number(rc.chatCfg?.replyMax || DEFAULT_CHAT_CFG.replyMax);
    var single = splitReplyParts(raw).length <= 1;
    if (limit > 1 && single && !/https?:|www\.|[\x60]/i.test(raw)) parts = chatSplitLines(parts, true);
    parts = privateBubbleParts(parts, limit, single);
  } else if (formatChat) parts = chatSplitLines(parts, false);
  // 聊天窗口：<撤回>…</撤回> 拆成单独一条，先显示两秒再变成撤回提示
  if (rc && chatHistories[rc.id] === hist) parts = splitRecallParts(parts,
    Object.assign({}, DEFAULT_CHAT_CFG, rc.chatCfg || {}).recallOn &&
    !hist.slice(-12).some(function(m) { return m.role === 'assistant' && m.recalledBy === 'char'; }));
  // 聊天窗口：回复里的「[表情包：名字]」拆成单独的表情包消息（见 js/chat/stickers.js）
  if (rc && chatHistories[rc.id] === hist && typeof stickerSplitParts === 'function') parts = stickerSplitParts(parts, rc);
  if (!parts.length && status) parts = ['…'];
  var now = receivedAt || Date.now();
  var added = parts.map(function(p) {
    return typeof p === 'string' ? { role: 'assistant', content: p, time: now } : Object.assign({ role: 'assistant', time: now }, p);
  });
  if (scenePair?.translation && added.length === 1) saveWritingTranslation(added[0], added[0].content, scenePair.translation);
  if (added.length && status && !systemStatus) {
    added[added.length - 1].status = status;
    if (sLook && typeof statusBodyOf === 'function') statusBodyOf(sc, sLook, added[added.length - 1]);   // 收到时就画好存起来，以后打开面板直接用
  }
  if (added.length && th.think) added[0].think = th.think;
  if (added.length && recap) added[added.length - 1].recap = recap;
  actions.forEach(function(a) { added.push({ role: 'assistant', content: '', action: a, time: now }); });
  calItems.forEach(function(c) { added.push({ role: 'assistant', content: '', cal: c, time: now }); });
  outFiles.forEach(function(f) { added.push({ role: 'assistant', content: '[发了一个文件：《' + f.name + '》]', file: f, time: now }); });
  if (illus && isDramaHist && typeof imgUse === 'function' && imgUse('drama') === 'gen') added.push({ role: 'assistant', content: '[配图] ' + splitDrawing(illus).desc, textImg: splitDrawing(illus).desc, faceWho:splitDrawing(illus).who, drawTags:splitDrawing(illus).tags, illus: true, time: now });
  var pc = charOfHistory(hist);
  if (patBack && pc && chatHistories[pc.id] === hist && Object.assign({}, DEFAULT_CHAT_CFG, pc.chatCfg || {}).patOn) added.push({ role: 'assistant', content: '', pat: 'user', time: now });
  // ── 第三阶段：写入记录、渲染、触发后续动作 ──
  var changes = [], stateBefore = null;
  if (added.length && sc) {
    var pending = pendingRegenerations.get(hist);
    if (pending && !pending.fromHistory) applyReplyChanges(sc, pending.messages[0], true);
    stateBefore = replyStateStart(sc);
    if (life.length) lifeTakeTags(sc, life.join('\n'));
    if (memories.length) memExtractTags(sc, memories.join('\n'), sDrama ? 'drama' : 'chat', hist, changes);
    if (twilightPrivate && typeof emoExtractTag === 'function') {
      if (emotions.length) emoExtractTag(sc, emotions.join('\n'));
      else {
        var guessedEmotion = emoGuessFromText(moodText);
        if (guessedEmotion) emoMerge(sc, guessedEmotion, 2);
      }
    }
  }
  if (firstMeta && added[0]) Object.assign(added[0], firstMeta);
  added.forEach(function(m) {
    if (!sDrama) separateChatTranslation(m, sc?.chatCfg?.translate !== false);
    hist.push(m);
    if (list) renderHistMsg(m, list, empty);
    else delete m._flash;   // 没在看这个对话：回来时直接是撤回提示
  });
  if (twilightPrivate && added.length) {
    if (typeof intimacyUpdate === 'function') intimacyUpdate(sc, hist);
    if (systemStatus) {
      var lastStatusMsg = added[added.length - 1];
      lastStatusMsg.status = '[系统状态栏]';
      var notes = readSystemStatusNotes(status);
      if (Object.keys(notes).length) lastStatusMsg.statusNotes = notes;
      lastStatusMsg.statusHtml = systemStatusHtml(sc, notes);
      lastStatusMsg.statusLined = false;
    }
    saveCharList();
  }
  if (stateBefore) {
    replyStateFinish(sc, stateBefore, changes);
    if (changes.length) added[0].replyChanges = changes;
  }
  if ((status || (systemStatus && added.length)) && typeof refreshStatusPanel === 'function') refreshStatusPanel();
  // 照片、配图：生图模式下排队画出来（画好前先是文字图片）
  if (typeof genPendingPhotos === 'function' && rc && imgUse(isDramaHist ? 'drama' : 'chat') === 'gen') genPendingPhotos(hist, added.filter(function(m) { return m.textImg; }), rc);
  return added;
}

// 聊天窗口分气泡（用户要简单、精确、什么情况都适用）：一个气泡 = 一句话。
// · 句子在 。！？!?…～~ 这些句末标点处断开（引号、括号、*动作* 里面不断）；||| 也算断开
// · TA 换了行、但这一行没说完（结尾是字或逗号），就接着下一行，不会从一句话中间断开（以前「拉严 / 实点」「守着你 / 呢」，用户反馈过）
// · 一句太长（超过 CHAT_BUBBLE_SPLIT 字）才在逗号处再分；只有 *动作* 的一句跟着下一句（显示成气泡外的灰色小字）；「〔译〕」跟着上一条
// · 句号存着（这样 TA 在聊天记录里看到的是好好的句子），显示时把句尾单个「。」藏掉（render.js）
// 把 mark 后面新画出来的几条先藏起来，中间放「正在输入」，一条一条亮出来（每条跟着它的动作小字、小时间）
function crBubbleGap(t) { return 350 + Math.min(String(t || '').length * 30, 900); }   // 下一条冒出来前停多久（上一条越长停越久）
// 跨过后台的回复直接展示。已入库的气泡不依赖后台定时器。
var crBackgroundCycle = 0;
var crPendingReveals = new Set();
function crFinishReveals() {
  crBackgroundCycle++;
  crPendingReveals.forEach(function(finish) { finish(); });
}
document.addEventListener('visibilitychange', function() {
  if (document.hidden) crFinishReveals();
});
window.addEventListener('pagehide', crFinishReveals);
function crRevealOneByOne(list, mark, shown) {
  if (document.hidden) { crStick(list); return; }
  var els = [], el = mark ? mark.nextSibling : list.firstChild;
  for (; el; el = el.nextSibling) els.push(el);
  // 一组 = 一条消息连同它前面的动作小字（还有群里的名字、时间分隔）和后面的小字、小时间；
  // 以前前面的动作小字被分进了上一条，会先冒出来、气泡隔一会儿才跟上，看着不自然（用户说的）
  var groups = [], g = null, lead = false;
  var isLead = function(e) { return e.classList && (e.classList.contains('cr-speaker') || e.classList.contains('cr-time-sep') || e.classList.contains('cr-mcp-notice') || (e.classList.contains('cr-action-note') && e.classList.contains('before'))); };
  els.forEach(function(e) {
    var row = e.classList && e.classList.contains('chat-msg-row');
    if (!g || (isLead(e) && !lead) || (row && !lead)) { g = []; groups.push(g); }
    lead = isLead(e);
    g.push(e);
  });
  var from = Math.max(1, shown || 0);
  if (groups.length <= from) { crStick(list); return; }
  groups.slice(from).forEach(function(gr) { gr.forEach(function(e) { e.style.display = 'none'; }); });
  crStick(list);
  var dots = appendMsg('ai', '', true, list).row, i = from;
  list.insertBefore(dots, groups[from - 1][groups[from - 1].length - 1].nextSibling);
  var timer;
  function finish() {
    clearTimeout(timer);
    crPendingReveals.delete(finish);
    groups.slice(i).forEach(function(group) {
      group.forEach(function(e) { if (e.parentNode === list) e.style.display = ''; });
    });
    dots.remove();
    crStick(list);
  }
  crPendingReveals.add(finish);
  (function next() {
    if (i >= groups.length || !dots.parentNode) return finish();
    var gr = groups[i];
    timer = setTimeout(function() {
      // 切换角色或重绘列表后，旧计时器不可再往当前列表插入打字气泡。
      if (dots.parentNode !== list || gr.some(function(e) { return e.parentNode !== list; })) {
        return finish();
      }
      gr.forEach(function(e) { e.style.display = ''; });
      list.insertBefore(dots, gr[gr.length - 1].nextSibling);
      if (list._away && typeof crPillPaint === 'function') { (list._newRows = list._newRows || []).push(gr[0]); crPillPaint(list); }
      crStick(list);
      i++;
      next();
    }, i === from && shown ? 300 : crBubbleGap(groups[i - 1].map(function(e) { return e.classList && e.classList.contains('chat-msg-row') ? e.textContent : ''; }).join('')));
  })();
}
function chatLineDone(s) {
  s = String(s).trim();
  if (/\*$/.test(s)) return true;   // 以 *动作* 收尾
  return !/[一-鿿A-Za-z0-9，、,；;：:（(「『“‘《【]$/.test(s);   // 以字、逗号、前括号结尾 = 这句还没说完
}
function chatSentences(seg) {
  var out = [], buf = '', depth = 0, spans = actionSpans(seg), OPEN = '「『“‘（(【《[［', CLOSE = '」』”’）)】》]］';   // [表情包：好耶！] 里的感叹号不断开（以前断开后剩半个括号，表情包发不出来）
  for (var i = 0; i < seg.length; i++) {
    var ch = seg[i];
    buf += ch;
    if (inSpans(spans, i)) continue;   // *动作* 里面不断开
    if (OPEN.indexOf(ch) >= 0) depth++;
    else if (CLOSE.indexOf(ch) >= 0) depth = Math.max(0, depth - 1);
    var next = seg[i + 1] || '';
    if (depth === 0 && /[。！？!?…～~]/.test(ch) && !/[。！？!?…～~」』”’）)]/.test(next)) { if (buf.trim()) out.push(buf.trim()); buf = ''; }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}
function splitChatActions(text) {
  var parts = [], at = 0;
  actionSpans(text).forEach(function(span) {
    parts.push(text.slice(at, span[0]).trim(), text.slice(span[0], span[1]));
    at = span[1];
  });
  parts.push(text.slice(at).trim());
  return parts.filter(Boolean);
}
function chatSplitLines(parts, privateChat) {
  var out = [];
  parts.forEach(function(p) {
    if (typeof p !== 'string' || msgHtmlLike(p) || p.includes('\x60\x60\x60')) { out.push(p); return; }   // 带 HTML 的整条不拆，免得拆坏
    p = p.replace(new RegExp(ACTION_SRC_ML, 'g'), function(a) { return a.replace(/\s*\n+\s*/g, ' '); });   // *动作* 中间换了行的接回一行
    var lines = p.split(/\n+/).map(function(l) { return l.trim(); }).filter(Boolean);
    // 只有 (1h)、(read)、（已读）这种记号的行不要：角色偶尔学着标时间 / 已读，小手机自己会显示隔了多久
    lines = lines.filter(function(l) { return !CHAT_MARK_RE.test(l); }).map(function(l) {
      return /\*\s*[\u4e00-\u9fff][^*]*$/.test(l.replace(actionRe(), '')) ? l + '*' : l;   // 动作只写了前半个星号（忘了收尾）的补上；颜文字里的星号不管
    });
    if (p.indexOf('〔译〕') !== p.lastIndexOf('〔译〕') && !p.trim().startsWith('〔译〕')) {
      chatTranslationPairs(p).forEach(function(pair) { out.push(pair); });
      return;
    }
    var hasTr = lines.some(function(l) { return /^〔译〕/.test(l); });
    // 没说完的行接上下一行
    var segs = [], buf = '';
    lines.forEach(function(l) {
      if (/^〔译〕/.test(l)) { if (buf) { segs.push(buf); buf = ''; } segs.push(l); return; }
      buf = buf ? buf + (/[A-Za-z0-9]$/.test(buf) && /^[A-Za-z0-9]/.test(l) ? ' ' : '') + l : l;
      if (hasTr || chatLineDone(buf)) { segs.push(buf); buf = ''; }   // 带翻译的照行分，不按句子切（翻译要对着原文）
    });
    if (buf) segs.push(buf);
    segs.forEach(function(seg) {
      if (/^〔译〕/.test(seg)) {
        if (out.length && typeof out[out.length - 1] === 'string') out[out.length - 1] += '\n' + seg;
        return;
      }
      splitChatActions(seg).forEach(function(part) {
        if (ACTION_LINE_RE.test(part) || hasTr) out.push(part);
        else chatSentences(part).forEach(function(sentence) { out.push(sentence); });
      });
    });
  });
  if (privateChat) return out;
  // 群聊沿用原来的长句切分。
  var res = [];
  out.forEach(function(p) { if (typeof p === 'string' && !msgHtmlLike(p)) chatSplitLong(p).forEach(function(x) { res.push(x); }); else res.push(p); });
  return res;
}
// 断句交给 TA 自己（用 ||| 分条，提示词里写清楚）；小手机只管一件事：某一条超过 CHAT_BUBBLE_SPLIT 字时，才在句号、逗号处帮忙断开（用户要简单、不堆规矩）。
// 拆的时候：先按句号、问号、感叹号断句，还长就按逗号、顿号、分号断，
// 再把太碎的小段拼回去，每条尽量不超过 CHAT_BUBBLE_MAX 字。引号、括号里面不断开；有链接、表情包、翻译的不动
var CHAT_BUBBLE_SPLIT = 30;   // 超过这么多字才帮着拆
var CHAT_BUBBLE_MAX = 20;     // 拆开后每条尽量不超过这么多字
var CHAT_MARK_RE = /^(?:[(（\[【]\s*(?:(?:typing|stopped(?:\s+typing)?|正在输入(?:中)?|停止输入|已停止输入|输入中|read|已读|未读)[.。…]*|\d+\s*(?:h|hr|hrs|hours?|min|mins|m|s|d|天|小时|分钟|分|秒)(?:\s*later)?)\s*[)）\]】]\s*)+$/i;
// 只清理独占一行的状态。正文里的括号、代码和 HTML 原样保留。
function cleanChatMarks(text, live) {
  if (msgHtmlLike(text) || text.includes('\x60\x60\x60')) return text;
  var lines = text.split('\n');
  return lines.filter(function(line, i) {
    var s = line.trim();
    if (CHAT_MARK_RE.test(s) || (live && CHAT_MARK_RE.test(s.replace(/[|｜¦]{1,2}$/, '')))) return false;
    // 单气泡预览可能收到半个状态，等括号闭合或确认是普通文字再显示。
    if (live && i === lines.length - 1 && /^[(（\[【][^）)\]】]{0,28}$/.test(s)) return false;
    return true;
  }).join('\n').trim();
}
// 补分句只使用剩余的文字气泡名额。保留模型的显式分隔和媒体位置。
function privateBubbleParts(parts, max, autoSplit) {
  var clean = [];
  function plain(t) {
    return typeof t === 'string' && !/[\x60<>]|https?:|www\.|\[表情包|〔译〕/i.test(t) && !msgHtmlLike(t) && !ACTION_LINE_RE.test(t);
  }
  for (var p of parts) {
    var last = clean[clean.length-1];
    if (plain(last) && plain(p) && /^(?:[Qq][aAwWvVuU][Qq]|[OoUu][wW][OoUu]|[Tt][AaWw][Tt]|[〃„,，.˶ ]*([^\s\d\p{Script=Han}])[-_~～^˘ˇˍˬ˯﹀ㅡ‿︿﹏ᴗω▽△口Ддᵕᵔ˙·.ー]\1[.。!！ ]*|[（(](?=[^()（）]{0,14}[•ω▽◕╥ಥд≧≦￣])[^()（）\p{Script=Han}]{1,15}[)）][づو]?)$/u.test(p.trim()) && !/[a-zA-Z]{4}/.test(p)) {
      clean[clean.length-1] += ' ' + p.trim();
    } else clean.push(p);
  }
  // 仅合并同一段文本被程序拆出的句子，不跨媒体、动描和显式分隔。
  if ((autoSplit || max === 1) && max > 0 && clean.length > max && clean.every(plain)) {
    var groups = [], step = Math.ceil(clean.length/max);
    for (var i=0; i<clean.length; i+=step) groups.push(clean.slice(i,i+step).join(' '));
    clean = groups;
  }
  var spare = max - clean.filter(t=>typeof t==='string' && !ACTION_LINE_RE.test(t)).length;
  return clean.flatMap(t=>{
    if (spare > 0 && typeof t === 'string' && t.length > 48 && t.includes('〔译〕') && !t.includes('"') && !/[\x60<>*]|https?:|www\.|[「」“”《》（）()]/i.test(t)) {
      var pair = readChatTranslation({role:'assistant',content:t});
      if (pair && !pair.source.includes('\n') && !pair.text.includes('\n')) {
        var cut = s => s.split(/(?<=[。！？!?])(?=[^。！？!?])/u).map(x=>x.trim()).filter(Boolean);
        var orig = cut(pair.source), zh = cut(pair.text);
        if (orig.length > 1 && orig.length === zh.length && orig.length <= spare+1 &&
            orig.every((line,i)=>/[\p{L}\p{N}]/u.test(line) && /[\p{L}\p{N}]/u.test(zh[i]))) {
          spare -= orig.length-1;
          return orig.map((line,i)=>line+'\n〔译〕'+zh[i]);
        }
      }
    }
    if (spare <= 0 || !plain(t) || t.length <= 48) return [t];
    var pieces = chatSplitLong(t, true);
    var result = [], buf = '', target = Math.max(32, Math.ceil(t.length/(spare+1)));
    for (var piece of pieces) {
      if (buf.length >= target && piece.length >= 6 && result.length < spare) { result.push(buf); buf=''; }
      buf += piece;
    }
    if (buf) result.push(buf);
    spare -= result.length-1;
    return result.map(x=>x.trim());
  });
}
function chatSplitLong(p, privateMode) {
  var m = p.match(new RegExp('^((?:' + ACTION_SRC + '\\s*)*)([\\s\\S]*)$')), lead = m[1], body = m[2].trim();
  if (body.length <= CHAT_BUBBLE_SPLIT || !/[\u4e00-\u9fff]/.test(body) || /https?:|\[表情包|〔译〕|<\/?[a-z撤日]/i.test(body)) return [p];
  // 切成小段：在句末标点后、或者（引号外的）逗号顿号分号后断开，标点留在前一段
  var pieces = [], buf = '', depth = 0, spans = actionSpans(body);
  var OPEN = '「『“‘（(【《', CLOSE = '」』”’）)】》';
  for (var i = 0; i < body.length; i++) {
    var ch = body[i];
    buf += ch;
    if (inSpans(spans, i)) continue;   // *动作* 里面不断开
    if (OPEN.indexOf(ch) >= 0) depth++;
    else if (CLOSE.indexOf(ch) >= 0) depth = Math.max(0, depth - 1);
    var next = body[i + 1] || '';
    var endSentence = /[。！？!?～~]/.test(ch) && !/[。！？!?～~」』”’）)]/.test(next);
    var endClause = /[，、；,;]/.test(ch);
    // 中文长句有时只用空格停顿。保留引号、动作和英文词组内部的空格。
    var pause = privateMode && /[ \u3000]/.test(ch) && /[\u4e00-\u9fff”」】）]/.test(body[i-1]) && /^[ \u3000]*[\u4e00-\u9fff]/.test(body.slice(i+1));
    // 无标点的中文优先在转折、承接处断开，长串纯汉字才按长度兜底。
    if (privateMode && !depth && buf.length >= 16 && /[\u4e00-\u9fff]/.test(ch) &&
        (/^(?:但是|不过|然后|所以|其实|只是|而且|要不|要是|再说|我觉得|你看|更离谱|赶紧|先把)/.test(body.slice(i+1,i+5)) ||
         (buf.length >= 36 && /^[\u4e00-\u9fff]{36,}$/.test(buf) && /^[\u4e00-\u9fff]{8}/.test(body.slice(i+1,i+9))))) {
      pieces.push({t:buf}); buf=''; continue;
    }
    if (depth === 0 && (endSentence || endClause || pause)) { pieces.push({ t: buf, hard: endSentence }); buf = ''; }
  }
  if (buf.trim()) pieces.push({ t: buf, hard: true });
  if (privateMode) return pieces.map(pc=>pc.t);
  // 拼回去：一句话（到句末标点）没超过上限就整句一条；超过了才在逗号处断
  var chunks = [], cur = '';
  pieces.forEach(function(pc) {
    var t = pc.t.trimStart();
    if (!t) return;
    if (cur && (cur + t).length > CHAT_BUBBLE_MAX) { chunks.push(cur); cur = ''; }
    cur += t;
    if (pc.hard) { chunks.push(cur); cur = ''; }
  });
  if (cur) chunks.push(cur);
  // 句尾的逗号、顿号、分号去掉；只剩一两个字的并到下一条前面
  chunks = chunks.map(function(c) { return c.trim().replace(/[，、；,;]+$/, '').trim(); }).filter(Boolean);
  var merged = [];
  chunks.forEach(function(c) {
    var last = merged[merged.length - 1];
    if (last !== undefined && last.length <= 2 && (last + c).length <= CHAT_BUBBLE_MAX + 4) merged[merged.length - 1] = last + ' ' + c;
    else merged.push(c);
  });
  if (!merged.length) return [p];
  if (lead) merged[0] = lead.trim() + ' ' + merged[0];
  return merged;
}

// 角色回复里的 <撤回>内容</撤回>：拆成单独一条「刚发就撤回」的消息
function splitRecallParts(parts, allowRecall) {
  var recalled = false;
  var out = [];
  parts.forEach(function(p) {
    if (typeof p !== 'string' || p.indexOf('<撤回>') < 0) { out.push(p); return; }
    var last = 0, re = /<撤回>([\s\S]*?)<\/撤回>/g, m;
    while ((m = re.exec(p))) {
      var before = p.slice(last, m.index).trim(), text = m[1].trim();
      if (before) out.push(before);
      if (text && allowRecall && !recalled) {
        out.push({ content: text, recalled: true, recalledBy: 'char', recalledText: text, _flash: true });
        recalled = true;
      } else if (text) out.push(text);
      last = re.lastIndex;
    }
    var rest = p.slice(last).replace(/<\/?撤回>/g, '').trim();
    if (rest) out.push(rest);
  });
  if (out.length === 1 && recalled) return [out[0].content];
  return out;
}

// 正在生成的回复：每个角色的聊天、剧情窗口各管各的，可以同时给不同角色（或同一个角色的聊天和剧情）请求回复（用户要的）。
// 键是「角色id:chat / drama」；❄️ / ⏹ 只看当前打开的这个窗口
var genStates = {};   // 键 → { ctrl: AbortController, char, typing, previews() }
function genKey(char, isChat) { return (char && char.id) + (isChat ? ':chat' : ':drama'); }
function genHere() {
  var c = charList[openingChatCharIdx];
  return c ? genStates[genKey(c, currentCrSubView !== 'contacts')] || null : null;
}
function genBusyChar(char) { return !!(char && (genStates[genKey(char, true)] || genStates[genKey(char, false)])); }
function syncGenBtn() {
  var b = document.querySelector('.cr-emoji-btn'), on = !!genHere();
  b.classList.toggle('generating', on);
  b.textContent = on ? '' : replyButtonEmoji;
  b.setAttribute('aria-label', on ? '停止生成' : '请求回复');
}
function stopGenerating() { var g = genHere(); if (g) g.ctrl.abort(); }
// 重新打开一个还在生成的窗口时，把它的「正在输入」和已经冒出来的预览气泡放回列表最下面
function genReattach() {
  var c = charList[openingChatCharIdx];
  if (c) [true, false].forEach(function(isChat) {
    var g = genStates[genKey(c, isChat)], list = document.getElementById(isChat ? 'chatMsgList' : 'dramaMsgList');
    if (!g || !list) return;
    // 主动消息生成时还没有「正在输入」：打开 TA 的聊天时才画（这时头像才是 TA 的）
    if (!g.typing) g.typing = appendMsg('ai', '', true, list);
    else if (g.typing.row.parentNode === list) return;
    g.previews().forEach(function(r) { list.appendChild(r); });
    if (g.toolNotice && !g.toolNotice._mcpAnchor) list.appendChild(g.toolNotice);
    list.appendChild(g.typing.row);
    var empty = list._empty; if (empty) empty.style.display = 'none';
    crStick(list);
  });
  syncGenBtn();
}

// onDone 接收写入记录的回复。重新生成时由 onFailure 先恢复原回复，再记录错误。
// ── sendMsg 结构 ──
// 1. 参数校验与状态初始化（cfg/hist/typing/ctrl/genStates）
// 2. 内部闭包：roomOpen / scrollLive / recordToolCall / showReplyError / endGen / deliver
// 3. 聊天窗口边生成边出气泡（previewStream）
// 4. 组装消息（buildMsgs）+ 发起 llmRequest + 回查重试
// 5. 完成 / 出错处理
function sendMsg(userText, requestOnly, onDone, onFailure) {
  var cfg = getApiCfg(charList[openingChatCharIdx]);
  if (mphoneIsSleeping()) {
    var sleepError = mphoneSleepError();
    if (onFailure) onFailure(sleepError, cfg);
    else {
      showToast(sleepError.message, 'plain');
      if (onDone) onDone([]);
    }
    return;
  }
  if (!cfg.url || !cfg.key || !cfg.model) {
    var error = new Error(!cfg.url || !cfg.key ? '请先在设置中填写 API 地址和密钥' : '请先选择模型');
    if (onFailure) onFailure(error, cfg);
    else {
      showErrNotice(error, null, getActiveEmptyEl(), cfg);
      if (onDone) onDone([]);
    }
    return;
  }
  var hist = getActiveHistory(openingChatCharIdx);
  var replyCharIdx = openingChatCharIdx;
  var replyChar = charList[replyCharIdx];
  var rewind = pendingRegenerations.get(hist);
  if (!rewind || !rewind.fromHistory) rewind = null;
  var isGrp = !!(replyChar && replyChar.isGroup);   // 群聊：一次写全群，按「名字：」拆给每个成员（js/chat/group.js）
  var isChatView = hist === getChatHistory(replyCharIdx);
  var gKey = genKey(replyChar, isChatView);
  if (genStates[gKey]) { showToast('正在回复中，可以先点 ⏹ 停止', 'error'); if (onDone) onDone([]); return; }
  // 直连大锅饭本地计次检查
  if (cfg.url && cfg.key && typeof mealDirectCheckLimit === 'function') {
    var presetInUse = apiPresets.find(function(p) { return p && p.mealDirect && (cfg.mealDirectId
      ? p.mealDirectId === cfg.mealDirectId : !p.mealDirectId && p.url === cfg.url && p.key === cfg.key); });
    if (presetInUse && !mealDirectCheckLimit(presetInUse)) {
      var limitErr = new Error('直连大锅饭的本地次数已用完（' + (presetInUse.mealDirectLimit || '?') + ' 次）');
      if (onFailure) onFailure(limitErr, cfg);
      else {
        showErrNotice(limitErr, null, getActiveEmptyEl(), cfg);
        if (onDone) onDone([]);
      }
      return;
    }
  }
  var listId = isChatView ? 'chatMsgList' : 'dramaMsgList';
  if (!requestOnly && userText) { var um = { role: 'user', content: userText, time: Date.now() }; hist.push(um); renderHistMsg(um); saveHistories(); }
  var importantDates = isChatView && !isGrp ? importantDateContext(replyChar, hist) : null;
  var typing = appendMsg('ai', '', true);
  var ctrl = new AbortController();
  var aiText = '', lastTextAt = 0;
  var startCycle = document.hidden ? -1 : crBackgroundCycle;
  var toolRun = { entries: [] }, toolDots = typing.bubble.firstChild;
  var toolAnchor = hist[hist.length - 1];
  var generation = genStates[gKey] = { ctrl: ctrl, char: replyChar, typing: typing, previews: function() { return previewRows; } };
  var historySession = { canSee: !!(mediaCfg.vision && llmCaps(cfg).image), photos: [], sentPhotos: new WeakSet(), voices: [], sentVoices: new Set() };
  syncGenBtn();
  // ── sendMsg 闭包区：当前窗口判定、滚动、工具调用、错误提示、结束与交付 ──
  function roomOpen() { return appChatRoom.classList.contains('active') && charList[openingChatCharIdx] === replyChar; }
  function scrollLive() { var L = typing.row.parentNode; if (L) crStick(L); }
  function recordToolCall(item) {
    if (!toolRun.entries.length && toolAnchor && hist.indexOf(toolAnchor) >= 0) {
      (toolAnchor.mcpRuns || (toolAnchor.mcpRuns = [])).push(toolRun);
    }
    toolRun.entries.push(item);
    if (toolAnchor && hist.indexOf(toolAnchor) < 0) toolAnchor = null;
    if (toolAnchor) saveHistories();

    var list = typing.row.parentNode;
    var notice = generation.toolNotice;
    if (list && notice && notice.parentNode !== list) {
      notice = Array.from(list.querySelectorAll('.cr-mcp-notice')).find(function(el) { return el._mcpRun === toolRun; }) || notice;
    }
    notice = generation.toolNotice = renderMcpNotice(toolRun, notice);
    notice._mcpAnchor = toolAnchor;
    if (list && notice.parentNode !== list) {
      list.insertBefore(notice, typing.row);
      var rows = Array.from(list.children);
      var anchorRow = toolAnchor && rows.find(function(row) { return row._msg === toolAnchor; });
      if (anchorRow) (anchorRow._mcpNotes || (anchorRow._mcpNotes = [])).push(notice);
    }
    typing.bubble.replaceChildren(toolDots);
    typing.bubble.classList.remove('cr-tool-status');
    scrollLive();
  }

  // 出错：还在这个对话里就在列表里放一行小字（点开看原因）；已经离开了就在顶部提示一下是谁回复失败。
  // 报错条记在这份记录里，回来时还在原处
  function showReplyError(err) {
    if (roomOpen()) { showErrNotice(err, document.getElementById(listId), null, cfg, hist); return; }
    errRemember(hist, err, cfg);
    showToast('「' + ((replyChar && (replyChar.charAlias || replyChar.charName)) || '角色') + '」回复失败：' + explainError(err).title, 'error');
  }

  function endGen() {
    if (genStates[gKey] && genStates[gKey].ctrl === ctrl) { delete genStates[gKey]; syncGenBtn(); }
  }
  // 打字气泡换成正式消息（可能拆成多条、带状态栏）。回复到达时如果已经离开这个对话，
  // 只写进记录并记为未读；切走又切回来时打字气泡已被重绘掉，就画到当前列表里
  var deliveryStarted = false;
  function deliver(text) {
    deliveryStarted = true;
    typing.row.remove();
    var shownCount = previewRows.length;   // 已经冒出来的几条：收完以后这些直接显示，剩下的接着一条条出
    clearPreview();
    var showing = roomOpen();
    var list = showing ? document.getElementById(listId) : null;
    if (showing && typeof crMarkOtherView === 'function') crMarkOtherView(isChatView);
    if (showing && !isChatView && currentCrSubView === 'contacts' && typeof crDramaSeen === 'function') crDramaSeen(replyChar);
    historySession.canSee = historySession.canSee && llmCaps(cfg).image;
    var dateChanges = null;
    function processVisible(text) {
      text = saveHistoryVoiceNotes(text, historySession, hist);
      text = saveHistoryPhotoNotes(text, historySession, hist).replace(/<回查记录>[\s\S]*?(<\/回查记录>|$)/g, '').trim();
      if (!isGrp) text = replyTakeTags(replyChar, text);
      dateChanges = importantDates ? takeImportantDateTags(text, importantDates) : null;
      return dateChanges ? dateChanges.text : text;
    }
    var mark = list ? list.lastChild : null;
    var lead = !toolAnchor && toolRun.entries.length ? toolRun : null;
    // 流结束信号可能晚到，使用最后一次收到正文的本地时间。
    var receivedAt = lastTextAt || Date.now();
    var added = (isGrp && isChatView) ? groupCommitReply(replyChar, hist, processVisible(takeThink(text).text), list, receivedAt)
      : commitAssistantReply(hist, text, list, null, lead ? { mcpLead: lead } : null, processVisible, receivedAt);
    ppFinish(historySession, text, added);
    if (rewind && historySession.recalledMemories) {
      var activeMemories = new Map((memStore[replyChar.id] || []).map(function(m) { return [m.id, m]; }));
      historySession.recalledMemories = historySession.recalledMemories.map(function(m) { return activeMemories.get(m.id); }).filter(Boolean);
    }
    if (added.length) memRecordTurn(historySession);
    if (dateChanges && added.length) saveImportantDates(replyChar, importantDates, dateChanges);
    if (lead && added.length && generation.toolNotice) {
      var provisional = generation.toolNotice;
      if (list && provisional.open) {
        var saved = Array.from(list.querySelectorAll('.cr-mcp-notice')).find(function(el) { return el !== provisional && el._mcpRun === toolRun; });
        if (saved) saved.open = true;
      }
      provisional.remove();
    }
    if (isChatView && !isGrp && added.length && typeof peekCaughtDone === 'function') peekCaughtDone(replyChar);   // 发现查手机的事已经提过了
    // 假流式（用户要的）：回复是一次性整段到的（接口不是边写边出、没冒过预览气泡），聊天窗口里也一条一条蹦出来
    if (list && startCycle !== crBackgroundCycle) crStick(list);
    else if (list && isGrp && isChatView && added.length > 1) crRevealOneByOne(list, mark, shownCount);   // 群聊天里大家一条条说
    else if (list && isChatView && bubbleStream && !liveBubbles && chatPace === 'auto' && added.length > Math.max(1, shownCount)) crRevealOneByOne(list, mark, shownCount);
    else if (list) crStick(list);
    if (!showing && added.length && replyChar) {
      chatUnread[replyChar.id] = (chatUnread[replyChar.id] || 0) + added.length;
      mphoneStore.save('mphone_unread', chatUnread);
      if (typeof showInAppNotice === 'function') showInAppNotice(replyChar, added);
    }
    saveHistories();
    renderChatCharList();
    // 切到后台时弹系统通知
    if (typeof notifyNewMessages === 'function') notifyNewMessages(replyChar, added);
    return added;
  }

  // 聊天窗口边生成边出气泡：写完一行（或 |||）就先冒出一个气泡，正在写的那句只显示「正在输入」的小点
  // 这些气泡只是预览，回复完整收到后换成正式的消息（拆法和 commitAssistantReply 一样，看起来不会跳）
  // ── sendMsg 预览流：边生成边冒气泡（聊天窗口） ──
  var rcCfg = Object.assign({}, DEFAULT_CHAT_CFG, (replyChar && replyChar.chatCfg) || {});
  // 发起时固定本次显示节奏，不改变接口请求。
  var chatPace = typeof assistCfg === 'undefined' ? 'auto' : assistCfg.chatPace || (assistCfg.fakeStream ? 'auto' : 'live');
  var bubbleStream = !isGrp && isChatView && rcCfg.replyMax > 1 && !(typeof charBigBubble === 'function' && charBigBubble(replyChar));   // 仿siya 不一句句冒出来
  // 只按浏览器实际能显示的进度判断。整段返回在下一帧前就会交付，无须先画临时气泡。
  var previewRows = [], previewParts = [], previewFrame = 0;
  var pendingPreview = '', paintedText = '', liveBubbles = false;
  function schedulePreview(text) {
    pendingPreview = text;
    if (paintedText && text !== paintedText) liveBubbles = true;
    if (previewFrame || !text) return;
    previewFrame = requestAnimationFrame(function() {
      previewFrame = 0;
      if (ctrl.signal.aborted || !typing.row.parentNode || !roomOpen()) return;
      paintedText = pendingPreview;
      previewStream(pendingPreview);
    });
  }
  function clearPreview() {
    cancelAnimationFrame(previewFrame); previewFrame = 0;
    previewRows.forEach(function(r) { (r._actionNotes || []).forEach(function(x) { x.remove(); }); r.remove(); });
    previewRows = []; previewParts = [];
  }
  function previewStream(shown) {
    shown = replySeparators(shown);
    var divider = shown.lastIndexOf('|||');
    if (divider < 0) return;
    var done = shown.slice(0, divider + 3);
    // 没写完的标记、表情包、撤回先不显示，等正式消息
    if (typeof unwrapStickerMarks === 'function') done = unwrapStickerMarks(done);
    done = done.replace(/<撤回>[\s\S]*?(<\/撤回>|$)/g, '').replace(/[\[［【]\s*表情包\s*[:：][^\]］】\n]*[\]］】]?/g, '').replace(/<[^>\n]*$/, '');
    if (!rcCfg.actionOn) done = done.replace(actionRe(), '').replace(/[ \t]{2,}/g, ' ');
    if (/`{3}/.test(done) || msgHtmlLike(done)) return;
    var parts = splitPrivateChatParts(done);
    // 一行刚写完、后面的「〔译〕」或者跟着的动作还没到时，最后一条可能还会变：先不出
    if (parts.length && ACTION_LINE_RE.test(String(parts[parts.length - 1]))) parts.pop();
    var same = previewParts.every(function(p, i) { return parts[i] === p; });
    if (!same) clearPreview();
    var list = typing.row.parentNode;
    if (!list) return;
    // 一次收到多条时先显示首条，后续内容确实跨帧到达时立即跟上。
    var pace = !liveBubbles && chatPace === 'auto';
    var upto = pace ? Math.min(1, parts.length) : parts.length;
    for (var i = previewParts.length; i < upto; i++) {
      previewParts.push(parts[i]);
      if (typeof parts[i] !== 'string' || !parts[i]) continue;
      var previewText = rcCfg.translate ? parts[i] : chatOriginal({role:'assistant',content:parts[i]});
      var r = appendMsg('ai', previewText, false, list);
      r.row.classList.add('cr-stream-preview');
      previewRows.push(r.row);
      list.appendChild(typing.row);   // 「正在输入」一直在最下面
    }
  }

  // ── sendMsg 请求发起：组装消息、调用 llmRequest、回查重试 ──
  var started = false;
  function finishStream() {
    endGen();
    if (!aiText.trim()) throw new Error('未收到回复内容');
    if (rewind && (ctrl.signal.aborted || charOfHistory(hist) !== replyChar ||
        hist.length !== rewind.start || hist[rewind.start - 1] !== rewind.previous)) {
      throw new DOMException('记录已变化或已停止', 'AbortError');
    }
    var added = rewind ? withHistoryRewind(replyChar, hist, rewind, function() {
      rewind.delivering = true;
      return deliver(aiText);
    }, true) : deliver(aiText);
    if (!added.length) throw new Error('模型返回了内容，但没有可显示的回复');
    if (onDone) onDone(added);
    if (isChatView) maybeAutoSummarize(replyCharIdx);
  }
  // 开了 MCP 时把工具交给模型；用工具的过程显示在打字气泡里
  var mcpTools = (!isGrp && typeof mcpActiveTools === 'function') ? mcpActiveTools() : [];
  // 开了向量记忆时先算好这次对话的向量（失败就用本地相似度）
  Promise.resolve(pendingVoiceMessages.get(hist)).then(function() {
    if (ctrl.signal.aborted) throw new DOMException('已停止', 'AbortError');
    toolAnchor = hist[hist.length - 1];
    return Promise.all([
      !isGrp && typeof memPrepare === 'function' ? memPrepare(replyChar, hist) : null,
      sharedPageForReply(hist, ctrl.signal)
    ]);
  }).then(function(prepared) {
    if (ctrl.signal.aborted) throw new DOMException('已停止', 'AbortError');
    var webPage = prepared[1];
    if (typeof cotModeFor === 'function') cfg.cot = cotModeFor(replyChar, !isChatView);   // 这个角色这个窗口的思考方式（llm.js 的 llmThinkOff 看它）
    // 群聊开了「成员各用自己的模型」：一个个人单独问一遍，拼成一段再按「名字：」拆（js/chat/group.js）
    if (isGrp && isChatView && typeof groupSoloOn === 'function' && groupSoloOn(replyChar)) return groupSoloText(replyChar, hist, ctrl.signal, webPage);
    var msgs = buildReplyContext(replyCharIdx, hist, historySession);
    var replyBoundary = msgs.length;
    if (webPage) msgs.push.apply(msgs, webPage);
    var currentTurn = hist.slice(chatCurrentTurnStart(hist));
    var records = historyQuotes(hist, currentTurn);
    var question = currentTurn.filter(function(m) { return !m.recalled && !m.note && !m.imgSrc && !m.file; }).map(function(m) { return m.voice ? m.transcript || '' : m.content; }).join(' ');
    var correctingOldTopic = isChatView && historyCorrectingTopic(question);
    var skipLookup = correctingOldTopic || declinesPhotoRead(question);
    if (isChatView && !isGrp && !skipLookup && !records.length &&
        !currentTurn.some(function(m){ return m.imgSrc || m.file || m.quote; })) {
      var requested = requestedChatPhoto(hist, question, currentTurn);
      if (requested) records.push(requested);
    }
    var attached = historySession.fileBodies;
    var blockedFile = typeof declinesFileRead === 'function' && declinesFileRead(question);
    var namedFile = typeof chatFileNamed === 'function' && chatFileNamed(question);
    if (blockedFile && (namedFile || historyQueryKind(question) === 'file' || records.some(r => r.message.file))) {
      records = records.filter(r => !r.message.file);
      skipLookup = true;
    }
    if (!skipLookup && !records.length && !blockedFile && typeof chatRequestedFiles === 'function' && question && !currentTurn.some(m => m.quote || m.file || m.imgSrc)) {
      var olderFiles = chatRequestedFiles(hist.slice(0,hist.length-currentTurn.length),
        currentTurn.filter(m => !m.recalled && !m.note && !m.whisperChat));
      olderFiles.filter(m => !attached?.has(m)).slice(-3).forEach(m => records.push({message:m,query:question}));
    }
    if (namedFile && !records.length && !attached?.size) skipLookup = true;
    if (!skipLookup && !namedFile && !records.length && !(attached?.size && historyQueryKind(question)==='file') && (isGrp || !isChatView || historyQueryKind(question)) &&
        /以前|之前|前几天|上次|那天|昨[天晚]|前天|刚才|发过|说过|查过|那张|那段|那份|哪条|原图/.test(question)) {
      var hit = searchChatHistory(hist, question, currentTurn);
      if (hit) records.push(hit);
    }
    var baseMsgs = withHistoryPhotoRules(withChatHistoryReads(msgs.slice(), records, cfg, historySession, question), historySession);
    var canRecall = !isGrp && !skipLookup && hist.length > currentTurn.length;
    if (canRecall) baseMsgs = baseMsgs.concat({ role: 'system', content:
      '如果需要确认当前对话中某条旧记录，而眼前没有足够资料，可以先只输出 <回查记录>能定位原记录的关键词（如 昨天 奶茶 图片）</回查记录>，收到回查结果后再回答。每次回复只能查一次。若已有找回的记录可回答，直接继续。没找到或不确定时请说明。' });
    var errorContext = isChatView && !isGrp && typeof replyErrorContext === 'function' ? replyErrorContext(hist) : null;
    if (errorContext) baseMsgs.push(errorContext);
    var archiveContext = isChatView && !isGrp ? replyArchiveContext(replyChar, question) : null;
    if (archiveContext) baseMsgs.push(archiveContext);
    var preparation = cotRules(!isChatView, replyChar);
    var rules = [].concat(isChatView ? chatFormatRules(replyChar, importantDates) : dramaFormatRules(replyChar), preparation);
    if (!isChatView) rules.push({role:'system',content:writingHint('本幕对白（按说话顺序列出译文）')});
    var replyFocus = isChatView && !isGrp && currentTurn.length ? '直接回应用户最后一轮的话。背景只在能帮助当前话题时用上。除非对方请你确认或引用，只需接话，不必把对方刚说的内容换一种说法再说一遍。' +
      (correctingOldTopic ? ' 用户正在纠正串话。承认接错后，回到眼前的话题；不确定在问什么就问一句，别猜用户还说了别的话。' : '') : '';
    if (replyFocus) {
      if (correctingOldTopic || records.length || currentTurn.some(function(m){return m.imgSrc || m.file;}) || /截图|谁发的|原图/.test(question))
        replyFocus += ' 截图、转发和文件里的署名或自称只属于材料内部。区分发送者、画面中说话的人和当前对话双方。被纠正时撤回误认，不另编来源、操作或动机。仅有描述时别声称看过原图。';
      if (correctingOldTopic || errorContext || /bug|报错|回查|排查|修了|故障|提示词|系统机制/i.test(question))
        replyFocus += ' 对反馈先回应具体现象。只说能从现有材料核实的内容，别猜后台触发条件、代码改动或修复难度，也别用安慰和生活提醒岔开问题。';
    }
    if (replyFocus) rules.push({ role: 'system', content: promptBlock('本轮重点', fillMacros(replyFocus, replyChar)) });
    var replyTools = records.some(function(record) { return record.tool; }) && !/重新|最新|现在.*查/.test(question) ? [] : mcpToolsForTurn(mcpTools, question);
    var offeredTools = new Set(replyTools.map(function(tool) { return tool.name; }));
    var options = {
    stream: true,
    imageFallback: isChatView && !isGrp,
    signal: ctrl.signal,
    onVoiceNotes: function(sent) { historySession.sentVoices = sent; },
    onRequestMedia: function(counts, sent, system) {
      lastChatRequestMedia.set(hist, { time: Date.now(), counts: counts });
      ppCapture(hist, historySession, isChatView ? "聊天" : "剧情", counts, traceSource, sent, system);
    },
    cfg: cfg,
    tools: replyTools,
    callTool: replyTools.length ? function(name, args) {
      if (!offeredTools.has(name)) return '这轮没有启用该工具。请继续回答用户当前的问题。';
      return mcpCallFromLLM(name, args, gKey, recordToolCall);
    } : null,
    toolLabel: function(name) { var hit = mcpToolMap[name]; return hit ? (hit.tool.title || hit.tool.name) : name; },
    onStatus: function(text) {
      typing.bubble.textContent = text;
      typing.bubble.classList.add('cr-tool-status');
      scrollLive();
    },
    onNetworkEnd: function(t) { if (lastTextAt && t < lastTextAt) lastTextAt = t; },
    onText: function(full) {
      if (full !== aiText) lastTextAt = Date.now();
      aiText = full;
      typing.bubble.classList.remove('cr-tool-status');
      if (isGrp && isChatView) { scrollLive(); return; }   // 群聊天：收完再一条条出来，中间只显示「正在输入」；群剧情整段流出来
      if (!isGrp && chatPace === 'full') return;
      // 导入的酒馆状态栏那段不在聊天里冒出来
      var live = takeThink(aiText, true);
      // 有回复前准备时，先等分隔标签或最终正文，免得缺开头的思考在流式气泡里闪出来。
      var liveText = statusStreamCut(replyChar, preparation.length && !live.tagged ? '' : live.text, !isChatView);
      // 操作块不直接显示原始代码，写完后会变成确认卡片
      if (!isChatView) liveText = takeWritingTranslation(liveText).source.replace(/<译文?$/, '');
      var hidden = replyHideTags(liveText);   // 标签表里的都先藏掉
      var shown = hidden.replace(/<mphone-action>[\s\S]*?(<\/mphone-action>|$)/g, '⚙️').trim();
      if (bubbleStream && shown.indexOf('⚙️') < 0) {
        // 聊天窗口：写完的句子一个一个冒出来，打字气泡保持小点
        if (started) { typing.bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>'; started = false; }
        schedulePreview(hidden);
      } else {
        if (!started) { typing.bubble.innerHTML = ''; started = true; }
        var visible = splitReplyParts(shown);
        if (isChatView) visible = visible.map(function(part) { return cleanChatMarks(part, true); }).filter(Boolean);
        typing.bubble.textContent = visible.join('\n').replace(/〔译〕[^\n]*|〔译?$/g, '');
      }
      scrollLive();
    }
    };
    function requestRules() {
      return historySession.voices.length ? rules.concat({ role: 'system', content: '只对带转写编号且真的听清的原音，在正常回复末尾附 <语音记录>{"v1":"实际听到的原话"}</语音记录>。用原音旁的编号，尽量逐字转写；听不清就省略，不能根据上下文补写。' }) : rules;
    }
    function requestMessages(base) {
      var all = base.concat(requestRules());
      return isChatView && !isGrp ? orderPrivateReplyRules(all, replyBoundary, historySession.replyRuleIndex) : all;
    }
    var traceSource = requestMessages(baseMsgs);
    return llmRequest(traceSource, options).then(function(text) {
      var lookup = canRecall && takeThink(text).text.match(/<回查记录>([\s\S]*?)<\/回查记录>/);
      if (!lookup) return text;
      var hit = searchChatHistory(hist, lookup[1], currentTurn);
      var all = hit && !records.some(function(record) { return record.message === hit.message && record.tool === hit.tool; }) ? records.concat(hit) : records;
      var reread = withHistoryPhotoRules(withChatHistoryReads(msgs.slice(), all, cfg, historySession, question), historySession);
      reread.push({ role: 'system', content: hit ? '本轮已完成回查。请直接回答，不再输出回查标签。' :
        '本轮回查未找到唯一匹配的历史记录。需要时请用户确认是哪一份，不要猜记录内容，也不要再输出回查标签。' });
      if (errorContext) reread.push(errorContext);
      if (archiveContext) reread.push(archiveContext);
      aiText = ''; lastTextAt = 0;
      paintedText = pendingPreview = ''; liveBubbles = false;
      clearPreview();
      typing.bubble.textContent = '正在回看聊天记录…';
      if (historySession.ppRound) historySession.ppRound.steps.push(hit ? "已回查旧记录" : "回查无唯一结果");
      traceSource = requestMessages(reread);
      return llmRequest(traceSource, Object.assign({}, options, { tools: null, callTool: null }));
    });
  })
  .then(function(full) {
    if (full && full !== aiText) { aiText = full; lastTextAt = Date.now(); }
    finishStream();
  })
  .catch(function(err) {
    if (historySession.ppRound) historySession.ppRound.failed = true;
    endGen();
    if (onFailure && (rewind || err.name !== 'AbortError')) {
      typing.row.remove();
      clearPreview();
      onFailure(err, cfg);
      return;
    }
    // 请求中断时可以保留已收到的正文。处理回复本身出错时，同一份内容不能再写一次。
    var added = [];
    if (!deliveryStarted && aiText.trim()) {
      try { added = deliver(aiText); }
      catch (displayError) { err = displayError; }
    }
    typing.row.remove();
    clearPreview();
    if (err.name !== 'AbortError') showReplyError(err);
    if (onDone) onDone(added);
  });
}

// 重新生成最新一组回复：旧的回复留作版本，可以用 ‹ › 切换
function regenerateLast() {
  var hist = getActiveHistory(openingChatCharIdx);
  var g = trailingReplyGroup(hist);
  if (!g.msgs.length) { showToast('没有可以重新生成的回复', 'error'); return; }
  if (genHere()) { showToast('正在回复中', 'error'); return; }
  if (g.msgs.some(function(item) { return item._genning; })) {
    showToast('图片生成中，请稍后重新生成回复', 'plain');
    return;
  }
  var first = g.msgs[0];
  var alts = first.alts ? first.alts.slice() : [];
  var oldGroup = g.msgs;
  var preceding = hist[g.start - 1];
  pendingRegenerations.set(hist, {start:g.start, previous:preceding, messages:oldGroup});
  hist.splice(g.start, g.msgs.length);
  renderRoomLists(openingChatCharIdx);
  function restoreOriginal() {
    var index = hist.indexOf(preceding);
    hist.splice(index < 0 ? Math.min(g.start, hist.length) : index + 1, 0, ...oldGroup);
  }
  function stillVisible() {
    return appChatRoom.classList.contains('active') && openingChatCharIdx >= 0 && getActiveHistory(openingChatCharIdx) === hist;
  }
  sendMsg('', true, function(added) {
    pendingRegenerations.delete(hist);
    if (!charOfHistory(hist)) return;
    if (!added.length) {
      restoreOriginal();
    } else {
      alts[first.alts ? first.altIdx : 0] = cloneGroup(oldGroup);
      alts.push(cloneGroup(added));
      added[0].alts = alts;
      added[0].altIdx = alts.length - 1;
    }
    saveHistories();
    if (stillVisible()) renderRoomLists(openingChatCharIdx);
  }, function(err, cfg) {
    pendingRegenerations.delete(hist);
    if (!charOfHistory(hist)) return;
    restoreOriginal();
    errRemember(hist, err, cfg, { anchor: oldGroup[oldGroup.length - 1], operation: 'regenerate' });
    if (stillVisible()) renderRoomLists(openingChatCharIdx);
    else showToast('重新生成失败 · ' + explainError(err).title, 'error');
  });
}
