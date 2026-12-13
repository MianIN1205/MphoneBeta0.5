// 眠花糖机 — 聊天窗口便捷拓展栏：本窗口用的模型预设 / 预设 / 世界书

// =============================================
// 便捷拓展栏：顶栏下方一排小标签，给当前窗口选已保存的模型预设（API 预设）、预设、世界书
// 角色上记 apiPresetName / promptPresetName（按名字找，留空或找不到 = 跟随全局）；世界书就是角色设置里关联的文件夹
// =============================================
var crQuickBar = document.getElementById('crQuickBar');
var crQuickPop = document.getElementById('crQuickPop');
var crQuickOpen = '';   // 当前展开的标签：'api' | 'preset' | 'wb' | ''

function charApiPreset(char) {
  var n = char && char.apiPresetName;
  if (!n) return null;
  for (var i = 0; i < apiPresets.length; i++) if (apiPresets[i].name === n) return apiPresets[i];
  return null;
}
// 角色选的预设；没选或已删除时返回 null
function charOwnPromptPreset(char) {
  var n = char && char.promptPresetName;
  if (n) for (var i = 0; i < stPresets.length; i++) if (stPresets[i].name === n) return stPresets[i];
  return null;
}
function charPromptPreset(char) {
  return charOwnPromptPreset(char) || stPresets[stActivePresetIdx];
}

function crQuickChar() { return charList[openingChatCharIdx]; }

// ---------- 状态栏预设：在角色设置「美化 → 状态栏」里存，在聊天窗口的便捷拓展栏里一点就换 ----------
// mphone_status_presets = [{ id, name, fields, tpl, css, find, rules }]；「默认」是自带的，不存。find / rules：导入的酒馆正则和生成规则
var statusPresets = mphoneStore.load('mphone_status_presets', []);
function saveStatusPresets() { mphoneStore.save('mphone_status_presets', statusPresets); }
function statusBuiltin() {
  var c = statusConvertTpl(DEFAULT_STATUS_TPL);
  return { id: '', name: '默认', fields: DEFAULT_LOOK.statusFields, tpl: c.tpl, css: '', find: c.find, rules: c.rules };
}
function statusPresetSpec(p) { return statusSpec({ statusTpl: p.tpl || '', statusFields: p.fields, statusFind: p.find || '', statusRules: p.rules || '' }); }
// 角色现在用的是哪个：关了 → null；和某个预设一样 → 那个；都不一样 → 'custom'
function charStatusPreset(char) {
  var l = Object.assign({}, DEFAULT_LOOK, (char && char.look) || {});
  if (!l.statusOn) return null;
  var mine = JSON.stringify(statusSpec(l));
  var all = [statusBuiltin()].concat(statusPresets);
  for (var i = 0; i < all.length; i++) {
    if (JSON.stringify(statusPresetSpec(all[i])) === mine && (all[i].css || '') === (l.statusCss || '')) return all[i];
  }
  return 'custom';
}
function applyStatusPreset(char, p) {
  var l = Object.assign({}, DEFAULT_LOOK, char.look || {});
  char.look = p ? Object.assign(l, { statusOn: true, statusFields: p.fields || DEFAULT_LOOK.statusFields, statusTpl: p.tpl || '', statusCss: p.css || '', statusFind: p.find || '', statusRules: p.rules || '' })
                : Object.assign(l, { statusOn: false });
  saveCharList();
  if (typeof applyChatRoomStyle === 'function' && charList[openingChatCharIdx] === char) applyChatRoomStyle(char);
  if (typeof refreshStatusPanel === 'function') refreshStatusPanel();
}

