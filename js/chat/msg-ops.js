// 眠花糖机 — 消息操作：多选（批量删除 / 收藏 / 截图，截图在 js/chat/msg-shot.js）、删除本轮、从这里重新生成、清空记录

// =============================================
// 一轮回复 = 角色同一次回复拆成的几条（时间相同的连续角色消息）
// =============================================
function replyGroupOf(hist, m) {
  var i = hist.indexOf(m);
  if (i < 0) return null;
  var s = i, e = i;
  while (s > 0 && m.time && hist[s - 1].role === 'assistant' && hist[s - 1].time === m.time) s--;
  while (e < hist.length - 1 && m.time && hist[e + 1].role === 'assistant' && hist[e + 1].time === m.time) e++;
  return { start: s, end: e };
}

// 删除本轮：把这条所在的整轮回复删掉
function deleteRound(listId, m) {
  var hist = histOfList(listId), g = replyGroupOf(hist, m);
  if (!g) return;
  var n = g.end - g.start + 1;
  openConfirm('删除这一轮回复（' + n + ' 条）？删除后 TA 也不会再看到', function() {
    hist.splice(g.start, n);
    saveHistories();
    renderRoomLists(openingChatCharIdx);
  });
}

// 从这里重新生成：等待时存档仍保留原分支，提交新回复才替换。
function regenerateFrom(listId, m) {
  if (genHere()) { showToast('正在回复中', 'error'); return; }
  var hist = histOfList(listId), g = replyGroupOf(hist, m), owner = charOfHistory(hist);
  if (!g || !owner || m.role !== 'assistant') return;
  var tail = hist.slice(g.start);
  openConfirm('从这一轮重新生成？成功后会替换从这轮开始的 ' + tail.length + ' 条消息，并撤销其中可追溯的记忆变化。失败或停止会保留原记录。', function() {
    if (genHere() || pendingRegenerations.has(hist) || getActiveHistory(openingChatCharIdx) !== hist ||
        charOfHistory(hist) !== owner || hist.length !== g.start + tail.length ||
        tail.some(function(item, i) { return hist[g.start + i] !== item || item._genning; })) {
      showToast('记录有变化或仍在生成，请稍后重新选择', 'plain');
      return;
    }
    var pending = { fromHistory:true, start:g.start, previous:hist[g.start - 1], messages:tail };
    if (hist === chatHistories[owner.id]) {
      // 手改过或没有校验信息的旧总结保留。自动总结中包含被替换轮次的部分不再引用。
      pending.completeRounds = Math.max(0, splitRounds(hist.slice(0, g.start + 1)).length - 1);
    }
    pendingRegenerations.set(hist, pending);
    hist.length = g.start;
    function finish(ok, err, cfg) {
      if (pendingRegenerations.get(hist) !== pending) return;
      pendingRegenerations.delete(hist);
      if (charOfHistory(hist) !== owner) return;
      if (!ok) {
        var pos = pending.previous ? hist.indexOf(pending.previous) + 1 : 0;
        if (!pos && pending.previous) pos = Math.min(hist.length, g.start);
        var more = hist.splice(pos);
        tail.forEach(function(item) { hist.push(item); });
        more.forEach(function(item) { hist.push(item); });
      }
      saveHistories();
      if (err && err.name !== 'AbortError') {
        errRemember(hist, err, cfg, { anchor:tail[tail.length - 1], operation:'regenerate' });
        showToast('未能重新生成，已保留原记录', 'error');
      }
      if (charList[openingChatCharIdx] === owner) renderRoomLists(openingChatCharIdx);
      renderChatCharList();
    }
    try {
      renderRoomLists(openingChatCharIdx);
      sendMsg('', true, function(added) { finish(added.length > 0); },
        function(err, cfg) { finish(false, err, cfg); });
    } catch (err) {
      finish(false, err, getApiCfg(owner));
    }
  });
}

// =============================================
// 多选：长按消息选「多选」进入，点消息勾选；底部换成 全选 / 收藏 / 删除 / 完成
// =============================================
var msgSel = null;   // { list, listId, picked: [元素] }
var crSelectBar = document.getElementById('crSelectBar');
function msgSelecting() { return !!msgSel; }

