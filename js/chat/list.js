// 眠花糖机 — 消息列表：会话卡片、最后一条消息预览、未读数、删除会话

// =============================================
// 聊天列表角色卡片渲染 + 聊天对话界面
// =============================================
var appChatRoom        = document.getElementById('appChatRoom');
var backChatRoom       = document.getElementById('backChatRoom');
var chatRoomSettingsBtn= document.getElementById('chatRoomSettingsBtn');
var chatRoomTitle      = document.getElementById('chatRoomTitle');
var openingChatCharIdx = -1;

// 会话的最后一条消息（聊天与剧情里时间较晚的那条；旧消息没有时间时取聊天记录最后一条）
var autoPreviewNodes = new WeakMap();
function syncAutoPreview(char) {
  var node = autoPreviewNodes.get(char);
  if (!node) return;
  var hist = chatHistories[char.id] || [];
  node.textContent = typeof genKey === 'function' && genStates[genKey(char, true)]?.auto
    ? '正在输入…' : msgPreviewText(hist[hist.length - 1], char);
}

function lastSessionMsg(char) {
  var c = chatHistories[char.id] || [], d = dramaHistories[char.id] || [];
  var lc = c[c.length - 1], ld = d[d.length - 1];
  if (lc && ld && (ld.time || 0) > (lc.time || 0)) return ld;
  return lc || ld || null;
}
function msgPreviewText(m) {
  if (!m) return '暂无聊天记录';
  if (m.recalled) return (m.role === 'user' || m.recalledBy === 'user') ? '你撤回了一条消息' : '对方撤回了一条消息';
  if (m.action) return '[操作] ' + (typeof actionTitle === 'function' ? actionTitle(m.action) : '');
  if (m.pat) return '[拍一拍]';
  if (m.note) return m.note;
  if (m.cal) return '[' + m.cal.kind + '] ' + m.cal.title;
  if (m.play && typeof playPreview === 'function') return playPreview(m);
  if (m.game && typeof gamePreview === 'function') return gamePreview(m);
  if (m.forward) return '[聊天记录] ' + (m.forward.title || '');
  if (m.imgSrc) return '[图片]';
  if (m.file) return '[文件] ' + (m.file.name || '');
  if (m.textImg) return '[图片]';
  if (m.voice) return '[语音]' + (m.transcript ? ' ' + m.transcript : '');
  var t = String(m.content || '').replace(/〔译〕[\s\S]*$/, '').replace(/\s+/g, ' ').trim();
  return m.role === 'assistant' ? t.replace(/([^。.…])。$/, '$1') : t;   // 角色句尾的句号不显示（和聊天窗口一样）
}

// 剧情看到哪儿了：角色 id → 时间。剧情里有比这更新的角色回复，列表卡片下面多一行「[剧情]：…」（用户要的）
// 第一次用这个版本时从现在算起，以前的剧情不算新的
var dramaSeen = mphoneStore.load('mphone_drama_seen', null);
if (!dramaSeen) { dramaSeen = { _since: Date.now() }; mphoneStore.save('mphone_drama_seen', dramaSeen); }
function crDramaSeen(char) {
  if (!char || !char.id) return;
  dramaSeen[char.id] = Date.now();
  mphoneStore.save('mphone_drama_seen', dramaSeen);
}
function dramaNewMsg(char) {
  var d = dramaHistories[char.id] || [];
  for (var i = d.length - 1; i >= 0; i--) {
    if (d[i].role !== 'assistant' || d[i].action) continue;
    return (d[i].time || 0) > (dramaSeen[char.id] || dramaSeen._since || 0) ? d[i] : null;
  }
  return null;
}

