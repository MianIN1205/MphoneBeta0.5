// 眠花糖机 — 记忆总结：按回合把聊天总结进角色记忆

// =============================================
// 记忆总结（按回合）、记忆备份、角色导入
// =============================================
// char.memory = { summaries: [{ id, text, from, to, time }], upTo: 已总结到第几回合（不含） }
function getCharMemory(char) {
  if (!char.memory) char.memory = { summaries: [], upTo: 0 };
  if (!char.memory.summaries) char.memory.summaries = [];
  return char.memory;
}

function roundsAsText(rounds, char) {
  var acc = resolveCharAccount(char);
  var cName = char.charAlias || char.charName || '角色';
  var uName = acc.nickname || '用户';
  return rounds.map(function(r) {
    return r.map(function(m) {
      var c = m.recalled ? (m.role === 'user' && m.recallVisibleToChar === true ? msgTextForAI(m) : '[撤回了一条消息]') : m.imgSrc ? '[图片]'
        : m.voice ? '[语音]' + (m.transcript || '')
        : String(m.content || '').replace(/〔译〕[\s\S]*$/, '').trim();
      if (m.quote && !m.recalled) c = '（引用 ' + m.quote.author + '：' + m.quote.text + '）' + c;
      var who = m.role === 'user' ? uName : (char.isGroup && m.speaker && typeof groupLabel === 'function' ? (groupLabel(charList[findCharIdx(m.speaker)]) || cName) : cName);
      return who + '：' + c;
    }).join('\n');
  }).join('\n');
}

// 总结第 from ~ to-1 回合，写入角色记忆
function summarizeRounds(idx, from, to) {
  var char = charList[idx];
  var rounds = splitRounds(getChatHistory(idx)).slice(from, to);
  if (!rounds.length) return Promise.resolve(null);
  var source = roundsAsText(rounds, char);
  var msgs = [
    { role: 'system', content: '你是记忆整理助手。请把下面这段聊天总结成简洁的记忆要点：用第三人称，保留关键事件、约定、情绪与关系变化、重要细节，不超过 200 字。只输出总结内容。' },
    { role: 'user', content: source }
  ];
  return callApiOnce(msgs, char).then(function(text) {
    // 总结可能晚于历史重生成返回，原文已经变化时丢弃旧结果。
    var current = chatHistories[char.id];
    if (!current || !charList.includes(char) || roundsAsText(splitRounds(current).slice(from, to), char) !== source) return null;
    var mem = getCharMemory(char);
    var item = { id: genFeedId('m'), text: text.trim(), from: from, to: to, time: Date.now(), sourceHash: hubHash(source) };
    mem.summaries.push(item);
    mem.upTo = Math.max(mem.upTo || 0, to);
    saveCharList();
    if (appCharSetting.classList.contains('active') && charList[editingCharIndex] === char) renderMemSummaries(char);
    if (typeof appGroupSetting !== 'undefined' && appGroupSetting.classList.contains('active') && grpEdit && grpEdit.g === char) renderMemSummaries(char, 'grpSumList');
    return item;
  });
}

function chatSummariesForPrompt(char, rounds, firstIncluded) {
  var summaries = (char.memory && char.memory.summaries) || [];
  return summaries.filter(function(summary) {
    // 老总结没有原文校验，手动编辑过的总结也可能有补充。这两类继续带上。
    if (!summary.sourceHash || !Number.isInteger(summary.from) || !Number.isInteger(summary.to) ||
        summary.from < firstIncluded || summary.to > rounds.length || summary.from >= summary.to) return true;
    return summary.sourceHash !== hubHash(roundsAsText(rounds.slice(summary.from, summary.to), char));
  }).map(function(summary) { return summary.text; }).filter(Boolean);
}

// 回复后检查：超出注意力范围且未总结的回合累计到设定值就自动总结
function maybeAutoSummarize(idx) {
  if (mphoneIsSleeping()) return;
  var char = charList[idx];
  var c = Object.assign({}, DEFAULT_CHAT_CFG, char && char.chatCfg || {});
  if (!char || !c.autoSum || char._sumBusy) return;
  // 每新增 N 个完整回合就总结一次（不含最新这一回合，它可能还没聊完）
  var end = splitRounds(getChatHistory(idx)).length - 1;
  var upTo = getCharMemory(char).upTo || 0;
  if (end - upTo < c.sumEvery) return;
  char._sumBusy = true;
  summarizeRounds(idx, upTo, end)
    .catch(function(err) { console.warn('[Mphone] 自动总结失败:', err); })
    .then(function() { delete char._sumBusy; });
}

