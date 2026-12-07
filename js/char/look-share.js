// 眠花糖机 — CSS 预设和聊天美化的单个 CSS 文件导入 / 导出

// =============================================
// CSS 预设按 scope 和名称区分；旧卡片可通过 action 推断原始分区。
// =============================================
var cssPresets = mphoneStore.load('mphone_css_presets', []) || [];
var cssPresetBoxes = new Map();
function refreshCssPresetEditor(id) { cssPresetBoxes.get(id)?.refresh(); }
function cssPresetScopeFromAction(action) {
  if (action?.type !== 'set_css') return '';
  if (isLookArea(action.target)) return action.target;
  if (!action.target || action.target === 'global') return 'global';
  return action.view === 'drama' || action.target === 'sample-drama' ? 'window-drama' : 'window-chat';
}
function cssPresetScope(preset) {
  var scope = preset.scope;
  if (scope === 'global' || scope === 'window-chat' || scope === 'window-drama' || isLookArea(scope)) return scope;
  return cssPresetScopeFromAction(preset.action) || 'legacy';
}
function cssPresetScopeLabel(scope) {
  return LOOK_AREA_LABELS[scope] || ({ global: '全局美化', 'window-chat': '聊天美化', 'window-drama': '剧情美化', legacy: '旧预设' })[scope];
}
function cssEditorPresetScope(id) {
  if (id === 'globalCssInput') return 'global';
  if (id === 'lookAreaCssInput') return lookAreaSelect.value;
  return id === 'grpDramaCss' || (id === 'customCssInput' && csLookView === 'drama') ? 'window-drama' : 'window-chat';
}
function cssPresetsInScope(scope) {
  return cssPresets.filter(function(p) { return cssPresetScope(p) === scope; });
}
function saveCssPresets() { mphoneStore.save('mphone_css_presets', cssPresets); cssPresetBoxes.forEach(function(b) { b.refresh(); }); }
function putCssPreset(name, css, action, overwrite, scope) {
  scope = scope || cssPresetScopeFromAction(action);
  if (!scope || !name) return false;
  var existing = cssPresetsInScope(scope).find(function(p) { return p.name === name; });
  if (existing && !overwrite) { showToast('此分区已有同名预设，请换个名字', 'plain'); return false; }
  var p = { id: existing ? existing.id : 'cp' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), name: name, css: css, scope: scope };
  if (action?.type === 'set_css') p.action = assistantDraftData(action);
  cssPresets = existing ? cssPresets.map(function(old) { return old === existing ? p : old; }) : cssPresets.concat(p);
  saveCssPresets();
  return p;
}
function mountCssPresets(textareaId) {
  var ta = document.getElementById(textareaId);
  function scope() { return cssEditorPresetScope(textareaId); }
  function presets() { return cssPresetsInScope(scope()); }
  function editCss(css) { ta.value = css; ta.dispatchEvent(new Event('input', { bubbles: true })); }
  var box = mountPresetDrawer(ta.previousElementSibling, {
    list: presets,
    legacy: function() { return cssPresetsInScope('legacy'); },
    apply: function(p) { editCss(p.css); },
    empty: function() { editCss(''); },
    save: function(n) {
      if (!ta.value.trim()) { showToast('框里还是空的', 'error'); return false; }
      return putCssPreset(n.trim(), ta.value, null, true, scope());
    },
    del: function(p) { cssPresets = cssPresets.filter(function(x) { return x.id !== p.id; }); saveCssPresets(); },
    match: function() { return ta.value.trim() ? presets().find(function(x) { return x.css === ta.value; }) || null : null; },
    share: textareaId !== 'customCssInput' ? {
      type: 'css-presets', file: 'CSS 预设', items: function() {
        return presets().map(function(p) { return Object.assign({}, p, { scope: scope() }); });
      },
      importFile: function() { importCssInto(ta); }
    } : null
  });
  cssPresetBoxes.set(textareaId, box);
  ta.addEventListener('input', box.refresh);
  box.classList.add('css-window-presets');
  addCssFileButton(box, '另存为', function() {
    if (!ta.value.trim()) { showToast('框里还是空的', 'error'); return; }
    var currentScope = scope(), css = ta.value;
    askName('另存为「' + cssPresetScopeLabel(currentScope) + '」预设', '', function(name) {
      if (putCssPreset(name.trim().slice(0,16), css, null, false, currentScope)) showToast('✓ 已另存预设', 'success');
    });
  });
  addCssFileButton(box, '导入', function() { importCssInto(ta); });
  return box;
}
var customCssPresetBox = mountCssPresets('customCssInput');
mountCssPresets('globalCssInput');
mountCssPresets('lookAreaCssInput');

