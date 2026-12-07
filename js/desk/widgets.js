// 眠花糖机 — 桌面网格、小组件、编辑桌面（拖动）

// =============================================
// 桌面网格：时钟卡片下面是 4 列方格，程序占 1×1，小组件占 2×2
// 长按桌面进入编辑：拖动程序和小组件换位置（放到同样大小的东西上会互换），添加 / 修改 / 移除小组件
// 程序坞固定，不参与编辑
// · 纪念日小组件：显示设为「外显」的纪念日和日程；头像默认跟外显那条，外观在纪念日页右上角单独设
// · 照片小组件：显示一张自选图片（没选时用相册里最新的一张）
// =============================================
var WIDGET_TYPES = {
  anniv: { name: '纪念日', icon: '💝', desc: '显示设为外显的纪念日和日程，点开看全部' },
  photo: { name: '照片', icon: '🖼️', desc: '放一张喜欢的图片' },
  vinyl: { name: '黑胶唱片', icon: '💿', desc: '一张圆圆的黑胶唱片，中间贴封面图，右上角一根唱臂；写上歌名' },
  capsule: { name: '胶囊', icon: '💊', desc: '上下两颗横着的小胶囊，各一张小圆图加一句话，上面还能写一行标题' }
};
function widgetSize(w) { var t = WIDGET_TYPES[w.type] || {}; return { w: t.w || 2, h: t.h || 2 }; }
var DESK_COLS = 4;
var DESK_MIN_ROWS = 5;
// 初次打开的桌面，也是外观导出识别自定义布局的基准。
var DESK_DEFAULT_WIDGETS = [
  { id: 'anniv0', type: 'anniv', style: 'avatars', charId: '', image: '', emoji: '💝' },
  { id: 'vinyl0', type: 'vinyl', image: '', text1: '' },
  { id: 'caps0', type: 'capsule', title: '', text1: '要开心哦 ^^', text2: '嗯！你也是 ><', image: '', image2: '', picSide: '' }
];
var DESK_DEFAULT_LAYOUT = {
  'w:anniv0': { x: 0, y: 0 }, 'app:dockMeet': { x: 2, y: 0 }, 'app:dockGreenhouse': { x: 3, y: 0 },
  'app:dockMemory': { x: 2, y: 1 }, 'app:dockStarJar': { x: 3, y: 1 },
  'app:dockLighthouse': { x: 0, y: 2 }, 'app:dockNotes': { x: 1, y: 2 }, 'w:vinyl0': { x: 2, y: 2 },
  'w:caps0': { x: 0, y: 3 }, 'app:dockPet': { x: 2, y: 4 }, 'app:dockLetters': { x: 3, y: 4 }
};
var deskWidgets = mphoneStore.load('mphone_widgets', null);
var deskLayout = mphoneStore.load('mphone_desk_layout', {});
if (!Array.isArray(deskWidgets)) {
  deskWidgets = JSON.parse(JSON.stringify(DESK_DEFAULT_WIDGETS));
  deskLayout = JSON.parse(JSON.stringify(DESK_DEFAULT_LAYOUT));
  mphoneStore.save('mphone_widgets', deskWidgets);
  mphoneStore.save('mphone_desk_layout', deskLayout);
}
function saveWidgets() { mphoneStore.save('mphone_widgets', deskWidgets); }
function saveDeskLayout() { mphoneStore.save('mphone_desk_layout', deskLayout); }

// 时钟下面那句话（以前写死的「代码连接中」）：点一下就能改，回车或点别处存下，清空就回到默认（用户要的）。
// 存 mphone_desk_sign，顺便抄到 localStorage 的 mphoneDeskSign，index.html 一打开就先写上
(function() {
  var el = document.getElementById('deskSign'), DEF = '代码连接中';
  if (!el) return;
  var cur = mphoneStore.load('mphone_desk_sign', '') || '';
  el.textContent = cur || DEF;
  el.addEventListener('click', function(e) {
    e.stopPropagation();
    if (el.isContentEditable) return;
    el.contentEditable = 'true';
    el.focus();
    var r = document.createRange(); r.selectNodeContents(el);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
  });
  el.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  el.addEventListener('blur', function() {
    el.contentEditable = 'false';
    var t = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 30);
    cur = t === DEF ? '' : t;
    el.textContent = cur || DEF;
    mphoneStore.save('mphone_desk_sign', cur);
    try { if (cur) mphoneLocal.setItem('mphoneDeskSign', cur); else mphoneLocal.removeItem('mphoneDeskSign'); } catch (_) {}
  });
})();
var deskEl = document.querySelector('.desktop');
var deskGrid = document.getElementById('deskGrid');
var deskGridExtra = document.getElementById('deskGridExtra');
var deskPageNav = document.getElementById('deskPageNav');
var deskPage = 0;

var deskPagesTrack = document.getElementById('deskPagesTrack');

