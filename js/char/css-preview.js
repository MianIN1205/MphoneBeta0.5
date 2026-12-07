// 眠花糖机 — MianIN 改样式的确认卡片里放一张缩小版的效果图（用户不要看代码、也不要跳过去来回看）：
// 用一个不跑脚本的小 iframe，带上小手机全部样式表，照真的结构摆一份聊天室（或桌面），套上新样式，缩小放进卡片

// 套用这个改动后，那个角色那个窗口的美化（和 runAction 的算法一样，只是不存）
function cssPreviewPart(a, c) {
  var drama = a.view === 'drama';
  var part = JSON.parse(JSON.stringify(viewLookPart(c, drama)));
  delete part._borrowed;
  part.customCss = assistantCssPatch(part.customCss, a);
  if (drama) part.look = Object.assign({}, part.look || {}, dramaLookPatch(a));
  if (typeof bubblePatch === 'function') part.bubble = Object.assign({}, DEFAULT_BUBBLE, part.bubble || {}, bubblePatch(a, drama));   // 顺便换的气泡
  if (typeof a.showAvatar === 'boolean') part.look = Object.assign({}, part.look || {}, { showAvatar: a.showAvatar });
  return part;
}
// 固定样例走普通消息渲染，无需读取用户的对话、附件或账目。
function cssPreviewMsgs(drama) {
  var start = new Date(2026, 0, 1, 15, 30).getTime();
  var messages = [
    { role: 'user', content: '给你看刚拍的照片。' },
    { role: 'user', imgSrc: 'icons/mianin.jpg' },
    { role: 'assistant', content: '好可爱，给你留个小心心。' },
    { role: 'assistant', voice: { dur: 6, transcriptStatus: 'model' }, transcript: '下次我们一起去拍照。' },
    { role: 'assistant', content: '小心心', sticker: { name: '小心心', url: 'icons/stickers/little-heart.png' } },
    { role: 'user', note: '你拍了拍对方' },
    { role: 'assistant', recalled: true },
    { role: 'user', privateCard: { kind: 'transfer', title: '奶茶钱', recipient: '对方', amount: 18.8, note: '今天我请', state: 'accepted' } },
    { role: 'assistant', privateCard: { kind: 'gift', title: '星星挂件', note: '路过时看到的，想送给你。', keeper: '留给你' } },
    { role: 'assistant', content: '周末见。', mcpLead: { entries: [{ tool: '读网页', state: 'done' }] } }
  ];
  if (drama) messages.unshift({ role: 'user', narr: true, content: '窗边落着细雨，她把一张照片放在桌上。' });
  return messages.map(function(message, index) {
    return Object.assign(message, { time: start + index * 12000, _floor: index + 1 });
  });
}
var cssPreviewSheetCache = new WeakMap();
function cssPreviewSheets() {
  return Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(function(link) {
    if (link.disabled) return '';
    var cached = cssPreviewSheetCache.get(link);
    if (cached && cached.href === link.href) return cached.html;
    var href = link.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    var fallback = '<link rel="stylesheet" href="' + href + '">';
    try {
      if (!link.sheet) return fallback;
      if (link.media && link.media !== 'all') {
        var media = link.media.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
        return '<link rel="stylesheet" href="' + href + '" media="' + media + '">';
      }
      var css = Array.from(link.sheet.cssRules, function(rule) { return rule.cssText; }).join('\n');
      // 含路径的表保留链接，让字体、图片和导入仍以原文件为基准。
      var html = /url\s*\(|@import/i.test(css) ? fallback : '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>';
      cssPreviewSheetCache.set(link, { href: link.href, html: html });
      return html;
    } catch (_) { return fallback; }
  }).join('');
}
// 聊天室：复制一份真的结构，把消息列表换成那个角色的几条
function cssPreviewRoomHtml(a, c) {
  var drama = a.view === 'drama', idx = charList.indexOf(c);
  var list = document.createElement('div');
  list.className = 'chat-msg-list';
  list.id = drama ? 'dramaMsgList' : 'chatMsgList';
  list._lookPreview = true;
  var empty = document.createElement('div');
  var keep = openingChatCharIdx;
  if (c._lookSample) { idx = charList.length; charList.push(c); }
  openingChatCharIdx = idx;   // 头像、名字、{{char}} 用预览对象
  try { cssPreviewMsgs(drama).forEach(function(m) { renderHistMsg(m, list, empty); }); }
  finally { openingChatCharIdx = keep; if (c._lookSample) charList.pop(); }
  var room = appChatRoom.cloneNode(true);
  room.classList.add('active');
  room.classList.toggle('cr-drama', drama);
  room.classList.add('cr-qb-on');
  room.removeAttribute('style');
  room.querySelectorAll('.cr-status-panel, .cr-sp-mask, .cr-plus-panel:not(#crPlusPanel), .cr-select-bar, .stk-suggest, .cr-quote-bar, .mine-acc-overlay').forEach(function(el) { el.remove(); });
  room.querySelectorAll('.cr-view').forEach(function(v) { v.classList.toggle('active', (v.dataset.crview === 'contacts') === drama); });
  room.querySelector('#msgBtnChat').classList.toggle('active', !drama);
  room.querySelector('#msgBtnContacts').classList.toggle('active', drama);
  room.querySelector('#msgToggleSlider').classList.toggle('contacts', drama);
  var bar = room.querySelector('.chat-room-bottom');
  if (bar) { bar.classList.toggle('drama-mode', drama); bar.classList.remove('panel-open'); }
  var title = room.querySelector('.chat-room-title-text');
  if (title && title.firstElementChild) {
    title.firstElementChild.textContent = c.charAlias || c.charName || '';
    title.lastElementChild.textContent = '美化测试样例';
  }
  var draft = room.querySelector('#crInput');
  if (draft) { draft.textContent = ''; draft.value = ''; draft.readOnly = true; }
  var photo = list.querySelector('.img-bubble img');
  if (photo) { photo.width = 480; photo.height = 480; }
  var old = room.querySelector(drama ? '#dramaMsgList' : '#chatMsgList');
  if (old) old.parentNode.replaceChild(list, old);
  var other = room.querySelector(drama ? '#chatMsgList' : '#dramaMsgList');
  if (other) other.innerHTML = '';
  var part = cssPreviewPart(a, c);
  var look = Object.assign({}, DEFAULT_LOOK, part.look || {});
  room.classList.toggle('cr-no-avatar', !look.showAvatar);
  room.classList.toggle('cr-head-avatar', !!look.headAvatar);
  room.classList.toggle('cr-head-left', look.headAlign === 'left');
  room.classList.remove('cr-has-status');
  room.classList.toggle('is-group', !!c.isGroup);
  room.classList.toggle('no-drama', !!c.builtinAssistant);
  var qb = room.querySelector('#crQuickBar'), inNav = !!tplBgColor(part);
  room.classList.toggle('cr-qb-in-nav', inNav);
  if (qb) {
    qb.style.removeProperty('display');
    var host = room.querySelector(inNav ? '.settings-nav' : '#chatRoomContent');
    host.insertBefore(qb, inNav ? host.querySelector('.chat-room-right-wrap') : host.firstChild);
    qb.querySelector('#crQuickPop').replaceChildren();
    qb.querySelector('#crQuickPop').classList.remove('open');
    var sample = { api: '示例模型', cot: '轻量', preset: '示例预设', wb: '示例世界书' };
    qb.querySelectorAll('.cr-qb-chip').forEach(function(chip) {
      var key = chip.dataset.qb;
      chip.classList.remove('open');
      chip.style.display = (key === 'cot' && drama || key === 'preset' && !drama) ? 'none' : '';
      chip.querySelector('.cr-qb-val').textContent = sample[key] || '';
    });
  }
  var menu = room.querySelector('#crPlusPanel');
  if (menu) menu.classList.remove('open');
  room.querySelector('#crPlusBtn').classList.remove('active');
  var voice = room.querySelector('#voicePop');
  if (voice) voice.classList.remove('open');
  // 预览是把当前打开的聊天室复制一份。正在和小梦聊天时，底栏上的快捷工作栏是开着的，复制会把她的底栏带进别人的预览。
  // 点「应用」会把卡片重画一遍，于是预览又变回小梦的底栏。这里按要预览的那个人决定：只有预览小梦自己才留工作栏。
  var work = room.querySelector('#mianinWorkbar');
  if (work) {
    var own = !!c.builtinAssistant;
    work.hidden = !own;
    work.style.display = own ? '' : 'none';
    var workPanel = work.querySelector('#mianinWorkPanel');
    if (workPanel) workPanel.hidden = true;
  }
  paintCharAvatar(room.querySelector('#chatRoomHeadAv'), c);
  paintRoomBackground(room, part);
  if (/(?:#msgCtxMenu|\.msg-ctx-menu|\.msg-ctx-group)/.test(part.customCss || '')) {
    var contextMenu = document.getElementById('msgCtxMenu').cloneNode(true);
    contextMenu.classList.add('open');
    contextMenu.style.cssText = 'left:16px;top:42%;';
    contextMenu.querySelectorAll('.msg-ctx-group').forEach(function(group) {
      group.hidden = false;
    });
    contextMenu.querySelectorAll('button').forEach(function(button) {
      button.classList.toggle('hide', button.dataset.act === 'regenFrom');
      button.tabIndex = -1;
    });
    room.appendChild(contextMenu);
  }
  var guard = typeof cssGuard === 'function' ? cssGuard : function(s) { return s || ''; };
  var key = drama ? 'room-drama' : 'room-chat';
  var scopedCss = compileLookAreaCss(key, lookAreaCss[key]);
  return { room: room, css: lookCss(part, '#appChatRoom') + '\n' + windowLookCss(part.customCss || ''), global: c._lookSample ? '' : guard(globalCssForChat()) + '\n' + scopedCss };
}
// 全局样式：桌面（时钟、图标、程序坞）
function cssPreviewDeskHtml(a) {
  var phone = document.querySelector('.phone');
  var wrap = phone.cloneNode(false);
  ['.status-bar', '.wp-blur-layer', '.desktop', '.dock'].forEach(function(s) { var el = phone.querySelector(':scope > ' + s); if (el) wrap.appendChild(el.cloneNode(true)); });
  return { html: wrap.innerHTML, css: '', global: assistantCssPatch(globalCss, a), phoneStyle: phone.getAttribute('style') || '', phoneClass: phone.className };
}
function cssPreviewChatPagesHtml(a) {
  var panel = a.target === 'chat-pages' ? 'messages' : a.target.slice(5);
  var app = document.getElementById('appChat').cloneNode(true);
  app.classList.add('active');
  app.querySelectorAll('.chat-panel').forEach(function(el) { el.classList.toggle('active', el.dataset.panel === panel); });
  app.querySelectorAll('.chat-tab-item').forEach(function(el) { el.classList.toggle('active', el.dataset.tab === panel); });
  var resetKeys = a.mode === 'reset' ? chatLookResetKeys(a.target) : [];
  var previousAreas = a.result?.previousAreas || lookAreaCss;
  var applied = a.result && a.result.area === a.target && typeof a.result.draftPrefix === 'string';
  var previous = applied ? a.result.prev || '' : lookAreaCss[a.target] || '';
  var draft = a.draftCss;
  if (draft === undefined) draft = applied ? a.result.draftPrefix + a.css : assistantCssPatch(previous || '', a);
  var regional = Object.keys(LOOK_AREA_LABELS).filter(function(key) {
    return key === 'chat-pages' || (a.target === 'chat-pages' ? key.startsWith('chat-') : key === a.target);
  });
  function previewCss(css, before) {
    return regional.map(function(key) {
      if (resetKeys.includes(key)) return compileLookAreaCss(key, before ? previousAreas[key] : '');
      return compileLookAreaCss(key, key === a.target ? css : lookAreaCss[key]);
    }).join('\n');
  }
  var list = app.querySelector('#chatCharList');
  if (!list.querySelector('.chat-session')) {
    ['晚风茶话会', '一封慢信'].forEach(function(name, i) {
      var row = document.createElement('div');
      row.className = 'swipe-row chat-session';
      row.dataset.section = i ? 'recent' : 'pinned';
      row.innerHTML = '<div class="chat-char-card"><div class="chat-char-card-avatar">🌷</div><div class="chat-char-card-info"><div class="chat-char-card-head"><div class="chat-char-card-name"></div><div class="chat-char-card-time">18:30</div></div><div class="chat-char-card-last">今天也见到你了。</div></div></div>';
      row.querySelector('.chat-char-card-name').textContent = name;
      row.firstElementChild.classList.toggle('pinned', !i);
      list.appendChild(row);
    });
  }
  var contactList = app.querySelector("#contactList");
  if (!contactList.children.length) contactList.innerHTML = '<div class="chat-char-card"><div class="chat-char-card-avatar">🌼</div><div class="chat-char-card-name">夏橙</div></div>';
  var feed = app.querySelector('#feedList');
  if (!feed.querySelector('.feed-post')) {
    feed.innerHTML = '<article class="feed-post"><div class="feed-post-head"><div class="feed-post-av">🌼</div><div class="feed-post-meta"><div class="feed-post-name">夏橙</div><div class="feed-post-time">18:30</div></div></div><div class="feed-post-text">今天窗边的光很好看。</div><div class="feed-likes">♡ 秋禾</div><div class="feed-comment"><span class="feed-comment-avatar">秋</span><div><div class="feed-comment-head"><span class="feed-comment-names"><b>秋禾</b></span></div><div class="feed-comment-body">下次一起去散步吧。</div></div></div></article>';
  }
  return {
    html: app.outerHTML, css: previewCss(prepareLookAreaDraft(a.target, draft, previous)),
    global: cssGuard(globalCss), chatPanel: panel, chatTabs: a.target === 'chat-pages',
    beforeCss: previewCss(previous, true)
  };
}
function cssPreviewSharedRoomHtml(a) {
  var drama = a.target === 'room-drama';
  var p = cssPreviewRoomHtml({ view: drama ? 'drama' : 'chat' }, assistantSampleChar());
  if (drama) p.room.classList.remove('no-drama');
  p.room.querySelector('.chat-room-main-title').textContent = drama ? '剧情窗口预览' : '聊天窗口预览';
  p.global = cssGuard(globalCssForChat()) + '\n' + compileLookAreaCss(a.target, assistantCssPatch(lookAreaCss[a.target] || '', a));
  return p;
}
document.getElementById('lookAreaCssPreview').addEventListener('click', function() {
  var target = lookAreaSelect.value;
  if (!target.startsWith('chat-')) return;
  var preview = cssMiniPreview({ target: target, draftCss: lookAreaInput.value }, true);
  if (preview) openActionLookPreview(preview, this, null, false, LOOK_AREA_LABELS[target] + ' · 预览');
});
function syncChatAreaPreviewButton() {
  document.getElementById('lookAreaCssPreview').hidden = !lookAreaSelect.value.startsWith('chat-');
}
lookAreaSelect.addEventListener('change', syncChatAreaPreviewButton);
syncChatAreaPreviewButton();

function cssMiniPreview(a, expanded) {
  var sample = assistantIsSample(a);
  var c = sample ? assistantSampleChar() : (!a.target || a.target === 'global') ? null : findCharByName(a.target);
  var area = isLookArea(a.target);
  if (a.target && a.target !== 'global' && !c && !area) return null;
  var p;
  try {
    p = area ? (a.target.startsWith('room-') ? cssPreviewSharedRoomHtml(a) : cssPreviewChatPagesHtml(a)) : c ? cssPreviewRoomHtml(sample ? Object.assign({}, a, { view: a.target === 'sample-drama' ? 'drama' : 'chat' }) : a, c) : cssPreviewDeskHtml(a);
  } catch (e) { console.warn('[Mphone] 预览没画出来:', e); return null; }
  if (!p) return null;
  var W = 390, H = 560, expandedHeight = 650;
  var shell = '<!doctype html><html><head><meta charset="utf-8"><style>' + WINDOW_LOOK_LAYERS + '</style><base href="' + location.href.replace(/"/g, '') + '">' + cssPreviewSheets() +
    '<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}' +
    '.phone{transform:none!important;width:' + W + 'px!important;height:100vh!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;margin:0!important}' +
    '#appChat,#appChatRoom{position:absolute!important;inset:0!important;transform:none!important;opacity:1!important;border-radius:0!important;transition:none!important}' +
    '*{animation:none!important;transition:none!important}</style>' +
    '<style>' + (p.global || '').replace(/<\/style/gi, '<\\/style') + '</style><style id="previewDraftCss">' + (p.css).replace(/<\/style/gi, '<\\/style') + '</style></head><body>' +
    '<div class="' + (p.phoneClass ? p.phoneClass.replace(/"/g, '') : 'phone fullscreen') + '"' + (p.phoneStyle ? ' style="' + p.phoneStyle.replace(/"/g, '&quot;') + '"' : '') + '>';
  var tail = '</div></body></html>';
  var live = p.room ? cssPreviewLiveScript() : p.chatPanel ? cssPreviewChatTabsScript(p.chatPanel, p.chatTabs, p.beforeCss) : '';
  var doc = shell + (p.room ? p.room.outerHTML : p.html) + live + tail;
  if (expanded) return expandedCssPreview(doc, expandedHeight, p);
  var box = cssPreviewFrame(doc, H);
  var open = actionLookPreviewButton(function() {
    return expandedCssPreview(doc, expandedHeight, p);
  }, !!p.room);
  open.className = 'cr-css-preview-open';
  var label = document.createElement('span');
  label.textContent = open.textContent;
  open.replaceChildren(label);
  box.appendChild(open);
  return box;
}

// 放大后的预览自己响应点击：点麦克风露出录音条（里面有「文」），点加号展开菜单。预览页不连真的录音。
function expandedCssPreview(doc, height, preview) {
  var frame = cssPreviewFrame(doc, height, true);
  if (!preview.chatPanel) return frame;
  var wrapper = document.createElement('div');
  var tools = document.createElement('div');
  tools.className = 'cr-look-preview-tools';
  var label = document.createElement('span');
  label.textContent = preview.chatTabs ? '可点底栏切换四页' : '当前单页';
  var compare = document.createElement('button');
  compare.type = 'button';
  compare.textContent = '对照原样';
  compare.setAttribute('aria-pressed', 'false');
  compare.disabled = true;
  frame.querySelector('iframe').addEventListener('load', function() { compare.disabled = false; });
  compare.addEventListener('click', function() {
    var showBefore = compare.getAttribute('aria-pressed') === 'false';
    compare.setAttribute('aria-pressed', String(showBefore));
    compare.textContent = showBefore ? '查看美化效果' : '对照原样';
    label.textContent = (showBefore ? '原样' : '美化后') + (preview.chatTabs ? ' · 可切四页' : ' · 当前单页');
    frame.querySelector('iframe').contentWindow.postMessage({ showChatLookBefore: showBefore }, '*');
  });
  tools.append(label, compare);
  wrapper.append(tools, frame);
  return wrapper;
}

function cssPreviewChatTabsScript(panel, canSwitch, beforeCss) {
  var config = JSON.stringify({ panel: panel, canSwitch: canSwitch, beforeCss: beforeCss, icons: chatNavIconSVGs }).replace(/</g, '\\u003c');
  return '<script>(' + function(options) {
    function selectTab(key) {
      document.querySelectorAll('.chat-tab-item').forEach(function(el) { el.classList.toggle('active', el.dataset.tab === key); });
      document.querySelectorAll('.chat-panel').forEach(function(el) { el.classList.toggle('active', el.dataset.panel === key); });
      document.getElementById('chatNavIcon').querySelector('svg').innerHTML = options.icons[key] || '';
      document.querySelectorAll('#feedMoreBtn,#feedInboxBtn').forEach(function(el) { el.classList.toggle('visible', key === 'feed'); });
      document.getElementById('msgRightWrap').classList.toggle('visible', key === 'messages');
      document.getElementById('contactsRightWrap').classList.toggle('visible', key === 'contacts');
    }
    selectTab(options.panel);
    if (options.canSwitch) document.addEventListener('click', function(event) {
      var tab = event.target.closest('.chat-tab-item');
      if (tab) selectTab(tab.dataset.tab);
    });
    var style = document.getElementById('previewDraftCss');
    var afterCss = style.textContent;
    window.addEventListener('message', function(event) {
      if (event.source !== parent || typeof event.data?.showChatLookBefore !== 'boolean') return;
      style.textContent = event.data.showChatLookBefore ? options.beforeCss : afterCss;
    });
  } + ')(' + config + ');</script>';
}
function cssPreviewLiveScript() {
  return '<script>(function(){document.addEventListener("click",function(e){' +
    'var mic=e.target.closest("#crMicBtn"),plus=e.target.closest("#crPlusBtn");if(!mic&&!plus)return;e.preventDefault();' +
    'var voice=document.getElementById("voicePop"),panel=document.getElementById("crPlusPanel"),bar=document.getElementById("crBottomBar"),plusBtn=document.getElementById("crPlusBtn");' +
    'if(mic&&voice){var on=!voice.classList.contains("open");voice.classList.toggle("open",on);if(on&&panel){panel.classList.remove("open");if(bar)bar.classList.remove("panel-open");if(plusBtn)plusBtn.classList.remove("active");}}' +
    'if(plus&&panel){var show=!panel.classList.contains("open");panel.classList.toggle("open",show);if(bar)bar.classList.toggle("panel-open",show);if(plusBtn)plusBtn.classList.toggle("active",show);if(show&&voice)voice.classList.remove("open");}' +
    '});})();<\/script>';
}
var cssPreviewPending = new WeakMap(), cssPreviewWindows = new WeakMap();
var cssPreviewVisibility = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function(entries, observer) {
  entries.forEach(function(entry) {
    if (entry.isIntersecting) { observer.unobserve(entry.target); startCssPreview(entry.target); }
    else if (!entry.target.isConnected) observer.unobserve(entry.target);
  });
}, { rootMargin: '200px' }) : null;
var cssPreviewSize = typeof ResizeObserver === 'function' ? new ResizeObserver(function(entries, observer) {
  entries.forEach(function(entry) {
    if (entry.target.isConnected) fitCssPreview(entry.target);
    else observer.unobserve(entry.target);
  });
}) : null;
function revealCssPreview(box) {
  box.classList.add('loaded');
  box.removeAttribute('aria-busy');
  fitCssPreview(box);
}
window.addEventListener('message', function(event) {
  if (event.data !== 'muse-css-preview-ready') return;
  var box = cssPreviewWindows.get(event.source);
  if (box) revealCssPreview(box);
});
function startCssPreview(box) {
  var doc = cssPreviewPending.get(box);
  if (!box.isConnected || !doc) return;
  cssPreviewPending.delete(box);
  var frame = box.querySelector('iframe');
  cssPreviewWindows.set(frame.contentWindow, box);
  frame.addEventListener('load', function() { revealCssPreview(box); }, { once: true });
  var ready = '<script>document.addEventListener("DOMContentLoaded",function(){parent.postMessage("muse-css-preview-ready","*")},{once:true});</script>';
  var end = doc.lastIndexOf('</body>');
  frame.srcdoc = end < 0 ? doc + ready : doc.slice(0, end) + ready + doc.slice(end);
  fitCssPreview(box);
}
function cssPreviewFrame(doc, height, eager) {
  var box = document.createElement('div');
  box.className = 'cr-css-preview';
  box.style.setProperty('--look-preview-height', height + 'px');
  box.style.aspectRatio = '390 / ' + height;
  box.setAttribute('aria-busy', 'true');
  var frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('tabindex', '-1');
  frame.title = '美化效果';
  var waiting = document.createElement('span');
  waiting.className = 'cr-css-preview-wait';
  waiting.textContent = '正在加载美化预览…';
  box.append(frame, waiting);
  cssPreviewPending.set(box, doc);
  if (cssPreviewSize) cssPreviewSize.observe(box);
  if (eager || !cssPreviewVisibility) requestAnimationFrame(function() { startCssPreview(box); });
  else cssPreviewVisibility.observe(box);
  return box;
}

function fitCssPreview(box) {
  if (!box || !box.clientWidth) return;
  box.querySelector('iframe').style.transform = 'scale(' + (parseFloat(getComputedStyle(box).width) / 390) + ')';
  box.classList.add('ready');
}

var actionLookPreview = document.getElementById('actionLookPreview');
var actionLookPreviewBody = document.getElementById('actionLookPreviewBody');
var actionLookPreviewClose = document.getElementById('actionLookPreviewClose');
var actionLookPreviewTools = document.getElementById('actionLookPreviewTools');
var actionLookPreviewMenu = document.getElementById('actionLookPreviewMenu');
var actionLookPreviewOrigin = null;
var activeLookPreview = null;

function actionLookPreviewButton(makePreview, hasMenu, title) {
  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'cr-action-code-btn';
  button.textContent = '放大预览';
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', function(e) {
    e.stopPropagation();
    var preview = makePreview();
    if (!preview) return;
    openActionLookPreview(preview, button, makePreview, hasMenu, title);
  });
  return button;
}