function importCssPresetItems(items, currentScope, fallbackName) {
  return items.map(function(p) {
    var scope = cssPresetScope(p);
    if (scope === 'legacy') scope = currentScope;
    var name = importedPresetName(p.name || fallbackName, cssPresetsInScope(scope));
    return putCssPreset(name, p.css, p.action, false, scope);
  }).filter(Boolean);
}

function cssPresetsFromLookFile(file, text, view) {
  var name = file.name.replace(/\.[^.]+$/, '');
  if (/\.(txt|docx|md|css)$/i.test(file.name) && !/^\s*\{/.test(text)) return [{ name: name, css: importedCodeText(text, 'css') }];
  var data = parseImportedJson(text);
  if (data.app === 'mphone' && data.type === 'look') return [{ name: data.name || name, css: data[view]?.customCss }];
  if (data.app === 'mphone' && data.type === 'css-presets' && Array.isArray(data.items)) return data.items;
  return [];
}

function importCssInto(ta) {
  var screen = ta.closest('.app-screen');
  var draft = screen.id === 'appCharSetting' ? csLookParts : screen.id === 'appGroupSetting' ? grpEdit : null;
  var roleView = ta.id === 'customCssInput', view = roleView ? csLookView : ta.id === 'grpDramaCss' ? 'drama' : ta.id === 'grpCss' ? 'chat' : '';
  var originalCss = ta.value, currentScope = cssEditorPresetScope(ta.id), area = ta.id === 'lookAreaCssInput' ? lookAreaSelect.value : '';
  pickFile('.css,.txt,.md,.docx,.json,text/css,text/plain,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document', function(file) {
    readEditableTextFile(file).then(function(text) {
      var items = cssPresetsFromLookFile(file, text, view).filter(function(p) { return p && typeof p.css === 'string' && (p.css.trim() || p.action?.type === 'set_css'); });
      if (!items.length) throw new Error('文件没有可导入的 CSS 预设');
      if (!screen.classList.contains('active') || (roleView && (view !== csLookView || draft !== csLookParts)) ||
        (screen.id === 'appGroupSetting' && draft !== grpEdit) || (area && area !== lookAreaSelect.value) || originalCss !== ta.value) {
        showToast('当前美化已切换或修改，请重新导入', 'plain');
        return;
      }
      var imported = importCssPresetItems(items, currentScope, file.name.replace(/\\.[^.]+$/, ''));
      var current = imported.find(function(p) { return p.scope === currentScope; });
      if (current) {
        ta.value = current.css;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        showToast('已导入 ' + imported.length + ' 个预设，已载入「' + current.name + '」进行编辑', 'success');
      } else {
        showToast('已导入至对应分区：' + Array.from(new Set(imported.map(function(p) { return cssPresetScopeLabel(p.scope); }))).join('、'), 'success');
      }
    }).catch(function() { showToast('没读到可导入的 CSS 或预设，请检查文件内容', 'error'); });
  });
}

function addCssFileButton(box, label, run) {
  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'pd-btn';
  button.textContent = label;
  button.addEventListener('click', run);
  box.querySelector('.pd-bar').appendChild(button);
}
addCssFileButton(customCssPresetBox, '导出', function() {
  if (!customCssInput.value.trim()) { showExportResult(false, '当前窗口还没有 CSS。'); return; }
  var scope = cssEditorPresetScope('customCssInput');
  var hit = cssPresetsInScope(scope).find(function(x) { return x.css === customCssInput.value; });
  var role = document.getElementById('charAlias').value.trim() || document.getElementById('charName').value.trim() || '角色';
  var view = csLookView === 'drama' ? '剧情' : '聊天';
  var title = (hit && hit.name) || (role + '-' + view);
  mphoneExportFile('css-presets', { items: [{ name: title, css: customCssInput.value, scope: scope }] }, title);
});