// 消息列表：MianIN 固定在最上面，然后置顶的，其余按最后一条消息的时间从新到旧；左滑出现 置顶 / 标为未读 / 删除（MianIN 不能左滑）
var SESSION_SWIPE_W = 168;
var chatSessionSearch = document.getElementById('chatSessionSearch');
var chatHistorySearchForm = document.getElementById('chatHistorySearchForm');
var chatHistorySearchButton = document.getElementById('chatHistorySearchButton');
function chatSearchText(text) { return String(text || '').normalize('NFKC').toLowerCase(); }
function renderChatHistorySearch() {
  var via = document.getElementById('chatHistorySearchResults');
  var matches = document.getElementById('chatHistorySearchMatches');
  var query = chatSearchText(chatSessionSearch.value.trim());
  via.querySelector('.chat-search-filters')?.remove();
  via.closest('.chat-panel').classList.toggle('chat-search-open',!!query);
  via.hidden = !query;
  chatHistorySearchForm.classList.toggle('searching', !!query);
  chatHistorySearchButton.setAttribute('aria-label', query ? '关闭搜索' : '搜索聊天记录');
  chatSessionSearch.readOnly = !!query;
  document.getElementById('chatCharList').hidden = !!query;
  matches.replaceChildren();
  if (!query) return;
  var hits = [];
  charList.forEach(function(char) {
    var history = chatHistories[char.id] || [];
    history.forEach(function(message, position) {
      var text = historyPlainText(message).replace(/\s+/g, ' ');
      var offset = chatSearchText(text).indexOf(query);
      if (offset !== -1) hits.push({ char: char, message: message, position: position, text: text, offset: offset });
    });
  });
  hits.sort(function(a, b) { return (b.message.time || 0) - (a.message.time || 0) || b.position - a.position; });
  var controls = document.createElement('div');
  controls.className = 'chat-search-filters';
  var status = document.getElementById('chatHistorySearchStatus');
  status.before(controls);
  function filter(label, all) {
    var select = document.createElement('select');
    select.setAttribute('aria-label', label);
    select.add(new Option(all, ''));
    controls.appendChild(select);
    return select;
  }
  var room = filter('按聊天筛选', '全部聊天');
  var person = filter('按发言人筛选', '全部发言人');
  // 同名时优先显示已有账号名。群内仍按该群的昵称显示。
  var peopleById = new Map(), duplicates = new Map();
  charList.forEach(function(c){
    var name = c.isGroup ? groupTitle(c) : groupLabel(c);
    duplicates.set(name,(duplicates.get(name)||0)+1);
    peopleById.set(c.id,{char:c,name:name});
  });
  var sequence = new Map();
  peopleById.forEach(function(item){
    if (duplicates.get(item.name)<2) return;
    var n = (sequence.get(item.name)||0)+1;
    sequence.set(item.name,n);
    item.name += item.char.charHandle ? ' · '+item.char.charHandle : ' · '+n;
  });
  var names = new Map(), rooms = new Map();
  hits.forEach(function(hit) {
    var m = hit.message, c = hit.char;
    var name = peopleById.get(c.id).name;
    rooms.set(String(c.id), name);
    var member = c.isGroup && m.speaker != null ? peopleById.get(m.speaker)?.char : null;
    hit.sender = m.role === 'user' ? '我' : m.role !== 'assistant' ? '系统' :
      !c.isGroup ? name : member ? groupNick(c,member) : '未知群成员';
    hit.key = m.role === 'user' ? 'me' : m.role !== 'assistant' ? 'system' :
      c.isGroup && !member ? 'unknown:'+c.id : 'char:'+(member || c).id;
    var globalName = member ? peopleById.get(member.id).name : hit.sender;
    names.set(hit.key,globalName);
  });
  rooms.forEach(function(name,id){ room.add(new Option(name,id)); });
  var selected, offset, more = document.createElement('button');
  more.type = 'button';
  more.className = 'chat-search-more';
  more.onclick = next;
  function refresh() {
    var people = new Map(), prior = person.value;
    var subset = hits.filter(function(hit){
      if (room.value && String(hit.char.id) !== room.value) return false;
      people.set(hit.key,room.value ? hit.sender : names.get(hit.key));
      return true;
    });
    person.options.length = 1;
    people.forEach(function(name,key){ person.add(new Option(name,key)); });
    person.value = people.has(prior) ? prior : '';
    selected = subset.filter(function(hit){return !person.value || hit.key === person.value;});
    offset = 0;
    matches.replaceChildren();
    matches.scrollTop = 0;
    next();
  }
  room.onchange = person.onchange = refresh;
  function next() {
    var start = offset, top = matches.scrollTop;
    more.remove();
    offset = Math.min(selected.length,offset+40);
    selected.slice(start,offset).forEach(addHit);
    status.textContent = !offset ? '没有找到相关聊天记录' : '共 '+selected.length+' 条'+(offset<selected.length?' · 已显示 '+offset+' 条':'');
    if (offset<selected.length) {
      more.textContent = '加载更早的 '+Math.min(40, selected.length-offset)+' 条';
      matches.appendChild(more);
    }
    matches.scrollTop = top;
  }
  refresh();
  function addHit(hit) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'chat-history-result';
    var meta = document.createElement('span');
    meta.className = 'chat-history-result-meta';
    var title = document.createElement('strong');
    title.textContent = rooms.get(String(hit.char.id));
    var time = document.createElement('span');
    time.textContent = hit.message.time ? fmtListTime(hit.message.time) : '';
    meta.append(title, time);
    var snippet = document.createElement('span');
    snippet.className = 'chat-history-result-text';
    var start = Math.max(0, hit.offset - 24);
    snippet.textContent = (start ? '…' : '') + hit.text.slice(start, start + 95) + (hit.text.length > start + 95 ? '…' : '');
    var sender = document.createElement('strong');
    sender.textContent = hit.sender + (hit.message.forward ? ' · 转发' : hit.message.voice ? ' · 语音' : '') + '　';
    snippet.prepend(sender);
    button.append(meta, snippet);
    button.addEventListener('click', function() {
      var index = charList.indexOf(hit.char);
      if (index < 0 || !getChatHistory(index).includes(hit.message) || hit.message.recalled) {
        renderChatHistorySearch();
        showToast('这条聊天记录已变动', 'plain');
        return;
      }
      openChatListSession(index, hit.message);
    });
    matches.appendChild(button);
  }
}
chatHistorySearchForm.addEventListener('submit', function(event) {
  event.preventDefault();
  if (chatSessionSearch.readOnly) chatSessionSearch.value = '';
  if (!chatSessionSearch.value.trim() && !chatSessionSearch.readOnly) {
    chatSessionSearch.focus();
    return;
  }
  renderChatHistorySearch();
  chatSessionSearch.blur();
});