function renderQuickBar() {
  var char = crQuickChar();
  var on = !!(char && Object.assign({}, DEFAULT_CHAT_CFG, char.chatCfg || {}).quickBar);   // 默认开（用户要的：第一次用就看得到）
  appChatRoom.classList.toggle('cr-qb-on', on);
  if (on) crQuickBar.style.removeProperty('display');
  else crQuickBar.style.setProperty('display', 'none', 'important');
  if (!on) { closeQuickPop(); return; }
  var api = charApiPreset(char);
  var pre = charOwnPromptPreset(char);
  var qbDrama = typeof currentCrSubView !== 'undefined' && currentCrSubView === 'contacts';
  // 用到了几本：整本关联的 + 单独勾了条目的那几本（用户能在拓展栏里一条条勾）
  var wbCur = charWbOf(char, qbDrama), wbUsed = wbCur.folders.slice();
  var model = wbFollowModel(char);
  wbEntries.forEach(function(e) {
    if (e.system || (wbCur.ids.indexOf(e.id) < 0 && !wbFollowsModel(e, model))) return;
    var folder = e.folderId || '';
    if (wbUsed.indexOf(folder) < 0) wbUsed.push(folder);
  });
  var nWb = wbUsed.length;
  var val = function(k, t) { crQuickBar.querySelector('[data-qb="' + k + '"] .cr-qb-val').textContent = t; };
  // 显示现在实际用的名字（用户要的）：跟着全局时写全局正在用的模型 / 预设，不写「跟随全局」
  val('api', api ? api.name : (getApiCfg().model || '未选模型'));
  var drama = typeof currentCrSubView !== 'undefined' && currentCrSubView === 'contacts';
  crQuickBar.querySelector('[data-qb="preset"]').style.display = drama ? '' : 'none';
  crQuickBar.querySelector('[data-qb="cot"]').style.display = drama ? 'none' : '';
  var gPre = typeof stPresets !== 'undefined' && (stPresets[stActivePresetIdx] || stPresets[0]);
  val('preset', pre ? pre.name : (gPre ? gPre.name : '无'));
  var wbNames = wbUsed.map(function(id) { var f = (typeof wbFolders !== 'undefined' ? wbFolders : []).filter(function(x) { return x.id === id; })[0]; return f ? f.name : id ? '' : '未分类'; }).filter(Boolean);
  val('wb', !nWb ? '未选' : wbNames.length ? wbNames[0] + (nWb > 1 ? ' 等 ' + nWb + ' 本' : '') : nWb + ' 本');
  val('cot', typeof cotModeFor === 'function' ? cotName(cotModeFor(char, false)) : '');
  if (crQuickOpen) renderQuickPop();
}

function closeQuickPop() {
  crQuickOpen = '';
  crQuickPop.classList.remove('open');
  crQuickBar.querySelectorAll('.cr-qb-chip').forEach(function(c) { c.classList.remove('open'); });
}

var crQbPreFolders = new Set();
var crQbPreOpen = Object.create(null);   // 拓展栏预设里展开看条目的（只在这次打开期间）
var crQbWbOpen = {};   // 拓展栏世界书里展开看条目的那几本（只在这次打开期间）
function quickItem(name, sub, selected, onClick, parent) {
  var it = document.createElement('div');
  it.className = 'cr-qb-item' + (selected ? ' selected' : '');
  var n = document.createElement('span');
  n.className = 'cr-qb-item-name';
  n.textContent = name;
  var s = document.createElement('span');
  s.className = 'cr-qb-item-sub';
  s.textContent = sub || '';
  it.appendChild(n);
  it.appendChild(s);
  it.addEventListener('click', function(e) { e.stopPropagation(); onClick(); });
  (parent || crQuickPop).appendChild(it);
  return it;
}

function setQuickField(key, value) {
  var char = crQuickChar();
  if (!char) return;
  char[key] = value;
  saveCharList();
  closeQuickPop();
  renderQuickBar();
}

