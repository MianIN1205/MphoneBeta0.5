// 眠花糖机 — CSS 预设和聊天美化的单个 CSS 文件导入 / 导出

// =============================================
// CSS 预设：mphone_css_presets = [{ id, name, css }]，几个 CSS 框共用；框上面一个预设抽屉（js/core/utils.js 的 mountPresetDrawer），点开选一个填进框里，右边保存 / 删除
// =============================================
var cssPresets = mphoneStore.load('mphone_css_presets', []) || [];
var cssPresetBoxes = [];
function saveCssPresets() { mphoneStore.save('mphone_css_presets', cssPresets); cssPresetBoxes.forEach(function(b) { b.refresh(); }); }
function putCssPreset(name, css, action, overwrite) {
  var existing = cssPresets.find(function(p) { return p.name === name; });
  if (existing && !overwrite) { showToast('已有同名预设，请换个名字', 'plain'); return false; }
  var p = { id: existing ? existing.id : 'cp' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), name: name, css: css };
  if (action && action.type === 'set_css') p.action = assistantDraftData(action);
  cssPresets = existing ? cssPresets.map(function(old) { return old === existing ? p : old; }) : cssPresets.concat(p);
  saveCssPresets();
  return p;
}
function mountCssPresets(textareaId) {
  var ta = document.getElementById(textareaId), imported = null;
  function editCss(css) { ta.value = css; ta.dispatchEvent(new Event('input', { bubbles: true })); }
  var box = mountPresetDrawer(ta.previousElementSibling, {
    list: function() { return cssPresets; },
    apply: function(p) { editCss(p.css); },
    empty: function() { editCss(''); },
    save: function(n) { if (!ta.value.trim()) { showToast('框里还是空的', 'error'); return false; } return putCssPreset(n, ta.value, null, true); },
    del: function(p) { cssPresets = cssPresets.filter(function(x) { return x.id !== p.id; }); saveCssPresets(); },
    match: function() { return ta.value.trim() ? cssPresets.filter(function(x) { return x.css === ta.value; })[0] || null : null; },
    share: textareaId !== 'customCssInput' ? { type: 'css-presets', file: 'CSS 预设', items: function() { return cssPresets; },
      add: function(list) {
        imported = null;
        var count = 0;
        list.forEach(function(p) {
          if (!p || typeof p.name !== 'string' || !p.name.trim() || typeof p.css !== 'string') return;
          var saved = putCssPreset(importedPresetName(p.name, cssPresets), p.css, p.action, false);
          if (!imported) imported = saved;
          count++;
        });
        return count;
      },
      editImported: function() { if (imported) editCss(imported.css); } } : null
  });
  cssPresetBoxes.push(box);
  ta.addEventListener('input', box.refresh);   // 框里的字和哪个预设一样，抽屉上就写哪个
  box.classList.add('css-window-presets');
  addCssFileButton(box, '另存为', function() {
    if (!ta.value.trim()) { showToast('框里还是空的', 'error'); return; }
    askName('另存为 CSS 预设', '', function(name) {
      name = name.trim().slice(0,16);
      if (putCssPreset(name, ta.value, null, false)) showToast('✓ 已另存预设', 'success');
    });
  });
  addCssFileButton(box, '导入', function() { importCssInto(ta); });
  return box;
}
var customCssPresetBox = mountCssPresets('customCssInput');
mountCssPresets('globalCssInput');
mountCssPresets('lookAreaCssInput');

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
  var originalCss = ta.value, area = ta.id === 'lookAreaCssInput' ? lookAreaSelect.value : '';
  pickFile('.css,.txt,.md,.docx,.json,text/css,text/plain,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document', function(file) {
    readEditableTextFile(file).then(function(text) {
      var items = cssPresetsFromLookFile(file, text, view).filter(function(p) { return p && typeof p.css === 'string' && (p.css.trim() || p.action?.type === 'set_css'); });
      if (!items.length) throw new Error('文件没有可导入的 CSS 预设');
      if (!screen.classList.contains('active') || (roleView && (view !== csLookView || draft !== csLookParts)) ||
        (screen.id === 'appGroupSetting' && draft !== grpEdit) || (area && area !== lookAreaSelect.value) || originalCss !== ta.value) {
        showToast('当前美化已切换或修改，请重新导入', 'plain');
        return;
      }
      var imported = items.map(function(p) {
        var name = importedPresetName(p.name || file.name.replace(/\.[^.]+$/, ''), cssPresets);
        return putCssPreset(name, p.css, p.action, false);
      });
      ta.value = imported[0].css;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      showToast('已导入 ' + imported.length + ' 个预设，已载入「' + imported[0].name + '」进行编辑', 'success');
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
  var hit = cssPresets.filter(function(x) { return x.css === customCssInput.value; })[0];
  var role = document.getElementById('charAlias').value.trim() || document.getElementById('charName').value.trim() || '角色';
  var view = csLookView === 'drama' ? '剧情' : '聊天';
  var title = (hit && hit.name) || (role + '-' + view);
  mphoneExportFile('css-presets', { items: [{ name: title, css: customCssInput.value }] }, title);
});
