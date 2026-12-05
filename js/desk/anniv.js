// 眠花糖机 — 纪念日与日程：和 MianIN 认识的天数锁住，用来算使用时长；其余条目可以改

// =============================================
// 纪念日与日程
// · 锁住：只留「和 MianIN 认识第几天」（从第一条消息算起，改不了、删不掉）
// · 自己添加、和其他角色认识的天数：可以改名字、时间、类型
// · 置顶：在列表里排最前；外显：显示在桌面的纪念日小组件上，头像默认跟这条
// =============================================
var annivs = mphoneStore.load('mphone_annivs', []);              // [{ id, kind: 'anniv' | 'event', title, date, time, yearly, pin, show, charIds, remind, by }]
// 和谁有关：withUser（user，默认有）、charIds（小手机里的角色）、npc（小手机外的人，文字）；
// remind：角色帮忙记的「提醒 / 闹钟 / 日程」；by：哪个角色记的
var annivFlags = mphoneStore.load('mphone_anniv_flags', {});     // 自动条目的置顶 / 外显：{ 'auto_角色id': { pin, show } }
var DAY_MS = 86400000;
function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
function parseYmd(s) { var p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1).getTime(); }
function saveAnnivs() {
  mphoneStore.save('mphone_annivs', annivs);
  mphoneStore.save('mphone_anniv_flags', annivFlags);
  if (typeof renderWidgets === 'function') renderWidgets();
}
var annivLook = mphoneStore.load('mphone_anniv_look', null) || {};
function saveAnnivLook() {
  mphoneStore.save('mphone_anniv_look', annivLook);
  if (typeof renderWidgets === 'function') renderWidgets();
  annivPaintLookPreview();
}
function annivFirstTime(id) {
  var first = 0;
  [typeof chatHistories !== 'undefined' ? chatHistories[id] : null, typeof dramaHistories !== 'undefined' ? dramaHistories[id] : null].forEach(function(h) {
    (h || []).forEach(function(m) { if (m.time && (!first || m.time < first)) first = m.time; });
  });
  return first;
}
function annivYmd(t) {
  var d = new Date(t);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function annivFaceChar() {
  var e = annivWidgetItems()[0];
  if (!e) return null;
  var id = e.charId || (e.charIds && e.charIds[0]) || '';
  return charList.filter(function(c) { return c.id === id; })[0] || null;
}

// 每一条：{ id, kind, title, date, time, big, note, unit, past, today, order, pin, show, a（自己添加的原始数据）, charId }
function annivEntries() {
  var today = dayStart(Date.now()), list = [];
  var mian = charList.filter(function(c) { return c.builtinAssistant; })[0];
  if (mian) {
    var usageStart = annivFirstTime(mian.id);
    if (usageStart) {
      var uid = 'usage_' + mian.id, ufl = annivFlags[uid] || {};
      var uname = (typeof MIANIN_NAME !== 'undefined') ? MIANIN_NAME : 'MianIN';
      list.push({ id: uid, kind: 'anniv', auto: true, locked: true, charId: mian.id, title: '和 ' + uname + ' 认识',
        date: usageStart, note: '第', big: Math.round((today - dayStart(usageStart)) / DAY_MS) + 1, unit: '天', order: 0, pin: !!ufl.pin, show: !!ufl.show });
    }
  }
  charList.forEach(function(c) { if (c.isGroup || c.builtinAssistant) return;
    var id = 'auto_' + c.id, fl = annivFlags[id] || {};
    if (fl.hidden || fl.replaced) return;
    var first = annivFirstTime(c.id);
    if (!first) return;
    list.push({ id: id, kind: 'anniv', auto: true, charId: c.id, title: '和 ' + (c.charAlias || c.charName || '角色') + ' 认识',
      date: first, note: '第', big: Math.round((today - dayStart(first)) / DAY_MS) + 1, unit: '天', order: 0, pin: !!fl.pin, show: !!fl.show });
  });
  annivs.forEach(function(a) {
    var t = parseYmd(a.date), e = { id: a.id, kind: a.kind || 'anniv', a: a, title: a.title, date: t, time: a.time || '', pin: !!a.pin, show: !!a.show,
      charIds: a.charIds || [], remind: a.remind || '', npc: a.npc || '', withUser: a.withUser !== false, unit: '天' };
    if (e.kind === 'anniv' && a.since && !a.yearly) {
      if (t > today) {
        var ls = Math.round((t - today) / DAY_MS);
        Object.assign(e, { note: '还有', big: ls, order: 1 + ls });
      } else {
        Object.assign(e, { note: '第', big: Math.round((today - t) / DAY_MS) + 1, unit: '天', order: 0 });
      }
    } else if (e.kind === 'anniv' && a.yearly) {
      var d = new Date(t), y = new Date(today).getFullYear();
      var next = new Date(y, d.getMonth(), d.getDate()).getTime();
      if (next < today) next = new Date(y + 1, d.getMonth(), d.getDate()).getTime();
      var left = Math.round((next - today) / DAY_MS);
      Object.assign(e, left === 0 ? { today: true, note: '', big: '🎉', unit: '就是今天' } : { note: '还有', big: left }, { order: 1 + left });
    } else if (t > today) {
      var l2 = Math.round((t - today) / DAY_MS);
      Object.assign(e, { note: '还有', big: l2, order: 1 + l2 });
    } else if (t === today) {
      Object.assign(e, e.kind === 'event'
        ? { today: true, note: '今天', big: e.time || '', unit: '' }
        : { note: '第', big: 1, unit: '天' }, { order: 0.5 });
    } else {
      var gone = Math.round((today - t) / DAY_MS);
      Object.assign(e, e.kind === 'event' ? { past: true, note: '已过去', big: gone } : { note: '已经', big: gone }, { order: 100000 + gone });
    }
    list.push(e);
  });
  // 置顶在前；其次「认识第几天」、今天和快到的日子（越近越前）；已经过去的在最后
  return list.sort(function(x, y) { return (y.pin - x.pin) || (x.order - y.order); });
}
// 告诉角色的纪念日和日程：和这个角色认识第几天；今天的日子和日程；30 天内要到的；已经过去的纪念日算到今天第几天。最多 8 条
// 角色只看得到：只和用户有关的、和自己有关的、和 TA 认识的人（社交圈）有关的；不认识的人的看不到
function annivVisibleTo(e, char) {
  var ids = e.charIds || [];
  if (!ids.length || ids.indexOf(char.id) >= 0) return true;
  return ids.some(function(id) { return (char.circle || []).indexOf(id) >= 0; });
}
function calendarContextFor(char) {
  var known = '', items = [];
  annivEntries().forEach(function(e) {
    if (e.auto) { if (e.charId === char.id) known = '今天是你们认识的第 ' + e.big + ' 天。'; return; }
    if (e.past || items.length >= 8 || !annivVisibleTo(e, char)) return;
    // 站在这个角色的角度：char = TA 自己，user = 用户，其他人（别的角色、用户身边的人）都是 NPC
    var who = [], npcs = (e.charIds || []).filter(function(id) { return id !== char.id; }).map(annivCharName).filter(Boolean).concat(e.npc ? [e.npc] : []);
    if (e.withUser) who.push('{{user}}');
    if ((e.charIds || []).indexOf(char.id) >= 0) who.push('你');
    if (npcs.length) who.push('NPC：' + npcs.join('、'));
    var whoText = (who.length && !(who.length === 1 && e.withUser)) ? '〔和谁有关：' + who.join('，') + '〕' : '';
    var title = (e.remind ? '（' + e.remind + '）' : '') + e.title + whoText;
    if (e.today) items.push((e.kind === 'event' ? '今天的日程：' : '今天是纪念日：') + title + (e.time ? '（' + e.time + '）' : ''));
    else if (e.note === '还有' && e.big <= 30) items.push(title + '：还有 ' + e.big + ' 天' + (e.kind === 'event' && e.time ? '（' + e.time + '）' : ''));
    else if (e.kind === 'anniv' && e.note === '已经') items.push(title + '：已经 ' + e.big + ' 天');
    else if (e.kind === 'anniv' && e.note === '第') items.push(e.big === 1
      ? '今天是纪念日：' + title + '（第 1 天）'
      : title + '：今天是第 ' + e.big + ' 天');
  });
  return known + (known && items.length ? '\n' : '') + (items.length ? '{{user}}小手机日历里记着的纪念日和日程：\n' + items.map(function(t) { return '· ' + t; }).join('\n') : '');
}

// 小组件上显示的：设了外显的；都没设就用置顶的；还没有就用排在最前的一条
function annivWidgetItems() {
  var all = annivEntries();
  var shown = all.filter(function(e) { return e.show; });
  if (!shown.length) shown = all.filter(function(e) { return e.pin; });
  if (!shown.length) shown = all.slice(0, 1);
  return shown;
}
function annivSetFlag(e, key) {
  if (e.a) e.a[key] = !e.a[key];
  else { annivFlags[e.id] = Object.assign({}, annivFlags[e.id]); annivFlags[e.id][key] = !annivFlags[e.id][key]; }
  saveAnnivs();
  renderAnnivs();
}

function renderAnnivs() {
  var box = document.getElementById('annivList');
  box.innerHTML = '';
  var list = annivEntries();
  if (!list.length) {
    box.innerHTML = '<div class="auto-hint desk-empty">还没有纪念日和日程。和角色聊过天就会自动出现「认识第几天」，也可以点右上角「添加」。</div>';
    return;
  }
  list.forEach(function(e) {
    var card = document.createElement('div');
    card.className = 'anniv-card' + (e.today ? ' today' : '') + (e.past ? ' past' : '') + (e.pin ? ' pinned' : '');
    var main = document.createElement('div');
    main.className = 'anniv-main';
    var info = document.createElement('div');
    info.className = 'anniv-info';
    var t = document.createElement('div');
    t.className = 'anniv-title';
    t.textContent = (e.kind === 'event' ? (CAL_ICON[e.remind] || '🗓') + ' ' : '') + e.title + (e.a && e.a.yearly ? ' 🔁' : '');
    var d = document.createElement('div');
    d.className = 'anniv-date';
    var who = (e.charIds || []).map(annivCharName).filter(Boolean).concat(e.npc ? [e.npc] : []);
    d.textContent = deskDateText(e.date) + (e.time ? ' ' + e.time : '') + (who.length ? ' · ' + (e.withUser ? '和 ' : '') + who.join('、') : '');
    info.appendChild(t);
    info.appendChild(d);
    var num = document.createElement('div');
    num.className = 'anniv-num';
    num.innerHTML = '<small></small><b></b><small></small>';
    num.children[0].textContent = e.note || '';
    num.children[1].textContent = e.big;
    num.children[2].textContent = e.unit || '';
    main.appendChild(info);
    main.appendChild(num);
    card.appendChild(main);

    var acts = document.createElement('div');
    acts.className = 'anniv-acts';
    [['pin', '📌 置顶'], ['show', '👁 外显']].forEach(function(x) {
      var b = document.createElement('button');
      b.className = 'anniv-flag' + (e[x[0]] ? ' on' : '');
      b.textContent = x[1];
      b.addEventListener('click', function() { annivSetFlag(e, x[0]); });
      acts.appendChild(b);
    });
    if (!e.locked) {
      var edit = document.createElement('button');
      edit.className = 'anniv-flag anniv-edit';
      edit.textContent = '修改';
      edit.addEventListener('click', function() { openAnnivForm(e); });
      acts.appendChild(edit);
    }
    card.appendChild(acts);
    box.appendChild(card);
  });
}

// 添加纪念日 / 日程
var annivOverlay = document.getElementById('annivOverlay');
var CAL_ICON = { '提醒': '🔔', '闹钟': '⏰', '日程': '🗓' };
function annivCharName(id) {
  var c = charList.filter(function(x) { return x.id === id; })[0];
  return c ? (c.charAlias || c.charName || '') : '';
}
// 和谁有关：user（默认选上）+ 点角色名选 char；NPC 在下面的输入框里写
var annivPeople = [], annivWithUser = true;
function renderAnnivPeople() {
  var box = document.getElementById('annivPeople');
  box.innerHTML = '';
  var u = document.createElement('button');
  u.className = 'stk-chip' + (annivWithUser ? ' selected' : '');
  u.textContent = 'user';
  u.addEventListener('click', function() { annivWithUser = !annivWithUser; renderAnnivPeople(); });
  box.appendChild(u);
  charList.forEach(function(c) { if (c.isGroup) return;   // 群聊不算
    var b = document.createElement('button');
    b.className = 'stk-chip' + (annivPeople.indexOf(c.id) >= 0 ? ' selected' : '');
    b.textContent = c.charAlias || c.charName || '未命名';
    b.addEventListener('click', function() {
      var i = annivPeople.indexOf(c.id);
      if (i >= 0) annivPeople.splice(i, 1); else annivPeople.push(c.id);
      renderAnnivPeople();
    });
    box.appendChild(b);
  });
}
var annivKind = 'anniv';
function setAnnivKind(kind) {
  annivKind = kind;
  document.querySelectorAll('#annivKindRow .pf-radio-btn').forEach(function(b) { b.classList.toggle('selected', b.dataset.kind === kind); });
  document.getElementById('annivTime').style.display = kind === 'event' ? '' : 'none';
  document.getElementById('annivYearlyRow').style.display = kind === 'anniv' ? '' : 'none';
  document.getElementById('annivTitle').placeholder = kind === 'event' ? '比如：一起看电影、交作业' : '比如：第一次见面、TA 的生日';
}
document.querySelectorAll('#annivKindRow .pf-radio-btn').forEach(function(b) {
  b.addEventListener('click', function() { setAnnivKind(this.dataset.kind); });
});
var annivEditing = null;
function openAnnivForm(e) {
  annivEditing = e || null;
  var a = e && e.a;
  document.getElementById('annivFormTitle').textContent = e ? '修改' : '添加';
  document.getElementById('annivDelete').style.display = e ? '' : 'none';
  document.getElementById('annivTitle').value = e ? e.title : '';
  document.getElementById('annivDate').value = e ? annivYmd(e.date) : annivYmd(Date.now());
  document.getElementById('annivTime').value = (a && a.time) || '';
  document.getElementById('annivYearly').checked = !!(a && a.yearly);
  setAnnivKind((a && a.kind) || 'anniv');
  if (a) {
    annivPeople = (a.charIds || []).slice();
    annivWithUser = a.withUser !== false;
    document.getElementById('annivNpc').value = a.npc || '';
  } else if (e && e.auto) {
    annivPeople = e.charId ? [e.charId] : [];
    annivWithUser = true;
    document.getElementById('annivNpc').value = '';
  } else {
    annivPeople = [];
    annivWithUser = true;
    document.getElementById('annivNpc').value = '';
  }
  renderAnnivPeople();
  annivOverlay.classList.add('open');
}
document.getElementById('annivAddBtn').addEventListener('click', function() { openAnnivForm(null); });
document.getElementById('annivCancel').addEventListener('click', function() { annivOverlay.classList.remove('open'); });
closeOnBackdrop(annivOverlay);
document.getElementById('annivSave').addEventListener('click', function() {
  var titleEl = document.getElementById('annivTitle'), dateEl = document.getElementById('annivDate');
  if (!titleEl.value.trim()) { shakeEl(titleEl); return; }
  if (!dateEl.value) { shakeEl(dateEl); return; }
  var e = annivEditing;
  var yearly = annivKind === 'anniv' && document.getElementById('annivYearly').checked;
  var data = {
    kind: annivKind, title: titleEl.value.trim(), date: dateEl.value,
    time: annivKind === 'event' ? document.getElementById('annivTime').value : '',
    yearly: yearly, charIds: annivPeople.slice(), withUser: annivWithUser,
    npc: document.getElementById('annivNpc').value.trim(),
    since: !!((e && e.a && e.a.since) || (e && e.auto)) && annivKind === 'anniv' && !yearly
  };
  if (e && e.a) {
    Object.assign(e.a, data);
  } else {
    var fl = (e && annivFlags[e.id]) || {};
    annivs.push(Object.assign({
      id: 'an' + Date.now().toString(36),
      pin: !!(e && (e.pin || fl.pin)), show: !!(e && (e.show || fl.show)),
      fromAuto: e && e.auto ? e.id : ''
    }, data));
    if (e && e.auto) annivFlags[e.id] = Object.assign({}, annivFlags[e.id], { replaced: true });
  }
  saveAnnivs();
  annivOverlay.classList.remove('open');
  renderAnnivs();
});
document.getElementById('annivDelete').addEventListener('click', function() {
  var e = annivEditing;
  if (!e || e.locked) return;
  openConfirm('删除「' + e.title + '」？', function() {
    if (e.a) {
      annivs = annivs.filter(function(x) { return x.id !== e.a.id; });
      if (e.a.fromAuto) annivFlags[e.a.fromAuto] = Object.assign({}, annivFlags[e.a.fromAuto], { hidden: true, replaced: true });
    } else if (e.auto) {
      annivFlags[e.id] = Object.assign({}, annivFlags[e.id], { hidden: true });
    }
    saveAnnivs();
    annivOverlay.classList.remove('open');
    renderAnnivs();
  });
});

function annivSyncLookWall() {
  var wrap = document.querySelector('#annivLookOverlay .widget-preview-wrap');
  var phone = document.querySelector('.phone');
  var overlay = document.getElementById('annivLookOverlay');
  if (!wrap || !phone || !overlay || !overlay.classList.contains('open')) return;
  if (wrap.getBoundingClientRect().width < 2) { requestAnimationFrame(annivSyncLookWall); return; }
  var wall = wrap.querySelector('.anniv-look-wall');
  if (!wall) {
    wall = document.createElement('div');
    wall.className = 'anniv-look-wall';
    wrap.insertBefore(wall, wrap.firstChild);
  }
  var cs = getComputedStyle(phone);
  var img = cs.backgroundImage;
  wall.style.backgroundImage = img && img !== 'none' ? img : 'none';
  wall.style.backgroundSize = cs.backgroundSize || 'cover';
  wall.style.backgroundPosition = cs.backgroundPosition || 'center';
  var blur = (typeof mphoneStore !== 'undefined') ? Number(mphoneStore.load('mphone_wp_blur', 0)) || 0 : 0;
  wall.style.filter = blur ? 'blur(' + blur + 'px)' : '';
  var zoom = parseFloat(cs.zoom);
  if (!zoom || !isFinite(zoom)) zoom = 1;
  var pr = phone.getBoundingClientRect();
  var wr = wrap.getBoundingClientRect();
  var face = document.querySelector('.desk-widget[data-widget-type="anniv"] .widget-face')
    || document.querySelector('.desk-widget[data-widget-type="anniv"]');
  var fr = face && face.getBoundingClientRect();
  var phoneW = pr.width / zoom, phoneH = pr.height / zoom;
  wall.style.width = phoneW + 'px';
  wall.style.height = phoneH + 'px';
  var cx = fr && fr.width > 2 ? (fr.left + fr.width / 2 - pr.left) / zoom : phoneW / 2;
  var cy = fr && fr.height > 2 ? (fr.top + fr.height / 2 - pr.top) / zoom : phoneH / 2;
  var wrapW = wr.width / zoom, wrapH = wr.height / zoom;
  wall.style.left = (wrapW / 2 - cx) + 'px';
  wall.style.top = (wrapH / 2 - cy) + 'px';
  // 小组件靠手机边缘时，1:1 的壁纸盖不满预览，边上会空出底色。绕着小组件中心放大，只放大到刚好盖住，再留一点给圆角和模糊。
  var pad = 14 + blur;
  var scale = 1;
  function coverEdge(center, span, view) {
    var half = view / 2 + pad;
    if (center > 1) scale = Math.max(scale, half / center);
    if (span - center > 1) scale = Math.max(scale, half / (span - center));
  }
  coverEdge(cx, phoneW, wrapW);
  coverEdge(cy, phoneH, wrapH);
  wall.style.transformOrigin = cx + 'px ' + cy + 'px';
  wall.style.transform = scale > 1.001 ? 'scale(' + scale.toFixed(3) + ')' : '';
}
function annivPaintLookPreview() {
  var box = document.getElementById('annivLookPreview');
  if (box && typeof buildWidget === 'function') {
    box.innerHTML = '';
    box.appendChild(buildWidget({ type: 'anniv', style: 'avatars' }));
  }
  annivSyncLookWall();
}
function annivMarkText(raw) {
  var chars = Array.from(String(raw || '').replace(/\s/g, ''));
  var out = [];
  for (var i = 0; i < chars.length && out.length < 4; i++) {
    if (/[0-9A-Za-z\u4e00-\u9fff]/.test(chars[i])) continue;
    out.push(chars[i]);
  }
  return out.join('');
}
function syncAnnivLookForm() {
  var customSide = !!(annivLook.avatarLeft || annivLook.avatarRight || annivLook.avatar);
  document.getElementById('annivLookFollow').classList.toggle('selected', !customSide);
  document.getElementById('annivLookLeft').classList.toggle('selected', !!annivLook.avatarLeft);
  document.getElementById('annivLookRight').classList.toggle('selected', !!(annivLook.avatarRight || annivLook.avatar));
  document.getElementById('annivLookBgImage').textContent = annivLook.bgImage ? '换背景图' : '选背景图';
  document.getElementById('annivLookBgColor').value = annivLook.bgColor || '#fff5f7';
  document.getElementById('annivLookBgAlpha').value = annivLook.bgAlpha == null || annivLook.bgAlpha === '' ? 100 : annivLook.bgAlpha;
  document.getElementById('annivLookGap').value = annivLook.gap == null || annivLook.gap === '' ? -10 : annivLook.gap;
  document.getElementById('annivLookText').value = annivLook.textColor || '#5a4249';
  var markBox = document.getElementById('annivLookMark');
  if (document.activeElement !== markBox) markBox.value = annivLook.mark || '';
  document.getElementById('annivLookMarkOn').checked = !(annivLook.markOff || annivLook.heartOff);
  document.getElementById('annivLookMarkY').value = annivLook.markY == null || annivLook.markY === '' ? 12 : Math.max(-14, Math.min(38, Number(annivLook.markY)));
  annivPaintLookPreview();
}
var annivLookOverlay = document.getElementById('annivLookOverlay');
document.getElementById('annivLookBtn').addEventListener('click', function() {
  annivLookOverlay.classList.add('open');
  syncAnnivLookForm();
});
document.getElementById('annivLookDone').addEventListener('click', function() { annivLookOverlay.classList.remove('open'); });
closeOnBackdrop(annivLookOverlay);
function annivPickSide(key) {
  openImgPicker(function(src) {
    annivLook[key] = src;
    if (key === 'avatarRight') annivLook.avatar = '';
    saveAnnivLook();
    syncAnnivLookForm();
  }, annivLook[key] ? { onReset: function() { annivLook[key] = ''; if (key === 'avatarRight') annivLook.avatar = ''; saveAnnivLook(); syncAnnivLookForm(); } } : null);
}
document.getElementById('annivLookFollow').addEventListener('click', function() {
  annivLook.avatar = '';
  annivLook.avatarLeft = '';
  annivLook.avatarRight = '';
  saveAnnivLook();
  syncAnnivLookForm();
});
document.getElementById('annivLookLeft').addEventListener('click', function() { annivPickSide('avatarLeft'); });
document.getElementById('annivLookRight').addEventListener('click', function() { annivPickSide('avatarRight'); });
document.getElementById('annivLookBgImage').addEventListener('click', function() {
  openImgPicker(function(src) {
    annivLook.bgImage = src;
    saveAnnivLook();
    syncAnnivLookForm();
  }, annivLook.bgImage ? { onReset: function() { annivLook.bgImage = ''; saveAnnivLook(); syncAnnivLookForm(); } } : null);
});
document.getElementById('annivLookBgColor').addEventListener('input', function() {
  annivLook.bgColor = this.value;
  saveAnnivLook();
});
document.getElementById('annivLookBgAlpha').addEventListener('input', function() {
  annivLook.bgAlpha = Number(this.value);
  saveAnnivLook();
});
document.getElementById('annivLookGap').addEventListener('input', function() {
  annivLook.gap = Number(this.value);
  saveAnnivLook();
});
document.getElementById('annivLookText').addEventListener('input', function() {
  annivLook.textColor = this.value;
  saveAnnivLook();
});
document.getElementById('annivLookMark').addEventListener('input', function() {
  var next = annivMarkText(this.value);
  var hadBad = Array.from(String(this.value || '')).some(function(ch) { return /[0-9A-Za-z\u4e00-\u9fff]/.test(ch); });
  if (next !== this.value) this.value = next;
  if (hadBad) shakeEl(this);
  annivLook.mark = next;
  saveAnnivLook();
});
document.getElementById('annivLookMarkOn').addEventListener('change', function() {
  annivLook.markOff = !this.checked;
  annivLook.heartOff = false;
  saveAnnivLook();
});
document.getElementById('annivLookMarkY').addEventListener('input', function() {
  annivLook.markY = Number(this.value);
  saveAnnivLook();
});
document.getElementById('annivLookReset').addEventListener('click', function() {
  annivLook.avatar = '';
  annivLook.avatarLeft = '';
  annivLook.avatarRight = '';
  annivLook.gap = '';
  annivLook.bgColor = '';
  annivLook.bgImage = '';
  annivLook.bgAlpha = '';
  annivLook.textColor = '';
  annivLook.mark = '';
  annivLook.markOff = false;
  annivLook.markY = '';
  annivLook.heartOff = false;
  saveAnnivLook();
  syncAnnivLookForm();
});