function openChatListSession(index, message) {
  var char = charList[index];
  if (!char) return;
  chatRoomSession++;
  openingChatCharIdx = index;
  msgBtnChat.classList.remove('has-new');
  msgBtnContacts.classList.remove('has-new');
  renderRoomLists(index);
  var hadUnread = !!chatUnread[char.id];
  if (hadUnread) {
    delete chatUnread[char.id];
    mphoneStore.save('mphone_unread', chatUnread);
    var badge = document.querySelector('#chatCharList .chat-char-card[data-index="' + index + '"] .chat-unread-badge');
    if (badge) badge.remove();
    updateUnreadTotal();
  }
  chatRoomTitle.textContent = char.isGroup && typeof groupTitle === 'function' ? groupTitle(char) : (char.charAlias || char.charName || '未命名');
  applyChatRoomStyle(char);
  switchChatRoomSubView(message || hadUnread ? 'chat' : crLastView[char.id] === 'contacts' ? 'contacts' : 'chat');
  appChatRoom.classList.add('active');
  if (message) revealChatSearchMessage(message);
}
function renderChatCharList() {
  var list = document.getElementById('chatCharList');
  list.innerHTML = '';
  var sessions = [];
  charList.forEach(function(char, i) {
    if (!char.inChat && !char.builtinAssistant) return;   // MianIN 一直在列表里
    var last = lastSessionMsg(char);
    sessions.push({ char: char, idx: i, last: last, time: (last && last.time) || char.chatTouchedAt || 0 });
  });
  sessions.sort(function(a, b) {
    // MianIN 固定在最上面（用户要的），然后是置顶的，再按时间
    if (!!a.char.builtinAssistant !== !!b.char.builtinAssistant) return a.char.builtinAssistant ? -1 : 1;
    if (!!a.char.pinned !== !!b.char.pinned) return a.char.pinned ? -1 : 1;
    return (b.time - a.time) || (a.idx - b.idx);
  });

  sessions.forEach(function(s) {
    var char = s.char, i = s.idx;
    var row = document.createElement('div');
    row.className = 'swipe-row chat-session';
    row.dataset.section = char.builtinAssistant || char.pinned ? 'pinned' : 'recent';

    var acts = document.createElement('div');
    acts.className = 'swipe-acts';
    // MianIN 不能取消置顶、不能删除，只能标已读 / 未读
    var helper = !!char.builtinAssistant;
    (helper ? [['unread', chatUnread[char.id] ? '标为已读' : '标为未读']] : [['pin', char.pinned ? '取消置顶' : '置顶'],
     ['unread', chatUnread[char.id] ? '标为已读' : '标为未读'],
     ['delete', '删除']]).forEach(function(a) {
      var b = document.createElement('button');
      b.className = 'swipe-btn swipe-' + a[0];
      b.textContent = a[1];
      b.addEventListener('click', function(e) {
        e.stopPropagation();
        closeSwipeRow(row);
        if (a[0] === 'pin') { char.pinned = !char.pinned; saveCharList(); renderChatCharList(); }
        else if (a[0] === 'unread') {
          if (chatUnread[char.id]) delete chatUnread[char.id]; else chatUnread[char.id] = 1;
          mphoneStore.save('mphone_unread', chatUnread);
          renderChatCharList();
        }
        else openSessionDelete(char);
      });
      acts.appendChild(b);
    });

    var card = document.createElement('div');
    card.className = 'chat-char-card' + (char.pinned || helper ? ' pinned' : '') + (helper ? ' helper' : '');
    card.dataset.index = i;

    var av = document.createElement('div');
    av.className = 'chat-char-card-avatar';
    paintCharAvatar(av, char);

    var info = document.createElement('div');
    info.className = 'chat-char-card-info';

    var head = document.createElement('div');
    head.className = 'chat-char-card-head';
    var nameEl = document.createElement('div');
    nameEl.className = 'chat-char-card-name';
    nameEl.textContent = char.charAlias || char.charName || '未命名';
    head.appendChild(nameEl);
    // 手动置顶的：名字旁边一颗粉色小爱心（画的，不用 emoji）；MianIN 不显示爱心，右边是小助手的标
    if (char.pinned && !helper) {
      var pin = document.createElement('span');
      pin.className = 'chat-card-pin';
      pin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.2 5 6.7 5c2 0 3.4 1.1 4.3 2.4.4.6 1.6.6 2 0C13.9 6.1 15.3 5 17.3 5c3.5 0 5.5 3.6 4.2 6.8C19.5 16.4 12 21 12 21z"/></svg>';
      head.appendChild(pin);
    }
    if (s.last && s.last.time) {
      var timeEl = document.createElement('span');
      timeEl.className = 'chat-char-card-time';
      timeEl.textContent = fmtListTime(s.last.time);
      head.appendChild(timeEl);
    }

    var lastEl = document.createElement('div');
    lastEl.className = 'chat-char-card-last';
    autoPreviewNodes.set(char, lastEl);
    syncAutoPreview(char);

    info.appendChild(head);
    info.appendChild(lastEl);
    var dNew = dramaNewMsg(char);
    if (dNew) {
      var dEl = document.createElement('div');
      dEl.className = 'chat-char-card-drama';
      dEl.textContent = '[剧情]：' + msgPreviewText(dNew, char);
      info.appendChild(dEl);
    }
    card.appendChild(av);
    card.appendChild(info);
    if (helper) {
      var hb = document.createElement('span');
      hb.className = 'chat-card-helper';
      hb.title = '小助手';
      hb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>';
      card.appendChild(hb);
    }
    if (chatUnread[char.id]) {
      var badge = document.createElement('span');
      badge.className = 'chat-unread-badge';
      badge.textContent = chatUnread[char.id] > 99 ? '99+' : chatUnread[char.id];
      card.appendChild(badge);
    }

    card.addEventListener('click', function() { openChatListSession(i); });

    // MianIN 固定在最上面，没有左滑（用户要的）
    if (!helper) row.appendChild(acts);
    row.appendChild(card);
    if (!helper) bindSwipeActions(row, card, acts, SESSION_SWIPE_W);
    list.appendChild(row);
  });
  updateUnreadTotal();
  renderContactList();
  if (typeof renderMoments === 'function') renderMoments();   // 最上面那排「此刻」圆圈
}