function showDeskPage(page) {
  if (deskDrag?.ready) return;
  var changed = page !== deskPage;
  deskPage = page;
  deskPagesTrack.style.setProperty('--desk-page-offset', page ? '-100%' : '0%');
  deskPagesTrack.style.removeProperty('--desk-swipe-offset');
  if (!changed) return;
  deskGrid.parentElement.inert = page !== 0;
  deskGridExtra.parentElement.inert = page !== 1;
  deskPageNav.querySelectorAll('button').forEach(function(button) {
    if (Number(button.dataset.deskPage) === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  renderWidgets();
}
deskPageNav.querySelectorAll('button').forEach(function(button) {
  button.addEventListener('click', function() { showDeskPage(Number(button.dataset.deskPage)); });
});
var deskSwipe = null;
deskEl.addEventListener('touchstart', function(e) {
  deskSwipe = e.touches.length === 1 && !e.target.closest('input, textarea, [contenteditable="true"], .desk-edit-bar, .widget-remove')
    ? { start: e.touches[0], axis: '', dx: 0, width: deskPagesTrack.getBoundingClientRect().width } : null;
}, { passive: true });
deskEl.addEventListener('touchmove', function(e) {
  if (!deskSwipe) return;
  if (deskDrag?.ready) { finishDeskSwipe(true); return; }
  if (e.touches.length !== 1) { finishDeskSwipe(true); return; }
  var point = e.touches[0], dx = point.clientX - deskSwipe.start.clientX, dy = point.clientY - deskSwipe.start.clientY;
  if (!deskSwipe.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 8) deskSwipe.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  if (deskSwipe.axis !== 'x' || !deskSwipe.width) return;
  if (deskDrag) endDeskDrag();
  clearTimeout(deskHold);
  deskHold = null;
  deskSwipe.dx = dx;
  var offset = dx / deskSwipe.width * 100;
  deskPagesTrack.classList.add('desk-swiping');
  deskPagesTrack.style.setProperty('--desk-swipe-offset', (deskPage ? Math.max(0, Math.min(100, offset)) : Math.min(0, Math.max(-100, offset))) + '%');
}, { passive: true });
function finishDeskSwipe(cancel) {
  var swipe = deskSwipe;
  deskSwipe = null;
  if (!swipe || swipe.axis !== 'x') return;
  deskSuppressClick = true;
  setTimeout(function() { deskSuppressClick = false; }, 350);
  deskPagesTrack.classList.remove('desk-swiping');
  var page = deskPage;
  if (!cancel && Math.abs(swipe.dx) >= Math.min(85, swipe.width * 0.25)) page = swipe.dx < 0 ? 1 : 0;
  showDeskPage(page);
}
deskEl.addEventListener('touchcancel', function() { finishDeskSwipe(true); }, { passive: true });
deskEl.addEventListener('touchend', function(e) { if (!e.touches.length) finishDeskSwipe(false); }, { passive: true });
document.getElementById('dockBlindbox').addEventListener('keydown', function(e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  this.click();
});
var deskInfoCard = deskEl.querySelector('.info-card');
var deskEditing = false;

// 小组件里「两人头像」的那个角色：自己选的；没选就用第一个聊过天的
function widgetChar(w) {
  var c = charList.filter(function(x) { return x.id === w.charId; })[0];
  if (c) return c;
  return charList.filter(function(x) { return !x.isGroup && (chatHistories[x.id] || []).length; })[0] || charList[0] || null;
}
function widgetLatestPhoto() {
  var items = (typeof galleryItems === 'function') ? galleryItems().filter(function(it) { return it.src; }) : [];
  return items.length ? items[0].src : '';
}
function makeAv(img) {
  var av = document.createElement('div');
  av.className = 'chat-char-card-avatar widget-av';
  paintAvatar(av, img || '', '');
  return av;
}

// 生成小组件的面板（编辑面板里的预览也用它）
// 纪念日：上面是两人头像（右边默认跟外显那条），下面一行标题、一行大数字
function buildWidget(w) {
  var face = document.createElement('div');
  face.className = 'widget-face type-' + w.type + (w.type === 'anniv' ? ' style-' + (w.style || 'avatars') : '');
  if (w.type === 'vinyl') {
    // 唱片（照用户给的参考图）：圆的，外面一圈白色唱盘，黑胶一圈圈细纹，中间贴封面（没选写 NO COVER），右上角一根白色唱臂；不转
    face.innerHTML = '<div class="vinyl-plate"><div class="vinyl-record"><div class="vinyl-label"><span>NO COVER</span></div></div></div>' +
      '<svg class="vinyl-arm" viewBox="0 0 100 100" aria-hidden="true"><path d="M86 13 L87 50 Q87 57 82 61" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="74" y="58" width="11" height="15" rx="3" fill="#fff" transform="rotate(28 79.5 65.5)"/><circle cx="78.4" cy="63.3" r="1.1" fill="#c9c2cc"/><circle cx="77" cy="66.6" r="1.1" fill="#c9c2cc"/>' +
      '<circle cx="86" cy="13" r="8.5" fill="#fff"/><circle cx="86" cy="13" r="4.5" fill="#efebf0"/></svg>';
    face.dataset.widgetEdit = 'wgImageBtn';
    if (w.image) {
      var vl = face.querySelector('.vinyl-label');
      vl.style.backgroundImage = 'url("' + w.image + '")';
      vl.classList.add('has-img');
    }
    return face;
  }
  if (w.type === 'capsule') {
    // 两颗胶囊上下放（像用户给的「液态胶囊」参考图）：上面一颗图在左、下面一颗图在右（可以对调），最上面一行可选的标题
    face.innerHTML = '<div class="caps-title"></div><div class="caps-pill"><span class="capsule-pic"></span><span class="caps-text"></span></div><div class="caps-pill rev"><span class="capsule-pic"></span><span class="caps-text"></span></div>';
    if (w.picSide === 'right') face.classList.add('swap');
    var tt = face.querySelector('.caps-title');
    if (w.title) { tt.textContent = w.title; tt.dataset.widgetEdit = 'wgCapTitle'; }
    [[w.image, w.text1 || '要开心哦 ^^'], [w.image2, w.text2 || '嗯！你也是 ><']].forEach(function(p, i) {
      var pill = face.querySelectorAll('.caps-pill')[i];
      var pic = pill.querySelector('.capsule-pic'), text = pill.querySelector('.caps-text');
      pic.dataset.widgetEdit = i ? 'wgCapImg2' : 'wgCapImg1';
      text.dataset.widgetEdit = i ? 'wgText2' : 'wgText1';
      if (p[0]) pic.style.backgroundImage = 'url("' + p[0] + '")'; else pic.textContent = '♡';
      text.textContent = p[1];
    });
    return face;
  }
  if (w.type === 'photo') {
    face.dataset.widgetEdit = 'wgImageBtn';
    var src = w.image || widgetLatestPhoto();
    if (src) face.style.backgroundImage = 'url(' + src + ')';
    else face.innerHTML = '<div class="widget-empty">🖼️<br>还没有图片</div>';
    return face;
  }
  var me = (typeof getMineAccount === 'function') ? getMineAccount() : {};
  var shown = (typeof annivFaceChar === 'function') ? annivFaceChar() : null;
  var look0 = (typeof annivLook !== 'undefined' && annivLook) || {};
  var pair = document.createElement('div');
  pair.className = 'widget-pair';
  pair.appendChild(makeAv(look0.avatarLeft || (me && me.avatar) || ''));
  pair.appendChild(makeAv(look0.avatarRight || look0.avatar || (shown && shown.charAvatar) || ''));
  var heart = document.createElement('span');
  heart.className = 'widget-heart';
  heart.textContent = '♥';
  pair.appendChild(heart);
  face.appendChild(pair);
  var e = annivWidgetItems()[0];
  var title = document.createElement('div');
  title.className = 'widget-title';
  title.textContent = e ? e.title : '还没有纪念日';
  var num = document.createElement('div');
  num.className = 'widget-num';
  if (e) {
    num.innerHTML = '<small></small><b></b><small></small>';
    num.children[0].textContent = e.note || '';
    num.children[1].textContent = e.big;
    num.children[2].textContent = e.unit || '';
  } else {
    num.innerHTML = '<small>点开添加</small>';
  }
  face.appendChild(title);
  face.appendChild(num);
  annivApplyLook(face, w);
  return face;
}
function annivRgba(hex, alpha) {
  var n = parseInt(String(hex || '#ffffff').replace('#', ''), 16);
  if (!isFinite(n)) n = 0xffffff;
  var a = alpha == null || alpha === '' ? 1 : Math.max(0, Math.min(100, Number(alpha))) / 100;
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function annivApplyLook(face, w) {
  var look = (typeof annivLook !== 'undefined' && annivLook) || {};
  var bgImage = look.bgImage || (w.style === 'image' ? (w.image || '') : '');
  var textColor = look.textColor || '';
  var alphaOn = look.bgAlpha != null && look.bgAlpha !== '';
  var alpha = alphaOn ? look.bgAlpha : 100;
  var heart = face.querySelector('.widget-heart');
  if (heart) {
    heart.textContent = look.mark || '♥';
    if (look.markOff || look.heartOff) heart.style.display = 'none';
    if (look.markY != null && look.markY !== '') heart.style.bottom = look.markY + 'px';
  }
  var avs = face.querySelectorAll('.widget-av');
  if (avs[1] && look.gap != null && look.gap !== '') avs[1].style.marginLeft = look.gap + 'px';
  if (bgImage) {
    var veil = document.createElement('div');
    veil.className = 'widget-bg';
    veil.style.backgroundImage = 'url("' + String(bgImage).replace(/"/g, '') + '")';
    veil.style.opacity = String(alpha / 100);
    face.insertBefore(veil, face.firstChild);
    face.classList.add('look-photo');
    if (look.bgColor) face.style.backgroundColor = annivRgba(look.bgColor, alpha);
    if (!textColor) textColor = '#fff';
  } else if (look.bgColor || alphaOn) {
    face.style.backgroundColor = annivRgba(look.bgColor || '#ffffff', alpha);
  }
  if (textColor) {
    face.style.color = textColor;
    var title = face.querySelector('.widget-title');
    var num = face.querySelector('.widget-num');
    if (title) title.style.color = textColor;
    if (num) num.style.color = textColor;
  }
}

// ---------- 网格排布 ----------
// 格子大小：按宽度算；但屏幕矮的时候（iPhone 加到主屏、小屏手机）按高度缩一点，让所有图标和下面的程序坞都放得下
// （以前默认桌面 6～7 行，矮屏上把程序坞挤出了屏幕，用户的朋友 iPhone 上遇到过）
function deskItemList() {
  var apps = Array.prototype.map.call(deskGrid.querySelectorAll(':scope > .dock-item'), function(el) {
    return { id: 'app:' + el.id, el: el, w: 1, h: 1 };
  });
  var wids = deskWidgets.filter(function(w) { return WIDGET_TYPES[w.type]; }).map(function(w) { var z = widgetSize(w); return { id: 'w:' + w.id, widget: w, w: z.w, h: z.h }; });
  return wids.concat(apps);   // 第一次排布时小组件先占左上角
}
function rectsHit(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
function deskFits(item, pos, items, skip) {
  if (pos.x < 0 || pos.y < 0 || pos.x + item.w > DESK_COLS) return false;
  var me = { x: pos.x, y: pos.y, w: item.w, h: item.h };
  return items.every(function(o) {
    if (o === item || (skip && skip.indexOf(o) >= 0) || !deskLayout[o.id]) return true;
    return !rectsHit(me, { x: deskLayout[o.id].x, y: deskLayout[o.id].y, w: o.w, h: o.h });
  });
}
function deskFirstFree(item, items) {
  for (var y = 0; y < 60; y++) for (var x = 0; x + item.w <= DESK_COLS; x++) {
    if (deskFits(item, { x: x, y: y }, items)) return { x: x, y: y };
  }
  return { x: 0, y: 60 };
}

function renderWidgets() {
  deskGrid.querySelectorAll(':scope > .desk-widget').forEach(function(el) { el.remove(); });
  var items = deskItemList();
  // 去掉已经不存在的；没有位置的找第一个空位
  var ids = {};
  items.forEach(function(it) { ids[it.id] = true; });
  Object.keys(deskLayout).forEach(function(k) { if (!ids[k]) delete deskLayout[k]; });
  items.forEach(function(it) {
    if (deskLayout[it.id]) return;
    deskLayout[it.id] = deskFirstFree(it, items);
  });
  saveDeskLayout();
  var maxRow = 0;
  items.forEach(function(it) {
    var el = it.el;
    if (it.widget) {
      el = document.createElement('div');
      el.className = 'desk-widget';
      el.dataset.widgetType = it.widget.type;
      el.appendChild(buildWidget(it.widget));
      var lb = document.createElement('span');
      lb.className = 'dock-label';
      // 胶囊下面不写名字（留一行空的，和图标的名字对齐）；唱片下面写歌名
      lb.textContent = it.widget.type === 'capsule' ? ' ' : (it.widget.type === 'vinyl' && it.widget.text1) || WIDGET_TYPES[it.widget.type].name;
      if (it.widget.type === 'vinyl') lb.dataset.widgetEdit = 'wgText1';
      el.appendChild(lb);
      if (deskEditing) {
        var x = document.createElement('button');
        x.className = 'widget-remove';
        x.textContent = '−';
        x.addEventListener('click', function(ev) { ev.stopPropagation(); removeWidget(it.widget); });
        el.appendChild(x);
      }
      (function(w) {
        el.addEventListener('click', function(event) {
          if (deskEditing) {
            openWidgetEdit(w);
            activateWidgetField(event.target);
            return;
          }
          if (w.type === 'anniv') openAnnivScreen();
          else if (w.type === 'photo') { var src = w.image || widgetLatestPhoto(); if (src) openImgViewer(src, { source: '桌面小组件' }); }
          else if (w.type === 'vinyl' && w.image) openVinylCover(w);
          else if (w.type === 'capsule') { openWidgetEdit(w); activateWidgetField(event.target); }
        });
      })(it.widget);
      deskGrid.appendChild(el);
    }
    var p = deskLayout[it.id];
    el.dataset.deskId = it.id;
    el.style.gridColumn = (p.x + 1) + ' / span ' + it.w;
    el.style.gridRow = (p.y + 1) + ' / span ' + it.h;
    maxRow = Math.max(maxRow, p.y + it.h);
  });
  applyDeskGridSize(deskGrid, Math.max(DESK_MIN_ROWS, maxRow), deskEditing);
  [deskGrid, deskGridExtra].forEach(function(grid) {
    var guides = grid.querySelector(':scope > .desk-grid-guides');
    if (!deskEditing) { if (guides) guides.remove(); return; }
    if (!guides) {
      guides = document.createElement('div');
      guides.className = 'desk-grid-guides';
      guides.setAttribute('aria-hidden', 'true');
      grid.prepend(guides);
    }
    var rows = Number(deskEl.style.getPropertyValue('--desk-rows'));
    var occupied = new Set();
    var plates = document.createDocumentFragment();
    function plate(x, y, w, h) {
      var el = document.createElement('span');
      el.style.gridColumn = (x + 1) + ' / span ' + w;
      el.style.gridRow = (y + 1) + ' / span ' + h;
      plates.appendChild(el);
      return el;
    }
    if (grid === deskGrid) items.filter(function(it) { return it.widget; }).forEach(function(it) {
      var pos = deskLayout[it.id];
      plate(pos.x, pos.y, it.w, it.h).className = 'desk-widget-guide';
      for (var y = pos.y; y < pos.y + it.h; y++) {
        for (var x = pos.x; x < pos.x + it.w; x++) occupied.add(y * DESK_COLS + x);
      }
    });
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < DESK_COLS; x++) {
        if (!occupied.has(y * DESK_COLS + x)) plate(x, y, 1, 1);
      }
    }
    guides.replaceChildren(plates);
  });
  deskGrid.classList.add('desk-ready');
  if (!deskEditing) saveDeskSnap();
}
// 记一份排好的桌面（位置 + 小组件的样子），下次打开 index.html 里那段小脚本先照着摆出来，不用等脚本加载完（用户要网慢时也一下看到整个桌面）。
// 存 localStorage（那段小脚本在脚本加载前就要读）；小组件里太大的图片（data: 开头的长串）不存，免得撑爆
var deskSnapLast = '';
function saveDeskSnap() {
  try {
    var pos = {};
    deskGrid.querySelectorAll(':scope > .dock-item').forEach(function(el) { if (el.id) pos[el.id] = [el.style.gridColumn, el.style.gridRow]; });
    var w = Array.prototype.map.call(deskGrid.querySelectorAll(':scope > .desk-widget'), function(el) {
      return el.outerHTML.replace(/data:image\/[^"')\s&]{60000,}/g, '');
    });
    var preview = { pos: pos, w: w, rows: Number(deskEl.style.getPropertyValue('--desk-rows')), noLabels: document.querySelector('.phone').classList.contains('hide-dock-labels') };
    var snap = JSON.stringify(preview);
    if (snap.length > 1500000) {
      // 预览超出预算时保留组件位置与文字，图片等正式桌面载入。
      preview.w = w.map(function(html) { return html.replace(/data:image\/[^"')\s&]+/g, ''); });
      snap = JSON.stringify(preview);
    }
    if (snap.length > 1500000) snap = JSON.stringify({ pos: pos });
    if (snap === deskSnapLast) return;
    mphoneLocal.setItem('mphoneDeskSnap', snap);
    deskSnapLast = snap;
  } catch (e) {}
}
function removeWidget(w) {
  openConfirm('移除这个小组件？', function() {
    deskWidgets = deskWidgets.filter(function(x) { return x !== w; });
    saveWidgets();
    renderWidgets();
  });
}

// ---------- 编辑桌面：长按桌面进入，点「完成」或空白处退出 ----------
function setDeskEditing(on) {
  deskEditing = on;
  if (!on) endDeskDrag();
  deskEl.classList.toggle('editing', on);
  renderWidgets();
}
var deskHold = null, deskHoldX = 0, deskHoldY = 0, deskSuppressClick = false;
deskEl.addEventListener('pointerdown', function(e) {
  if (deskEditing || e.target.closest('.desk-edit-bar')) return;
  deskHoldX = e.clientX; deskHoldY = e.clientY;
  var item = e.target.closest('.desk-grid > .desk-widget, .desk-grid > .dock-item');
  var id = item && item.dataset.deskId;
  clearTimeout(deskHold);
  deskHold = setTimeout(function() {
    deskHold = null;
    deskSuppressClick = true;
    setDeskEditing(true);
    if (id) {
      var replacement = Array.from(deskGrid.children).find(function(el) { return el.dataset.deskId === id; });
      if (replacement) {
        prepareDeskDrag(replacement, e);
        armDeskDrag(deskDrag);
      }
    }
    if (navigator.vibrate) navigator.vibrate(15);
  }, 550);
});
deskEl.addEventListener('pointermove', function(e) {
  if (deskHold && (Math.abs(e.clientX - deskHoldX) > 10 || Math.abs(e.clientY - deskHoldY) > 10)) { clearTimeout(deskHold); deskHold = null; }
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(function(ev) {
  deskEl.addEventListener(ev, function() {
    clearTimeout(deskHold); deskHold = null;
    if (deskSuppressClick) setTimeout(function() { deskSuppressClick = false; }, 350);
  });
});
// 长按松手后的那次点击、编辑时点程序，都不打开程序；编辑时点空白处退出
deskEl.addEventListener('click', function(e) {
  if (deskSuppressClick) { e.stopPropagation(); e.preventDefault(); deskSuppressClick = false; return; }
  if (!deskEditing) return;
  if (e.target.closest('.desk-grid .dock-item, .info-card')) { e.stopPropagation(); e.preventDefault(); return; }
  if (!e.target.closest('.desk-widget, .desk-edit-bar')) setDeskEditing(false);
}, true);
deskEl.addEventListener('contextmenu', function(e) { e.preventDefault(); });
document.getElementById('deskEditDone').addEventListener('click', function() { setDeskEditing(false); });
if (typeof ResizeObserver === 'function') {
  var deskSizeObserver = new ResizeObserver(renderWidgets);
  deskSizeObserver.observe(deskEl);
  deskSizeObserver.observe(deskInfoCard);
} else window.addEventListener('resize', renderWidgets);

// ---------- 编辑时拖动：手指跟着一个影子走，松手时落到对应格子 ----------
var deskDrag = null;
function prepareDeskDrag(el, e) {
  var rect = el.getBoundingClientRect();
  var d = { el: el, id: el.dataset.deskId, pointer: e.pointerId, sx: e.clientX, sy: e.clientY,
    offX: e.clientX - rect.left, offY: e.clientY - rect.top, ready: false, moved: false, ghost: null };
  deskDrag = d;
  d.timer = setTimeout(function() { if (deskDrag === d) armDeskDrag(d); }, 380);
}
function armDeskDrag(d) {
  clearTimeout(d.timer);
  d.ready = true;
  d.el.classList.add('desk-hold-ready');
  try { d.el.setPointerCapture(d.pointer); } catch (_) {}
}
deskGrid.addEventListener('pointerdown', function(e) {
  if (!deskEditing || deskDrag || e.target.closest('.widget-remove')) return;
  var el = e.target.closest('.desk-grid > .dock-item, .desk-grid > .desk-widget');
  if (el) prepareDeskDrag(el, e);
});
deskGrid.addEventListener('pointermove', function(e) {
  var d = deskDrag;
  if (!d || e.pointerId !== d.pointer) return;
  if (!d.moved) {
    if (Math.abs(e.clientX - d.sx) < 6 && Math.abs(e.clientY - d.sy) < 6) return;
    if (!d.ready) {
      clearTimeout(d.timer);
      deskDrag = null;
      deskSuppressClick = true;
      setTimeout(function() { deskSuppressClick = false; }, 350);
      return;
    }
    d.moved = true;
    var r = d.el.getBoundingClientRect();
    d.ghost = d.el.cloneNode(true);
    d.ghost.className += ' desk-ghost';
    d.ghost.style.cssText += ';position:fixed;margin:0;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
    var ghostFace = d.ghost.querySelector('.widget-face, .dock-icon');
    var face = d.el.querySelector('.widget-face, .dock-icon').getBoundingClientRect();
    ghostFace.style.width = face.width + 'px';
    ghostFace.style.height = face.height + 'px';
    document.body.appendChild(d.ghost);
    d.el.classList.add('desk-dragging');
  }
  d.ghost.style.left = (e.clientX - d.offX) + 'px';
  d.ghost.style.top = (e.clientY - d.offY) + 'px';
});
function endDeskDrag(e) {
  var d = deskDrag;
  if (!d || (e && d.pointer !== e.pointerId)) return;
  deskDrag = null;
  clearTimeout(d.timer);
  d.el.classList.remove('desk-hold-ready', 'desk-dragging');
  if (d.ghost) d.ghost.remove();
  if (d.ready) {
    deskSuppressClick = true;
    setTimeout(function() { deskSuppressClick = false; }, 350);
  }
  if (!d.moved || !e || e.type === 'pointercancel') return;
  var gr = deskGrid.getBoundingClientRect();
  var rows = Number(deskEl.style.getPropertyValue('--desk-rows'));
  var columnWidth = gr.width / DESK_COLS;
  var rowHeight = gr.height / rows;
  var items = deskItemList();
  var item = items.filter(function(it) { return it.id === d.id; })[0];
  if (!item) return;
  var pos = {
    x: Math.round((e.clientX - d.offX - gr.left) / columnWidth),
    y: Math.round((e.clientY - d.offY - gr.top) / rowHeight)
  };
  pos.x = Math.max(0, Math.min(DESK_COLS - item.w, pos.x));
  pos.y = Math.max(0, Math.min(rows - item.h, pos.y));
  var old = deskLayout[item.id];
  if (deskFits(item, pos, items)) {
    deskLayout[item.id] = pos;
  } else {
    // 落在一个同样大小、位置正好对齐的东西上：互换
    var me = { x: pos.x, y: pos.y, w: item.w, h: item.h };
    var hits = items.filter(function(o) {
      return o !== item && deskLayout[o.id] && rectsHit(me, { x: deskLayout[o.id].x, y: deskLayout[o.id].y, w: o.w, h: o.h });
    });
    var other = hits.length === 1 && hits[0].w === item.w && hits[0].h === item.h &&
                deskLayout[hits[0].id].x === pos.x && deskLayout[hits[0].id].y === pos.y ? hits[0] : null;
    var smaller = hits.length && hits.every(function(o) { return o.w * o.h < item.w * item.h; });
    if (other && deskFits(other, old, items, [item])) {
      deskLayout[other.id] = { x: old.x, y: old.y };
      deskLayout[item.id] = pos;
    } else if (smaller) {
      // 小组件压到程序上：程序让开，挪到最近的空格
      deskLayout[item.id] = pos;
      hits.forEach(function(o) { delete deskLayout[o.id]; });
      hits.forEach(function(o) { deskLayout[o.id] = deskFirstFree(o, items); });
    } else {
      showToast('那里放不下', 'error');
    }
  }
  saveDeskLayout();
  renderWidgets();
}
deskEl.addEventListener('pointerup', endDeskDrag);
deskEl.addEventListener('pointercancel', endDeskDrag);
deskGrid.addEventListener('pointerleave', function(e) {
  if (deskDrag && !deskDrag.ready && deskDrag.pointer === e.pointerId) endDeskDrag();
});

// ---------- 添加小组件 ----------
var widgetAddOverlay = document.getElementById('widgetAddOverlay');
document.getElementById('deskAddWidget').addEventListener('click', function() {
  var list = document.getElementById('widgetTypeList');
  list.innerHTML = '';
  Object.keys(WIDGET_TYPES).forEach(function(type) {
    var t = WIDGET_TYPES[type];
    var item = document.createElement('div');
    item.className = 'mine-acc-item';
    item.innerHTML = '<div class="widget-type-icon"></div><div class="mine-acc-item-info"><div class="mine-acc-item-name"></div><div class="widget-type-desc"></div></div>';
    item.querySelector('.widget-type-icon').textContent = t.icon;
    item.querySelector('.mine-acc-item-name').textContent = t.name;
    item.querySelector('.widget-type-desc').textContent = t.desc;
    item.addEventListener('click', function() {
      var w = { id: 'w' + Date.now().toString(36), type: type, style: 'avatars', charId: '', image: '', emoji: '💝' };
      deskWidgets.push(w);
      saveWidgets();
      if (deskPage !== 0) showDeskPage(0);
      widgetAddOverlay.classList.remove('open');
      renderWidgets();
      openWidgetEdit(w);
    });
    list.appendChild(item);
  });
  widgetAddOverlay.classList.add('open');
});
document.getElementById('widgetAddCancel').addEventListener('click', function() { widgetAddOverlay.classList.remove('open'); });
closeOnBackdrop(widgetAddOverlay);

// ---------- 编辑小组件：样式、和谁、图片、Emoji（改了立刻生效） ----------
var widgetEditOverlay = document.getElementById('widgetEditOverlay');
var widgetEditBody = document.getElementById('wgEditBody');
function fitWidgetOverlay(overlay) {
  if (!overlay.classList.contains('open')) return;
  var parent = overlay.parentElement;
  var bounds = parent.getBoundingClientRect();
  var scale = bounds.height / parent.offsetHeight || 1;
  var viewport = window.visualViewport;
  var visibleTop = viewport ? viewport.offsetTop : 0;
  var visibleBottom = viewport ? visibleTop + viewport.height : window.innerHeight;
  var top = Math.max(bounds.top, visibleTop, document.getElementById('statusBar').getBoundingClientRect().bottom);
  var bottom = Math.min(bounds.bottom, visibleBottom);
  if (bottom <= top) return;
  overlay.style.setProperty('--widget-visible-top', (top - bounds.top) / scale + 'px');
  overlay.style.setProperty('--widget-visible-bottom', (bounds.bottom - bottom) / scale + 'px');
}
function revealWidgetField(field) {
  if (!widgetEditBody.contains(field)) return;
  var body = widgetEditBody.getBoundingClientRect(), input = field.getBoundingClientRect();
  var scale = body.height / widgetEditBody.offsetHeight || 1;
  if (input.bottom > body.bottom - 6) widgetEditBody.scrollTop += (input.bottom - body.bottom + 6) / scale;
  else if (input.top < body.top + 6) widgetEditBody.scrollTop += (input.top - body.top - 6) / scale;
}
function fitWidgetDialogs() {
  fitWidgetOverlay(widgetEditOverlay);
  if (widgetEditOverlay.classList.contains('choosing-image')) fitWidgetOverlay(imgPickerOverlay);
  else if (widgetEditOverlay.classList.contains('open')) revealWidgetField(document.activeElement);
}
window.visualViewport?.addEventListener('resize', fitWidgetDialogs);
window.visualViewport?.addEventListener('scroll', fitWidgetDialogs);
window.addEventListener('resize', fitWidgetDialogs);
var wgEditing = null;
function openVinylCover(w) {
  openImgViewer(w.image, { source: '黑胶唱片', onReplace: function() {
    closeImgViewer();
    openImgPicker(function(src) {
      w.image = src;
      saveWidgets();
      renderWidgets();
      openVinylCover(w);
    });
  } });
}
function activateWidgetField(target) {
  var part = target.closest('[data-widget-edit]');
  if (!part) return;
  var field = document.getElementById(part.dataset.widgetEdit);
  if (field.tagName === 'BUTTON') field.click();
  else {
    field.focus({ preventScroll: true });
    fitWidgetDialogs();
    requestAnimationFrame(fitWidgetDialogs);
  }
}
document.getElementById('wgPreview').addEventListener('click', function(e) { activateWidgetField(e.target); });
function fillWidgetEdit() {
  var w = wgEditing;
  document.getElementById('wgEditTitle').textContent = '编辑' + WIDGET_TYPES[w.type].name + '小组件';
  document.getElementById('wgStyleWrap').style.display = 'none';
  document.getElementById('wgCharWrap').style.display = 'none';
  var vinyl = w.type === 'vinyl', capsule = w.type === 'capsule';
  document.getElementById('wgImageWrap').style.display = (w.type === 'photo' || vinyl) ? '' : 'none';
  document.getElementById('wgEmojiWrap').style.display = 'none';
  document.getElementById('wgImageBtn').textContent = vinyl ? (w.image ? '换封面图' : '选一张封面图') : (w.image ? '换一张图片' : '选择图片');
  document.getElementById('wgEmoji').value = w.emoji || '';
  // 胶囊：标题、上面一颗（图 + 一句话）、下面一颗（图 + 一句话）、图片位置
  document.getElementById('wgCapsWrap').style.display = capsule ? '' : 'none';
  document.getElementById('wgSideWrap').style.display = capsule ? '' : 'none';
  document.querySelectorAll('#wgSideRow .pf-radio-btn').forEach(function(b) { b.classList.toggle('selected', b.dataset.side === (w.picSide === 'right' ? 'right' : 'left')); });
  document.getElementById('wgCapImg1').textContent = w.image ? '换上面的小圆图' : '上面的小圆图';
  document.getElementById('wgCapImg2').textContent = w.image2 ? '换下面的小圆图' : '下面的小圆图';
  document.getElementById('wgTextWrap').style.display = vinyl || capsule ? '' : 'none';
  var t1 = document.getElementById('wgText1'), t2 = document.getElementById('wgText2'), t3 = document.getElementById('wgCapTitle');
  t1.placeholder = vinyl ? '歌名（显示在唱片下面）' : '上面那颗写的话，比如：今天也要开心';
  t2.placeholder = '下面那颗写的话，比如：早点睡觉';
  t2.style.display = vinyl ? 'none' : '';
  if (document.activeElement !== t1) t1.value = w.text1 || '';
  if (document.activeElement !== t2) t2.value = w.text2 || '';
  if (document.activeElement !== t3) t3.value = w.title || '';
  document.querySelectorAll('#wgStyleRow .pf-radio-btn').forEach(function(b) { b.classList.toggle('selected', b.dataset.style === w.style); });
  var row = document.getElementById('wgCharRow');
  row.innerHTML = '';
  var cur = widgetChar(w);
  charList.forEach(function(c) { if (c.isGroup) return;   // 群聊不算
    var chip = document.createElement('span');
    chip.className = 'feed-visible-chip' + (cur && c.id === cur.id ? ' on' : '');
    chip.textContent = c.charAlias || c.charName || '未命名';
    chip.addEventListener('click', function() { w.charId = c.id; widgetChanged(); });
    row.appendChild(chip);
  });
  var pv = document.getElementById('wgPreview');
  pv.innerHTML = '';
  pv.appendChild(buildWidget(w));
  document.getElementById('wgDelete').textContent = '删除';
}
function widgetChanged() { saveWidgets(); renderWidgets(); fillWidgetEdit(); }
function openWidgetEdit(w) {
  wgEditing = w;
  fillWidgetEdit();
  widgetEditOverlay.classList.add('open');
  widgetEditBody.scrollTop = 0;
  fitWidgetDialogs();
}
document.querySelectorAll('#wgStyleRow .pf-radio-btn').forEach(function(b) {
  b.addEventListener('click', function() { wgEditing.style = this.dataset.style; widgetChanged(); });
});
document.getElementById('wgImageBtn').addEventListener('click', function() {
  var w = wgEditing;
  openImgPicker(function(src) { w.image = src; widgetChanged(); }, w.image ? { onReset: function() { w.image = ''; widgetChanged(); } } : null);
});
document.getElementById('wgEmoji').addEventListener('input', function() {
  wgEditing.emoji = this.value.trim();
  saveWidgets(); renderWidgets();
  var pv = document.getElementById('wgPreview');
  pv.innerHTML = '';
  pv.appendChild(buildWidget(wgEditing));
});
[['wgCapImg1', 'image'], ['wgCapImg2', 'image2']].forEach(function(x) {
  document.getElementById(x[0]).addEventListener('click', function() {
    var w = wgEditing;
    widgetEditOverlay.classList.add('choosing-image');
    imgPickerOverlay.classList.add('widget-image-picker');
    openImgPicker(function(src) { w[x[1]] = src; widgetChanged(); }, {
      onReset: w[x[1]] ? function() { w[x[1]] = ''; widgetChanged(); } : null,
      onClose: function() {
        imgPickerOverlay.classList.remove('widget-image-picker');
        widgetEditOverlay.classList.remove('choosing-image');
        fitWidgetDialogs();
      }
    });
    fitWidgetDialogs();
  });
});
document.getElementById('wgCapTitle').addEventListener('input', function() {
  wgEditing.title = this.value.trim();
  saveWidgets(); renderWidgets();
  var pv = document.getElementById('wgPreview');
  pv.innerHTML = '';
  pv.appendChild(buildWidget(wgEditing));
});
document.querySelectorAll('#wgSideRow .pf-radio-btn').forEach(function(b) {
  b.addEventListener('click', function() { wgEditing.picSide = this.dataset.side; widgetChanged(); });
});
['wgText1', 'wgText2'].forEach(function(id, i) {
  document.getElementById(id).addEventListener('input', function() {
    wgEditing[i ? 'text2' : 'text1'] = this.value.trim();
    saveWidgets(); renderWidgets();
    var pv = document.getElementById('wgPreview');
    pv.innerHTML = '';
    pv.appendChild(buildWidget(wgEditing));
  });
});
document.getElementById('wgDone').addEventListener('click', function() { widgetEditOverlay.classList.remove('open'); });
closeOnBackdrop(widgetEditOverlay);
// 删除要点两次
document.getElementById('wgDelete').addEventListener('click', function() {
  if (this.textContent !== '确认删除') { this.textContent = '确认删除'; return; }
  var w = wgEditing;
  deskWidgets = deskWidgets.filter(function(x) { return x !== w; });
  saveWidgets();
  widgetEditOverlay.classList.remove('open');
  renderWidgets();
});

// 桌面时钟卡片左边的头像框：点一下换图片，弹窗里有「恢复默认」（mphone_desk_avatar）
var deskAvatarEl = document.querySelector('.info-card .avatar');
var deskAvatar = mphoneStore.load('mphone_desk_avatar', '') || '';
function paintDeskAvatar() {
  deskAvatarEl.classList.toggle('avatar-img', !!deskAvatar);
  deskAvatarEl.style.backgroundImage = deskAvatar ? 'url(' + deskAvatar + ')' : '';
}
paintDeskAvatar();
deskAvatarEl.addEventListener('click', function() {
  if (deskEditing) return;
  openImgPicker(function(src) { deskAvatar = src; mphoneStore.save('mphone_desk_avatar', deskAvatar); paintDeskAvatar(); },
    deskAvatar ? { onReset: function() { deskAvatar = ''; mphoneStore.save('mphone_desk_avatar', ''); paintDeskAvatar(); } } : null);
});

// 聊天、头像、纪念日变化后，回到桌面时刷新一下小组件
document.querySelectorAll('.back-btn').forEach(function(b) { b.addEventListener('click', function() { setTimeout(renderWidgets, 0); }); });
// 第一次排好之前桌面格子先不显示（不然程序图标会先挤在小组件的位置上）；全部脚本加载完再排一次，万一第一次出错也能补上
try { renderWidgets(); } catch (e) { console.error('[Mphone] 桌面第一次排版失败，加载完再试:', e); }
onMphoneReady(function() {
  try { renderWidgets(); } catch (e) { console.error('[Mphone] 桌面排版失败:', e); }
  deskGrid.classList.add('desk-ready');
});