// 消息和报错提示都是列表的直接子元素。报错另有独立删除操作。
function selectableEls(list) {
  return Array.prototype.filter.call(list.children, function(el) { return !!(el._msg || el._deleteError); });
}
function paintSelectBar() {
  var n = msgSel ? msgSel.picked.length : 0;
  document.getElementById('crSelCount').textContent = '已选 ' + n + ' 条';
  document.getElementById('crSelDel').disabled = !n;
  var hasMessages = msgSel && msgSel.picked.some(function(el) { return !!el._msg; });
  document.getElementById('crSelFav').disabled = !hasMessages;
  document.getElementById('crSelForward').disabled = !hasMessages;
  var shot = document.getElementById('crSelShot');
  if (shot) shot.disabled = !hasMessages;
  var all = msgSel && n && n === selectableEls(msgSel.list).length;
  document.getElementById('crSelAll').textContent = all ? '全不选' : '全选';
}
function togglePick(el, on) {
  var i = msgSel.picked.indexOf(el);
  if (on === undefined) on = i < 0;
  if (on && i < 0) msgSel.picked.push(el);
  if (!on && i >= 0) msgSel.picked.splice(i, 1);
  el.classList.toggle('cr-sel', on);
}
function enterMsgSelect(listId, firstEl) {
  exitMsgSelect();
  var list = document.getElementById(listId);
  msgSel = { list: list, listId: listId, picked: [] };
  list.classList.add('cr-selecting');
  if (firstEl && (firstEl._msg || firstEl._deleteError)) togglePick(firstEl, true);
  closeCrPlusPanel();
  if (typeof stkSuggest !== 'undefined') stkSuggest.classList.remove('open');
  crBottomBar.style.display = 'none';
  crSelectBar.classList.add('open');
  paintSelectBar();
}
function selectFromHere(listId, row) {
  enterMsgSelect(listId, null);
  var list = msgSel.list;
  while (row && row.parentNode !== list) row = row.parentNode;
  var els = selectableEls(list), i = els.indexOf(row);
  if (i < 0) { paintSelectBar(); return; }
  els.slice(i).forEach(function(el) { togglePick(el, true); });
  paintSelectBar();
  showToast('已选中从这条往后的 ' + (els.length - i) + ' 条，点下面「删除」', 'plain');
}
function exitMsgSelect() {
  if (!msgSel) return;
  msgSel.list.classList.remove('cr-selecting');
  msgSel.picked.forEach(function(el) { el.classList.remove('cr-sel'); });
  msgSel = null;
  crSelectBar.classList.remove('open');
  crBottomBar.style.display = '';
}

// 多选时点消息 = 勾选（拦在气泡自己的点击前面，比如点图片看大图、点语音播放）
['chatMsgList', 'dramaMsgList'].forEach(function(id) {
  var list = document.getElementById(id);
  if (!list) return;
  list.addEventListener('click', function(e) {
    if (!msgSel || msgSel.list !== list) return;
    e.stopPropagation();
    e.preventDefault();
    var el = e.target;
    while (el && el.parentNode !== list) el = el.parentNode;
    if (!el || (!el._msg && !el._deleteError)) return;
    togglePick(el);
    paintSelectBar();
  }, true);
  // 多选时双击头像不拍一拍
  list.addEventListener('dblclick', function(e) { if (msgSel && msgSel.list === list) e.stopPropagation(); }, true);
});

document.getElementById('crSelAll').addEventListener('click', function() {
  if (!msgSel) return;
  var els = selectableEls(msgSel.list), all = msgSel.picked.length === els.length;
  els.forEach(function(el) { togglePick(el, !all); });
  paintSelectBar();
});
document.getElementById('crSelDone').addEventListener('click', exitMsgSelect);

document.getElementById('crSelDel').addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.length) return;
  var sel = msgSel, n = sel.picked.length;
  var includesErrors = sel.picked.some(function(el) { return !!el._deleteError; });
  var title = '删除选中的 ' + n + (includesErrors ? ' 条记录？' : ' 条消息？删除后 TA 也不会再看到');
  openConfirm(title, function() {
    var hist = histOfList(sel.listId);
    sel.picked.forEach(function(el) {
      if (el._deleteError) { el._deleteError(false); return; }
      var i = hist.indexOf(el._msg);
      if (i >= 0) hist.splice(i, 1);
    });
    exitMsgSelect();
    saveHistories();
    renderRoomLists(openingChatCharIdx);
    showToast('✓ 已删除 ' + n + ' 条', 'success');
  });
});