// 底部「消息」标签上的未读总数
function updateUnreadTotal() {
  var badge = document.getElementById('chatTabBadge');
  if (!badge) return;
  var total = 0;
  charList.forEach(function(c) { if (c.inChat) total += chatUnread[c.id] || 0; });
  badge.textContent = total > 99 ? '99+' : total;
  badge.classList.toggle('show', total > 0);
  // 桌面上的 Chat 图标：有未读就一个小红点，不显示数字
  var dock = document.querySelector('#dockChat .dock-icon');
  if (dock) dock.classList.toggle('has-unread', total > 0);
}

// 删除会话：只从列表移走（保留记录），或连聊天记录一起删除
var sessionDelTarget = null;
function openSessionDelete(char) {
  if (char && char.builtinAssistant) return;   // MianIN 删不掉
  sessionDelTarget = char;
  document.getElementById('sessionDelName').textContent = '删除与「' + (char.charAlias || char.charName || '未命名') + '」的聊天';
  document.getElementById('sessionDelOverlay').classList.add('open');
}
function closeSessionDelete() {
  sessionDelTarget = null;
  document.getElementById('sessionDelOverlay').classList.remove('open');
}
document.getElementById('sessionDelCancel').addEventListener('click', closeSessionDelete);
closeOnBackdrop(document.getElementById('sessionDelOverlay'), closeSessionDelete);
document.getElementById('sessionDelHide').addEventListener('click', function() {
  var char = sessionDelTarget;
  if (!char) return;
  char.inChat = false;
  char.pinned = false;
  delete chatUnread[char.id];
  mphoneStore.save('mphone_unread', chatUnread);
  saveCharList();
  closeSessionDelete();
  renderChatCharList();
  showToast('已从消息列表移除，聊天记录还在', 'success');
});
document.getElementById('sessionDelClear').addEventListener('click', function() {
  var char = sessionDelTarget;
  if (!char) return;
  char.inChat = false;
  char.pinned = false;
  delete chatHistories[char.id];
  delete dramaHistories[char.id];
  delete chatUnread[char.id];
  saveHistories();
  mphoneStore.save('mphone_unread', chatUnread);
  saveCharList();
  closeSessionDelete();
  renderChatCharList();
  showToast('已删除聊天记录', 'success');
});