// 角色设置「美化 → 状态栏」最上面的预设抽屉（js/core/utils.js 的 mountPresetDrawer）：点开选一个套用到表单，右边保存 / 删除
var statusImportName = '';   // 刚导入的酒馆正则的名字，存预设时默认用它
function statusFormPreset() {
  var v = function(id) { return document.getElementById(id).value; };
  return { fields: v('statusFields').trim() || DEFAULT_LOOK.statusFields, tpl: v('statusTpl').trim(), css: v('statusCss'), find: v('statusFind').trim(), rules: v('statusRules').trim() };
}
var statusPresetSelect = document.getElementById('statusPresetSelect');
var statusPresetRename = document.getElementById('statusPresetRename');
var statusPresetDelete = document.getElementById('statusPresetDelete');
function statusPresetChoices() { return [Object.assign(statusBuiltin(), { id: 'builtin', builtin: true })].concat(statusPresets); }
function statusSelectedPreset() {
  return statusPresetChoices().find(function(p) { return String(p.id) === statusPresetSelect.value; });
}
function paintStatusPresets(id) {
  statusPresetSelect.replaceChildren(new Option('选择一个预设', ''), new Option('空白预设', 'blank'));
  statusPresetChoices().forEach(function(p) {
    statusPresetSelect.add(new Option(p.name + (p.builtin ? '（自带）' : ''), p.id));
  });
  statusPresetSelect.value = id || '';
  var selected = statusSelectedPreset();
  statusPresetRename.disabled = statusPresetDelete.disabled = !selected || !!selected.builtin;
}
var statusPresetBox = { refresh: function() {
  var mine = statusFormPreset(), key = JSON.stringify(statusPresetSpec(mine));
  var match = statusPresetChoices().find(function(p) {
    return JSON.stringify(statusPresetSpec(p)) === key && (p.css || '') === (mine.css || '');
  });
  paintStatusPresets(match && match.id);
} };
function setStatusPresetId() { return 'sp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function applyStatusPresetToForm(p) {
  document.getElementById('statusOn').checked = true;

  document.getElementById('statusFields').value = p.fields || DEFAULT_LOOK.statusFields;
  document.getElementById('statusTpl').value = p.tpl || '';
  document.getElementById('statusCss').value = p.css || '';
  document.getElementById('statusFind').value = p.find || '';
  document.getElementById('statusRules').value = p.rules || '';
  syncStatusRegexForm(true, 'edit');
}
statusPresetSelect.addEventListener('change', function() {
  var p = statusSelectedPreset();
  if (p) applyStatusPresetToForm(p);
  else {
    setStatusPreviewMode('edit');
    statusFieldWrite({});
    syncStatusRegexForm(false, 'edit');
    document.getElementById('statusCodeFold').open = true;
  }
  paintStatusPresets(p ? p.id : 'blank');
});
function storeStatusPreset(p) {
  saveStatusPresets();
  paintStatusPresets(p.id);
  showToast('✓ 已保存「' + p.name + '」', 'success');
}
function saveStatusPresetCopy() {
  askName('另存状态栏预设', statusImportName, function(name) {
    name = name.slice(0, 16);
    if (statusPresetChoices().some(function(p) { return p.name === name; })) {
      showToast('已有同名预设，请换个名字', 'plain'); return;
    }
    var p = Object.assign({ id: setStatusPresetId(), name: name }, statusFormPreset());
    p.systemStyle = statusPresets.some(function(s) { return s.systemStyle && s.css === p.css && JSON.stringify(statusPresetSpec(s)) === JSON.stringify(statusPresetSpec(p)); });
    statusPresets.push(p);
    storeStatusPreset(p);
  });
}
document.getElementById('statusPresetSaveAs').addEventListener('click', saveStatusPresetCopy);
document.getElementById('statusPresetSave').addEventListener('click', function() {
  var p = statusSelectedPreset();
  if (!p || p.builtin) { saveStatusPresetCopy(); return; }
  openConfirm('保存状态栏预设', function() {
    Object.assign(p, statusFormPreset());
    storeStatusPreset(p);
  }, { desc: '覆盖「' + p.name + '」，或保留原预设并另存。', okText: '覆盖', alt: '另存', onAlt: saveStatusPresetCopy });
});
statusPresetRename.addEventListener('click', function() {
  var p = statusSelectedPreset();
  if (!p || p.builtin) return;
  askName('重命名状态栏预设', p.name, function(name) {
    name = name.slice(0, 16);
    if (statusPresetChoices().some(function(other) { return other.id !== p.id && other.name === name; })) {
      showToast('已有同名预设，请换个名字', 'plain'); return;
    }
    p.name = name;
    storeStatusPreset(p);
  });
});
statusPresetDelete.addEventListener('click', function() {
  var p = statusSelectedPreset();
  if (!p || p.builtin) return;
  openConfirm('删除预设「' + p.name + '」？', function() {
    statusPresets = statusPresets.filter(function(other) { return other.id !== p.id; });
    saveStatusPresets();
    paintStatusPresets('');
  });
});
document.getElementById('statusPresetExport').addEventListener('click', function() {
  if (!statusPresets.length) { showExportResult(false, '还没有自己保存的状态栏预设。'); return; }
  mphoneExportFile('status-presets', { items: statusPresets }, '状态栏预设');
});
statusPresetBox.refresh();