var chatSummaryOverlay = document.getElementById('chatSummaryOverlay');
var chatSummaryText = document.getElementById('chatSummaryText');
var chatSummaryEdit = null;
function chatSummaryMeta(item, text) {
  var date = new Date(item.time);
  var tokens = text.trim() ? estTokens(text).toLocaleString() : '0';
  return '第 ' + (item.from + 1) + '–' + item.to + ' 回合 · ' + (date.getMonth() + 1) + '/' + date.getDate() + ' · 约 ' + tokens + ' Token';
}
function paintChatSummaryMeta() {
  if (chatSummaryEdit) document.getElementById('chatSummaryMeta').textContent = chatSummaryMeta(chatSummaryEdit.item, chatSummaryText.value);
}
function openChatSummary(char, item, listId) {
  chatSummaryEdit = { id: char.id, item: item, listId: listId };
  chatSummaryText.value = item.text;
  chatSummaryText.scrollTop = 0;
  paintChatSummaryMeta();
  chatSummaryOverlay.classList.add('open');
}
function closeChatSummary() {
  chatSummaryEdit = null;
  chatSummaryOverlay.classList.remove('open');
}
closeOnBackdrop(chatSummaryOverlay, closeChatSummary);
document.getElementById('chatSummaryCancel').addEventListener('click', closeChatSummary);
chatSummaryText.addEventListener('input', paintChatSummaryMeta);
document.getElementById('chatSummarySave').addEventListener('click', function() {
  if (!chatSummaryEdit) return;
  var draft = chatSummaryEdit;
  var char = charList[findCharIdx(draft.id)];
  var item = char && char.memory && char.memory.summaries.find(function(s) { return s === draft.item; });
  if (!item) { closeChatSummary(); return; }
  var text = chatSummaryText.value.trim();
  if (!text) { shakeEl(chatSummaryText); return; }
  if (text !== item.text) {
    item.text = text;
    delete item.sourceHash;
    saveCharList();
    renderMemSummaries(char, draft.listId);
  }
  closeChatSummary();
});

function renderMemSummaries(char, listId) {
  var list = document.getElementById(listId || 'memSumList');
  if (!list) return;
  list.innerHTML = '';
  var real = charList[findCharIdx(char.id)];
  if (!real || !real.memory || !real.memory.summaries.length) {
    list.innerHTML = '<div class="auto-hint">还没有总结</div>';
    return;
  }
  var mem = real.memory;
  mem.summaries.forEach(function(s, i) {
    var item = document.createElement('div');
    item.className = 'mem-sum-item';
    var head = document.createElement('div');
    head.className = 'mem-sum-head';
    var view = document.createElement('button');
    view.type = 'button';
    view.className = 'mem-sum-view';
    var info = document.createElement('span');
    info.className = 'mem-sum-meta';
    info.textContent = chatSummaryMeta(s, s.text);
    var snippet = document.createElement('span');
    snippet.className = 'mem-sum-snippet';
    snippet.textContent = s.text;
    view.appendChild(info);
    view.appendChild(snippet);
    view.addEventListener('click', function() { openChatSummary(real, s, listId); });
    var del = document.createElement('button');
    del.type = 'button';
    del.textContent = '删除';
    del.addEventListener('click', function() {
      openConfirm('删除这段总结？', function() {
        var index = mem.summaries.indexOf(s);
        if (index < 0) return;
        mem.summaries.splice(index, 1);
        if (index === mem.summaries.length) mem.upTo = s.from;
        saveCharList();
        renderMemSummaries(real, listId);
      });
    });
    head.appendChild(view);
    head.appendChild(del);
    item.appendChild(head);
    list.appendChild(item);
  });
}

document.getElementById('memSumNowBtn').addEventListener('click', function() {
  var btn = this;
  if (editingCharIndex < 0) { showToast('请先保存角色', 'error'); return; }
  var char = charList[editingCharIndex];
  var total = splitRounds(getChatHistory(editingCharIndex)).length;
  var upTo = getCharMemory(char).upTo || 0;
  if (total <= upTo) { showToast('没有需要总结的新内容', 'success'); return; }
  btn.disabled = true;
  btn.textContent = '总结中…';
  summarizeRounds(editingCharIndex, upTo, total)
    .then(function() { showToast('✓ 已生成总结', 'success'); })
    .catch(function(err) { showToast('✗ ' + err.message, 'error'); })
    .then(function() { btn.disabled = false; btn.textContent = '立即总结'; });
});
