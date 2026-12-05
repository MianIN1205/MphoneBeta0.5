// 眠花糖机 — CSS 预设和聊天美化的单个 CSS 文件导入 / 导出

// =============================================
// CSS 预设：mphone_css_presets = [{ id, name, css }]，几个 CSS 框共用；框上面一个预设抽屉（js/core/utils.js 的 mountPresetDrawer），点开选一个填进框里，右边保存 / 删除
// =============================================
var cssPresets = mphoneStore.load('mphone_css_presets', []) || [];
var cssPresetBoxes = [];
function saveCssPresets() { mphoneStore.save('mphone_css_presets', cssPresets); cssPresetBoxes.forEach(function(b) { b.refresh(); }); }
function mountCssPresets(textareaId, onApply) {
  var ta = document.getElementById(textareaId);
  var box = mountPresetDrawer(ta.previousElementSibling, {
    list: function() { return cssPresets; },
    apply: function(p) { ta.value = p.css; ta.dispatchEvent(new Event('input', { bubbles: true })); if (onApply) onApply(); },
    save: function(n) { if (!ta.value.trim()) { showToast('框里还是空的', 'error'); return false; } cssPresets = cssPresets.filter(function(x) { return x.name !== n; }).concat([{ id: 'cp' + Date.now().toString(36), name: n, css: ta.value }]); saveCssPresets(); },
    del: function(p) { cssPresets = cssPresets.filter(function(x) { return x.id !== p.id; }); saveCssPresets(); },
    match: function() { return ta.value.trim() ? cssPresets.filter(function(x) { return x.css === ta.value; })[0] || null : null; },
    share: textareaId !== 'customCssInput' ? { type: 'css-presets', file: 'CSS 预设', items: function() { return cssPresets; },
      add: function(list) { var n = 0; list.forEach(function(p) { if (!p || !p.name || typeof p.css !== 'string') return; cssPresets = cssPresets.filter(function(x) { return x.name !== p.name; }).concat([{ id: 'cp' + Date.now().toString(36) + n, name: p.name, css: p.css }]); n++; }); saveCssPresets(); return n; } } : null
  });
  cssPresetBoxes.push(box);
  ta.addEventListener('input', box.refresh);   // 框里的字和哪个预设一样，抽屉上就写哪个
  box.classList.add('css-window-presets');
  addCssFileButton(box, '导入', function() { importCssInto(ta); });
  return box;
}
var customCssPresetBox = mountCssPresets('customCssInput');
mountCssPresets('globalCssInput', function() { document.getElementById('globalCssApplyBtn').click(); });

function cssFromLookFile(file, text, view) {
  if (/\.(txt|docx|md|css)$/i.test(file.name) && !/^\s*\{/.test(text)) return importedCodeText(text, 'css');
  var data = parseImportedJson(text);
  if (data.app === 'mphone' && data.type === 'look') return data[view]?.customCss;
  if (data.app === 'mphone' && data.type === 'css-presets' && Array.isArray(data.items) && data.items.length === 1) return data.items[0]?.css;
}

function importCssInto(ta) {
  var screen = ta.closest('.app-screen');
  var draft = screen.id === 'appCharSetting' ? csLookParts : screen.id === 'appGroupSetting' ? grpEdit : null;
  var roleView = ta.id === 'customCssInput', view = roleView ? csLookView : ta.id === 'grpDramaCss' ? 'drama' : ta.id === 'grpCss' ? 'chat' : '';
  var originalCss = ta.value;
  pickFile('.css,.txt,.md,.docx,.json,text/css,text/plain,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document', function(file) {
    readEditableTextFile(file).then(function(text) {
      var css = cssFromLookFile(file, text, view);
      if (typeof css !== 'string' || !css.trim()) throw new Error('文件没有可导入的 CSS');
      if (!screen.classList.contains('active') || (roleView && (view !== csLookView || draft !== csLookParts)) ||
        (screen.id === 'appGroupSetting' && draft !== grpEdit) || originalCss !== ta.value) {
        showToast('当前美化已切换或修改，请重新导入', 'plain');
        return;
      }
      ta.value = css;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      showToast(ta.id === 'globalCssInput' ? '已载入 CSS，点「应用并保存」生效' : '已载入 CSS，保存后生效', 'success');
    }).catch(function() { showToast('没读到可导入的单份 CSS，请检查文档内容', 'error'); });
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
  var hit = cssPresets.filter(function(x) { return x.css === customCssInput.value; })[0];
  var role = document.getElementById('charAlias').value.trim() || document.getElementById('charName').value.trim() || '角色';
  var view = csLookView === 'drama' ? '剧情' : '聊天';
  var title = (hit && hit.name) || (role + '-' + view);
  mphoneExportFile('css-presets', { items: [{ name: title, css: customCssInput.value }] }, title);
});