// 导入酒馆正则状态栏（regex JSON，单个、数组、或者藏在预设 / 角色卡里的都认）：正则 + 美化 HTML 原样放进来，规则让用户自己贴
// 状态栏只有一种写法：生成规则 + 匹配正则 + 美化 HTML。fold = true：刚填好表单（打开设置、套用预设、导入）时，
// 旧的 {{}} 模板 / 只填字段的写法换算成新写法填进来（statusConvertTpl），短的框展开、长的代码框收起来
var statusPreviewMode = 'applied';
var statusSideHold = null;   // { applied, edit }：这次打开设置期间两边各留一份，退出才丢掉正在编辑的
var statusSideSilent = false;
var statusFormFromLook = false;
function statusFieldSnap() {
  var $ = function(id) { return document.getElementById(id); };
  return { rules: $('statusRules').value, find: $('statusFind').value, tpl: $('statusTpl').value, css: $('statusCss').value, fields: $('statusFields').value };
}
function statusCopySnap(s) {
  return { rules: s.rules, find: s.find, tpl: s.tpl, css: s.css, fields: s.fields };
}
function statusFieldWrite(s) {
  statusSideSilent = true;
  var $ = function(id) { return document.getElementById(id); };
  $('statusRules').value = s.rules || '';
  $('statusFind').value = s.find || '';
  $('statusTpl').value = s.tpl || '';
  $('statusCss').value = s.css || '';
  $('statusFields').value = s.fields || '';
  statusSideSilent = false;
  statusRefreshMeta();
}
function statusRefreshMeta() {
  var $ = function(id) { return document.getElementById(id); };
  [['statusTpl', 'statusTplMeta'], ['statusFind', 'statusFindMeta'], ['statusRules', 'statusRulesMeta']].forEach(function(p) {
    var v = $(p[0]).value.trim();
    $(p[1]).textContent = v ? v.length + ' 字' : '空着';
  });
}
function statusPaintMode() {
  var editing = statusPreviewMode === 'edit';
  document.querySelectorAll('#statusPreviewMode button').forEach(function(b) {
    var selected = b.dataset.mode === statusPreviewMode;
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
  ['statusRules', 'statusFind', 'statusTpl', 'statusCss'].forEach(function(id) {
    document.getElementById(id).readOnly = !editing;
  });
}
function statusHoldBegin() {
  var snap = statusFieldSnap();
  statusSideHold = { applied: statusCopySnap(snap), edit: statusCopySnap(snap) };
  statusPreviewMode = 'applied';
}
function statusHoldEnd() {
  statusSideHold = null;
  statusPreviewMode = 'applied';
  statusPaintMode();
}
// 保存角色时用正在编辑的那一份；当前看的是另一边，也先把输入框里的字收回来
function statusFieldsForSave() {
  if (!statusSideHold) return null;
  statusSideHold[statusPreviewMode] = statusFieldSnap();
  var s = statusSideHold.edit;
  return {
    fields: (s.fields || '').trim() || DEFAULT_LOOK.statusFields,
    tpl: (s.tpl || '').trim(),
    css: s.css || '',
    find: (s.find || '').trim(),
    rules: (s.rules || '').trim()
  };
}
function syncStatusRegexForm(fold, into) {
  if (statusSideSilent) return;
  var $ = function(id) { return document.getElementById(id); };
  if (fold && !$('statusFind').value.trim()) {
    var tpl = $('statusTpl').value.trim();
    if (!tpl || statusTplFields(tpl).length) {
      var c = statusConvertTpl(tpl, $('statusFields').value), extra = $('statusRules').value.trim();
      $('statusFind').value = c.find;
      $('statusTpl').value = c.tpl;
      $('statusRules').value = c.rules + (extra ? '\n每一项的要求：\n' + extra : '');
    }
  }
  statusRefreshMeta();
  if (!statusSideHold) statusHoldBegin();
  else if (statusFormFromLook) statusFieldWrite(statusSideHold[statusPreviewMode]);
  else if (into === 'edit') {
    statusSideHold.edit = statusFieldSnap();
    statusPreviewMode = 'edit';
  } else statusSideHold[statusPreviewMode] = statusFieldSnap();
  if (fold) $('statusCodeFold').open = false;   // 规则和代码平时收着（用户要的）
  statusPaintMode();
  statusLivePaint();
}
function setStatusPreviewMode(mode) {
  mode = mode === 'edit' ? 'edit' : 'applied';
  if (statusSideHold && mode !== statusPreviewMode) {
    statusSideHold[statusPreviewMode] = statusFieldSnap();
    statusPreviewMode = mode;
    statusFieldWrite(statusSideHold[mode]);
  } else statusPreviewMode = mode;
  statusPaintMode();
  statusLivePaint();
}
// 预览画的是当前这一边输入框里的代码，$1、$2 用「示例」填上
function fitStatusLivePreview() {
  var box = document.getElementById('statusLive'), card = box.firstElementChild;
  if (!card || !card.classList.contains('cr-action-status-preview') || !box.clientWidth) return;
  // 用接近实际弹窗的宽度排版，再等比缩到预览里。
  card.style.width = Math.max(225, Math.min(360, box.closest('.phone').clientWidth - 52)) + 'px';
  var width = Math.max(card.offsetWidth, card.scrollWidth);
  var height = Math.max(card.offsetHeight, card.scrollHeight);
  if (!width || !height) return;
  var style = getComputedStyle(box);
  var availableHeight = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  var scale = Math.max(0.2, Math.min(0.66, (box.clientWidth - 10) / width, availableHeight / height));
  card.style.zoom = String(Math.floor(scale * 1000) / 1000);
}
var statusLiveObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(fitStatusLivePreview) : null;
if (statusLiveObserver) statusLiveObserver.observe(document.getElementById('statusLive'));
else window.addEventListener('resize', fitStatusLivePreview);
function statusFormLook() {
  var p = statusFormPreset();
  return Object.assign({}, DEFAULT_LOOK, { statusOn: true, statusFields: p.fields, statusTpl: p.tpl, statusCss: p.css, statusFind: p.find, statusRules: p.rules });
}
function statusFormPreview() {
  var c = charList[editingCharIndex];
  if (!c) return null;
  var look = statusFormLook();
  var system = typeof isSystemStatus === 'function' && isSystemStatus(Object.assign({}, c, { look: look }));
  return statusCardEl(c, look, true, system);
}
var statusEnlarge = actionLookPreviewButton(statusFormPreview, false, '状态栏预览');
statusEnlarge.innerHTML = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2.5H2.5V6m7.5-3.5h3.5V6m0 4v3.5H10m-4 0H2.5V10"/></svg>';
statusEnlarge.title = '放大预览';
statusEnlarge.setAttribute('aria-label', '放大状态栏预览');
document.getElementById('statusPreviewActions').appendChild(statusEnlarge);
document.getElementById('statusFoldBtn').addEventListener('click', function() {
  var content = document.getElementById('statusSub');
  content.hidden = !content.hidden;
  this.setAttribute('aria-expanded', String(!content.hidden));
  if (!content.hidden) fitStatusLivePreview();
});
document.getElementById('statusOn').addEventListener('change', statusLivePaint);
function statusLivePaint() {
  var box = document.getElementById('statusLive');
  var c = Object.assign({}, charList[editingCharIndex], { look: statusFormLook() });
  var active = document.getElementById('statusOn').checked
    ? (typeof isSystemStatus === 'function' && isSystemStatus(c) ? statusBuiltin() : charStatusPreset(c))
    : null;
  document.getElementById('statusAppliedName').textContent = active === 'custom' ? '自定义' : active ? active.name : '未启用';
  var el = statusFormPreview();
  statusEnlarge.disabled = !el;
  if (statusLiveObserver && box.firstElementChild) statusLiveObserver.unobserve(box.firstElementChild);
  box.replaceChildren();
  if (!el) {
    box.innerHTML = '<div class="auto-hint" style="margin:0;">' + (statusPreviewMode === 'applied' ? '还没有应用中的状态' : '还画不出来：规则和代码里还没写好') + '</div>';
    return;
  }
  box.appendChild(el);
  if (statusLiveObserver) statusLiveObserver.observe(el);
  fitStatusLivePreview();
}
document.getElementById('statusPreviewMode').addEventListener('click', function(e) {
  var b = e.target.closest('button');
  if (!b || !b.dataset.mode) return;
  setStatusPreviewMode(b.dataset.mode);
});
['statusTpl', 'statusFind', 'statusRules', 'statusCss'].forEach(function(id) {
  document.getElementById(id).addEventListener('input', function() { syncStatusRegexForm(); });
});
function importStatusAsPreset(item, name) {
  var preset = { id: setStatusPresetId(), name: importedPresetName(name, statusPresetChoices()), systemStyle: item.systemStyle === true };
  ['fields', 'tpl', 'css', 'find', 'rules'].forEach(function(key) { preset[key] = typeof item[key] === 'string' ? item[key] : ''; });
  statusPresets.push(preset);
  return preset;
}
function showImportedStatusPreset(preset) {
  saveStatusPresets();
  applyStatusPresetToForm(preset);
  paintStatusPresets(preset.id);
  document.getElementById('statusCodeFold').open = true;
}
function statusRegexScripts(obj, out) {
  out = out || [];
  if (Array.isArray(obj)) obj.forEach(function(x) { statusRegexScripts(x, out); });
  else if (obj && typeof obj === 'object') {
    if (typeof obj.findRegex === 'string' && typeof obj.replaceString === 'string') out.push(obj);
    else Object.keys(obj).forEach(function(k) { statusRegexScripts(obj[k], out); });
  }
  return out;
}
document.getElementById('statusImportBtn').addEventListener('click', function() {
  var f = document.getElementById('statusImportFile');
  f.value = '';
  f.click();
});
document.getElementById('statusImportFile').addEventListener('change', function() {
  var file = this.files && this.files[0];
  if (!file) return;
  var draft = csLookParts, tpl = document.getElementById('statusTpl'), original = tpl.value;
  readEditableTextFile(file).then(function(text) {
    if (draft !== csLookParts || csLookView !== 'chat' || tpl.value !== original || !appCharSetting.classList.contains('active')) {
      showToast('当前美化已切换或修改，请重新导入', 'plain');
      return;
    }
    if (!/\.json$/i.test(file.name)) {
      var html = importedCodeText(text, 'html').trim();
      if (/^<(?:!--|!?[a-z][\w:-]*(?:[\s/>]))/i.test(html)) {
        if (statusSideHold && statusPreviewMode !== 'edit') {
          statusSideHold[statusPreviewMode] = statusFieldSnap();
          statusPreviewMode = 'edit';
          statusFieldWrite(statusSideHold.edit);
          statusPaintMode();
        }
        tpl.value = html;
        var htmlPreset = importStatusAsPreset(statusFormPreset(), file.name.replace(/\.[^.]+$/, ''));
        showImportedStatusPreset(htmlPreset);
        showToast('已导入「' + htmlPreset.name + '」并载入编辑', 'success');
        return;
      }
    }
    var data = parseImportedJson(text);
    if (data.app === 'mphone' && data.type === 'status-presets' && Array.isArray(data.items)) {
      var imported = 0, picked = null;
      data.items.forEach(function(item) {
        if (!item || typeof item.name !== 'string' || !item.name.trim()) return;
        var preset = importStatusAsPreset(item, item.name);
        if (!picked) picked = preset;
        imported++;
      });
      if (picked) showImportedStatusPreset(picked);
      showToast('✓ 导入了 ' + imported + ' 个预设' + (picked ? '，已载入正在编辑的样式' : ''), 'success');
      return;
    }
    var list = statusRegexScripts(data);
    // 有好几条时，挑替换成 HTML 的、最长的那条（一般就是状态栏本体）
    var pick = list.filter(function(r) { return /<[a-z]/i.test(r.replaceString); }).sort(function(a, b) { return b.replaceString.length - a.replaceString.length; })[0] || list[0];
    if (!pick) { showToast('✗ 这个文件里没找到酒馆正则', 'error'); return; }
    if (!statusRegexOf(pick.findRegex)) { showToast('✗ 正则写法认不出来', 'error'); return; }
    setStatusPreviewMode('edit');
    document.getElementById('statusOn').checked = true;

    document.getElementById('statusTpl').value = pick.replaceString.trim();
    document.getElementById('statusFind').value = pick.findRegex;
    statusImportName = String(pick.scriptName || '').slice(0, 16);
    paintStatusPresets('');
    // 之前贴的规则留着（重新导入改好的正则时不用再贴）；小手机自己换算出来的那种清掉，换成酒馆的要贴的
    if (/^每次回复的最后另起一行，按下面的格式写你此刻的状态/.test(document.getElementById('statusRules').value)) document.getElementById('statusRules').value = '';
    var regexPreset = importStatusAsPreset(statusFormPreset(), pick.scriptName || file.name.replace(/\.[^.]+$/, ''));
    showImportedStatusPreset(regexPreset);
    showToast('已导入「' + regexPreset.name + '」并载入编辑，可补上配套生成规则', 'success');
  }).catch(function() { showToast('✗ 读不了这个文件，请选状态栏预设、酒馆正则 JSON 或含 HTML 的文档', 'error'); });
});

function renderQuickPop() {
  var char = crQuickChar(), keepTop = crQuickPop.scrollTop;   // 点条目重画后停在原处，不跳回顶上
  crQuickPop.innerHTML = '';
  requestAnimationFrame(function() { crQuickPop.scrollTop = keepTop; });
  if (crQuickOpen === 'api') {
    var api = charApiPreset(char);
    quickItem('跟随全局', getApiCfg().model || '未选择模型', !api, function() { setQuickField('apiPresetName', ''); });
    apiPresets.forEach(function(p) {
      var model = p.model || '未选择模型';
      var temperature = presetApiConfig(p).temp.toFixed(2);
      var item = quickItem(p.name, model + ' · ♥︎ ' + temperature, api === p, function() { setQuickField('apiPresetName', p.name); });
      item.classList.add('cr-qb-model-preset');
      item.querySelector('.cr-qb-item-sub').title = model + ' · 温度 ' + temperature;
    });
    if (!apiPresets.length) crQuickPop.insertAdjacentHTML('beforeend', '<div class="cr-qb-empty">还没有保存的模型预设，可以到主 API 点「另存为」</div>');
  } else if (crQuickOpen === 'preset') {
    quickItem('剧情正则', '导入、编辑和测试', false, function() { closeQuickPop(); openDramaScripts(char); });
    var cur = stPresets[stActivePresetIdx];
    var mine = charOwnPromptPreset(char);
    quickItem('跟随全局', cur ? cur.name : '', !mine, function() { setQuickField('promptPresetName', ''); });
    // 每个预设右边「条目」：展开一条条开关（用户要的：选完预设还能改具体开哪些）；改的是这个预设本身，用它的角色都会跟着变

    var showPresetHint = false;
    stPresets.forEach(function(p) {
      var es = p.entries || [], nOn = es.filter(function(e) { return e.enabled; }).length;
      var it = quickItem(p.name, nOn + ' / ' + es.length + ' 条开着', mine === p, function() { setQuickField('promptPresetName', p.name); });
      it.classList.add('cr-qb-pre-title');
      if (!es.length) return;
      var ex = document.createElement('button');
      ex.className = 'cr-qb-expand';
      ex.textContent = crQbPreOpen[p.name] ? '收起' : '条目';
      ex.setAttribute('aria-expanded', String(!!crQbPreOpen[p.name]));
      ex.addEventListener('click', function(e) {
        e.stopPropagation();
        crQbPreOpen[p.name] = !crQbPreOpen[p.name];
        renderQuickPop();
      });
      it.appendChild(ex);
      if (!crQbPreOpen[p.name]) return;

      showPresetHint = true;
      var body = document.createElement('div');
      body.className = 'cr-qb-pre-body';
      crQuickPop.appendChild(body);
      function itemFor(entry, parent) {
        var item = quickItem(entry.name || '未命名条目', entry.pos === 'after' ? '放在后' : '', !!entry.enabled, function() {
          setStEntriesEnabled([entry], !entry.enabled);
          renderQuickPop();
        }, parent);
        item.classList.add('cr-qb-pre-entry');
      }
      var names = stPresetFolderNames(p);
      names.forEach(function(name) {
        var entries = es.filter(function(entry) { return entry.folder === name; });
        if (!entries.length) return;
        var enabled = entries.filter(function(entry) { return entry.enabled; }).length;
        var all = enabled === entries.length;
        var card = document.createElement('div');
        card.className = 'cr-qb-pre-folder';
        body.appendChild(card);
        function batch(enabled) {
          setStEntriesEnabled(entries, enabled);
          renderQuickPop();
        }
        var folder = quickItem(name, enabled + ' / ' + entries.length, false, function() { batch(!all); }, card);
        folder.classList.add('cr-qb-pre-folder-head');
        var input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = all;
        input.indeterminate = enabled > 0 && !all;
        input.setAttribute('aria-label', '整组开关：' + name);
        input.addEventListener('click', function(e) { e.stopPropagation(); });
        input.addEventListener('change', function() { batch(input.checked); });
        folder.appendChild(input);
        var key = JSON.stringify([p.name, name]);
        var opened = crQbPreFolders.has(key);
        var toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'cr-qb-expand';
        toggle.textContent = opened ? '收起' : '条目';
        toggle.setAttribute('aria-expanded', String(opened));
        toggle.addEventListener('click', function(e) {
          e.stopPropagation();
          if (opened) crQbPreFolders.delete(key); else crQbPreFolders.add(key);
          renderQuickPop();
        });
        folder.appendChild(toggle);
        if (opened) {
          var children = document.createElement('div');
          children.className = 'cr-qb-pre-children';
          card.appendChild(children);
          entries.forEach(function(entry) { itemFor(entry, children); });
        }
      });
      es.filter(function(entry) { return !names.includes(entry.folder); }).forEach(function(entry) { itemFor(entry, body); });
    });
    if (showPresetHint) {
      var hint = document.createElement('div');
      hint.className = 'cr-qb-empty cr-qb-pre-hint';
      hint.textContent = '这些开关会同步到所有使用该预设的角色。';
      crQuickPop.appendChild(hint);
    }
  } else if (crQuickOpen === 'wb') {
    // 世界书可多选：文件夹后面能展开，也能直接全选 / 取消。只换当前窗口（聊天 / 剧情）那栏
    // 系统级条目不在这里关，一直带着
    var groups = wbGroups(), wbDrama = currentCrSubView === 'contacts';
    if (!char.isGroup) quickItem('跟随当前模型', char.wbAutoModel === false ? '已关闭' : '已开启', char.wbAutoModel !== false, function() {
      char.wbAutoModel = char.wbAutoModel === false;
      saveCharList();
      renderQuickBar();
    });
    var wbModel = wbFollowModel(char);
    if (wbDrama && !char.dramaWb) char.dramaWb = { ids: [], folders: [] };
    var setWb = function(folders, ids) {
      if (wbDrama) { char.dramaWb.folders = folders; char.dramaWb.ids = ids; } else { char.worldbookFolders = folders; char.worldbookIds = ids; }
      saveCharList();
      renderQuickBar();
    };
    groups.forEach(function(g) {
      var cur = charWbOf(char, wbDrama), fOn = cur.folders.indexOf(g.id) >= 0;
      var pick = g.entries.filter(function(e) { return !e.system; });
      var gIds = pick.map(function(e) { return e.id; });
      var nOn = fOn ? gIds.length : gIds.filter(function(id) { return cur.ids.indexOf(id) >= 0; }).length;
      var allOn = !!gIds.length && (fOn || nOn === gIds.length);
      var opened = !!crQbWbOpen[g.id];
      var it = quickItem(g.name, !gIds.length ? '' : (nOn && !allOn ? nOn + '/' + gIds.length : gIds.length + ' 条'), allOn, function() {
        crQbWbOpen[g.id] = !crQbWbOpen[g.id]; renderQuickPop();
      });
      it.classList.add('cr-qb-wb-folder');
      if (nOn && !allOn) it.classList.add('part');
      if (gIds.length) {
        var arrow = document.createElement('span');
        arrow.className = 'cr-qb-wb-chevron';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = opened ? '▾' : '▸';
        it.insertBefore(arrow, it.firstChild);
        it.setAttribute('aria-expanded', String(opened));
        var allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.className = 'cr-qb-expand' + (allOn ? ' on' : '');
        allBtn.textContent = allOn ? '全部关闭' : '全部打开';
        allBtn.title = '批量修改手动关联';
        allBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          var now = charWbOf(char, wbDrama);
          var others = now.ids.filter(function(id) { return gIds.indexOf(id) < 0; });
          var folders = now.folders.filter(function(id) { return id !== g.id; });
          setWb(allOn ? folders : folders.concat([g.id]), others);
          renderQuickPop();
        });
        it.appendChild(allBtn);
      }
      if (!opened || !gIds.length) return;
      pick.forEach(function(en) {
        var on = fOn || cur.ids.indexOf(en.id) >= 0;
        var auto = wbFollowsModel(en, wbModel);
        var sub = quickItem(en.name || '未命名', auto ? (on ? '手动＋跟随模型' : '跟随模型') : (en.keywords ? '关键词' : ''), on, function() {
          var now = charWbOf(char, wbDrama);
          var folderOn = now.folders.indexOf(g.id) >= 0;
          if (folderOn) setWb(now.folders.filter(function(id) { return id !== g.id; }), now.ids.concat(gIds.filter(function(id) { return id !== en.id; })));
          else setWb(now.folders, on ? now.ids.filter(function(id) { return id !== en.id; }) : now.ids.concat([en.id]));
          renderQuickPop();
        });
        sub.classList.add('cr-qb-sub');
      });
    });
    if (!groups.length) crQuickPop.insertAdjacentHTML('beforeend', '<div class="cr-qb-empty">还没有世界书</div>');
  } else if (crQuickOpen === 'cot') {
    // 思维链：这个角色单独选，或者跟着 Prompt 页的全局设置
    var own = char.cotMode && cotValid(char.cotMode) ? char.cotMode : '';
    quickItem('跟随全局', cotName(cotModeNow()), !own, function() { setQuickField('cotMode', ''); });
    [['off', '模型自带的思考也尽量关掉，回得最快'], ['native', '模型有自己的思考就用，没有就直接回']].concat(cotList().map(function(c) { return [c.id, c.builtin ? c.desc : '自己写的思维链']; })).forEach(function(o) {
      quickItem(cotName(o[0]), o[1], own === o[0], function() { setQuickField('cotMode', o[0]); });
    });
    // 显示 / 隐藏思考（用户要的：在这里就能开关，和 Prompt 页「在聊天里显示思考」是同一个）
    var showT = document.getElementById('cotShowToggle');
    var tg = quickItem('在聊天里显示思考', showT.checked ? '开着' : '关着', showT.checked, function() {
      showT.checked = !showT.checked;
      showT.dispatchEvent(new Event('change'));
      renderQuickPop();
    });
    tg.classList.add('cr-qb-toggle');
  }
}

crQuickBar.querySelectorAll('.cr-qb-chip').forEach(function(chip) {
  chip.addEventListener('click', function(e) {
    e.stopPropagation();
    var k = chip.dataset.qb;
    if (crQuickOpen === k) { closeQuickPop(); return; }
    closeQuickPop();
    crQuickOpen = k;
    chip.classList.add('open');
    crQuickPop.scrollTop = 0;
    // 拓展栏在顶栏里（仿siya）时它很窄：弹层照聊天室的宽度摆，左右各留 12px
    if (appChatRoom.classList.contains('cr-qb-in-nav')) {
      var rr = appChatRoom.getBoundingClientRect(), qr = crQuickBar.getBoundingClientRect();
      crQuickPop.style.left = (rr.left + 12 - qr.left) + 'px'; crQuickPop.style.right = 'auto'; crQuickPop.style.width = (rr.width - 24) + 'px';
    } else { crQuickPop.style.left = ''; crQuickPop.style.right = ''; crQuickPop.style.width = ''; }
    renderQuickPop();
    crQuickPop.classList.add('open');
  });
});
crQuickPop.addEventListener('click', function(e) { e.stopPropagation(); });
document.addEventListener('click', function() { if (crQuickOpen) closeQuickPop(); });