function openActionLookPreview(preview, origin, makePreview, hasMenu, title) {
  actionLookPreviewOrigin = origin;
  activeLookPreview = makePreview;
  actionLookPreviewTools.hidden = !hasMenu;
  document.getElementById('actionLookPreviewTitle').textContent = title || '美化预览';
  actionLookPreview.classList.add('open');
  paintActionLookPreview(preview, false);
  actionLookPreviewClose.focus({ preventScroll: true });
}
function paintActionLookPreview(preview, menuOpen) {
  actionLookPreviewBody.replaceChildren(preview);
  fitCssPreview(preview.classList.contains('cr-css-preview') ? preview : null);
  actionLookPreviewBody.scrollTop = 0;
  actionLookPreviewMenu.setAttribute('aria-pressed', String(menuOpen));
  actionLookPreviewMenu.textContent = menuOpen ? '收起＋菜单' : '展开＋菜单';
}
actionLookPreviewMenu.addEventListener('click', function() {
  if (!activeLookPreview || actionLookPreviewTools.hidden) return;
  var open = actionLookPreviewMenu.getAttribute('aria-pressed') !== 'true';
  paintActionLookPreview(activeLookPreview(open), open);
});
function closeActionLookPreview() {
  actionLookPreview.classList.remove('open');
  actionLookPreviewBody.replaceChildren();
  if (actionLookPreviewOrigin && actionLookPreviewOrigin.isConnected) actionLookPreviewOrigin.focus({ preventScroll: true });
  actionLookPreviewOrigin = null;
  activeLookPreview = null;
}
actionLookPreviewClose.addEventListener('click', closeActionLookPreview);
closeOnBackdrop(actionLookPreview, closeActionLookPreview);
actionLookPreview.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') closeActionLookPreview();
});
window.addEventListener('resize', function() { fitCssPreview(actionLookPreviewBody.querySelector('.cr-css-preview')); });