// 按原顺序整理选中的消息，供收藏和转发使用。
function selectedChatRecord() {
  var char = charList[openingChatCharIdx] || {};
  var charName = char.charAlias || char.charName || '角色';
  var myName = resolveCharAccount(char).nickname || '我';
  var lines = [], images = [], counts = [];
  selectableEls(msgSel.list).filter(function(el) { return el._msg && msgSel.picked.indexOf(el) >= 0; }).forEach(function(el) {
    var m = el._msg;
    if (!m.recalled && m.forward && Array.isArray(m.forward.lines)) {
      m.forward.lines.forEach(function(line, i) {
        lines.push(line);
        counts.push(m.forward.counts[i]);
      });
      chatRecordImageSources(m).forEach(function(src) { images.push(src); });
      return;
    }
    var photos = chatRecordImageSources(m);
    counts.push(photos.length);
    photos.forEach(function(src) { images.push(src); });
    var text = m.recalled ? '[撤回了一条消息]' : m.pat ? '[拍一拍]' : m.action ? '[操作]' : m.cal ? '[' + m.cal.kind + '] ' + m.cal.title : photos.length ? (photos.length > 1 ? '[图片 · ' + photos.length + ' 张]' : '[图片]')
      : m.voice ? '[语音]' + (m.transcript ? ' ' + m.transcript : '') : String(m.content || '').replace(/〔译〕/, '\n（译）');
    if (m.role === 'assistant') text = fillMacros(text, char);
    var speaker = m.speaker && charList.find(function(c) { return c.id === m.speaker; });
    lines.push((m.role === 'user' ? myName : speaker ? (speaker.charAlias || speaker.charName || '角色') : charName) + '：' + text);
  });
  return { text: lines.join('\n'), images: images, forward: { lines: lines, counts: counts },
    source: '与 ' + charName + (msgSel.listId === 'dramaMsgList' ? ' 的剧情' : ' 的聊天') };
}

document.getElementById('crSelFav').addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.some(function(el) { return el._msg; })) return;
  var record = selectedChatRecord();
  addFav({ kind: 'text', author: '聊天记录', time: Date.now(),
    text: record.text, source: record.source, images: record.images });
  exitMsgSelect();
});

var crForwardOverlay = document.getElementById('crForwardOverlay');
var crForwardTarget = document.getElementById('crForwardTarget');
closeOnBackdrop(crForwardOverlay);
document.getElementById('crForwardCancel').addEventListener('click', function() {
  crForwardOverlay.classList.remove('open');
});
document.getElementById('crSelForward').addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.some(function(el) { return el._msg; })) return;
  crForwardTarget.replaceChildren();
  var placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '请选择';
  crForwardTarget.appendChild(placeholder);
  charList.forEach(function(c) {
    if (!c || !c.id) return;
    var option = document.createElement('option');
    option.value = c.id;
    option.textContent = c.charAlias || c.charName || '未命名';
    crForwardTarget.appendChild(option);
  });
  crForwardOverlay.classList.add('open');
});
document.getElementById('crForwardForm').addEventListener('submit', function(event) {
  event.preventDefault();
  var index = charList.findIndex(function(c) { return c.id === crForwardTarget.value; });
  if (index < 0 || !msgSel) return;
  var record = selectedChatRecord();
  if (!record.text) return;
  var char = charList[index], hist = getChatHistory(index), time = Date.now();
  var message = { role: 'user', content: '【转发聊天记录】\n' + record.source + '\n' + record.text,
    time: time, forward: Object.assign({ title: record.source }, record.forward) };
  if (record.images.length) {
    message.imgSrc = record.images[0];
    message.images = record.images.map(function(src) { return { src: src }; });
  }
  hist.push(message);
  char.inChat = true;
  char.chatTouchedAt = time;
  saveCharList();
  saveHistories();
  crForwardOverlay.classList.remove('open');
  var showingTarget = openingChatCharIdx === index && msgSel.listId === 'chatMsgList';
  exitMsgSelect();
  if (showingTarget) renderRoomLists(index);
  renderChatCharList();
  showToast('✓ 已转发', 'success');
});

// 离开聊天窗口、切换聊天 / 剧情时退出多选
(function() {
  var back = document.querySelector('#appChatRoom .back-btn');
  if (back) back.addEventListener('click', exitMsgSelect);
  [msgBtnChat, msgBtnContacts].forEach(function(b) { b.addEventListener('click', exitMsgSelect); });
})();

// =============================================
// 清空记录（角色设置「聊天」页）
// =============================================
function clearCharHistory(kind) {
  if (editingCharIndex < 0) { showToast('请先保存角色', 'error'); return; }
  var char = charList[editingCharIndex];
  var store = kind === 'drama' ? dramaHistories : chatHistories;
  var n = (store[char.id] || []).length;
  var label = kind === 'drama' ? '剧情' : '聊天';
  if (!n) { showToast('还没有' + label + '记录', 'success'); return; }
  openConfirm('清空和「' + (char.charAlias || char.charName || '这个角色') + '」的全部' + label + '记录（' + n + ' 条）？清空后找不回来', function() {
    store[char.id] = [];
    saveHistories();
    if (openingChatCharIdx === editingCharIndex) { exitMsgSelect(); renderRoomLists(openingChatCharIdx); }
    if (typeof renderChatCharList === 'function') renderChatCharList();
    showToast('✓ 已清空' + label + '记录', 'success');
  });
}
document.getElementById('csClearChat').addEventListener('click', function() { clearCharHistory('chat'); });
document.getElementById('csClearDrama').addEventListener('click', function() { clearCharHistory('drama'); });
