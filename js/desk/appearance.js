// 眠花糖机 — 外观：手机边框 / 全屏、状态栏开关和自定义文字、字体、字号、全局 CSS、系统顶栏颜色

// =============================================
// 外观界面 — 手机边框 / 全屏模式 互斥切换
// =============================================
const wpPreview       = document.getElementById('wpPreview');
const wpBtnFrame      = document.getElementById('wpBtnFrame');
const wpBtnFullscreen = document.getElementById('wpBtnFullscreen');

function applyMphoneLayout(fullscreen) {
  wpBtnFrame.classList.toggle('active', !fullscreen);
  wpBtnFullscreen.classList.toggle('active', fullscreen);
  wpPreview.classList.toggle('has-border', !fullscreen);
  document.querySelector('.phone').classList.toggle('fullscreen', fullscreen);
  document.body.classList.toggle('phone-fullscreen', fullscreen);
}

function chooseMphoneLayout(fullscreen) {
  mphoneLayoutChoice = fullscreen ? 'full' : 'frame';
  try { mphoneLocal.setItem(mphoneLayoutKey, mphoneLayoutChoice); } catch (_) {}
  // 继续写入旧版认识的设置，便于完整备份导回 0.1。
  mphoneStore.save('mphone_fullscreen', fullscreen);
  applyMphoneLayout(fullscreen);
}

wpBtnFrame.addEventListener('click', function() { chooseMphoneLayout(false); });
wpBtnFullscreen.addEventListener('click', function() { chooseMphoneLayout(true); });
applyMphoneLayout(mphoneUsesFullscreen());
function syncDefaultMphoneLayout() {
  if (mphoneLayoutChoice === null) applyMphoneLayout(mphoneUsesFullscreen());
}
if (mphoneFullViewport.addEventListener) mphoneFullViewport.addEventListener('change', syncDefaultMphoneLayout);
else mphoneFullViewport.addListener(syncDefaultMphoneLayout);

var phoneScaleSlider = document.getElementById('phoneScale');
var phoneScaleValue = document.getElementById('phoneScaleValue');
function applyPhoneScale(value) {
  var scale = Math.min(110, Math.max(90, Math.round((Number(value) || 100) / 5) * 5));
  document.querySelector('.phone').style.setProperty('--phone-ui-scale', scale / 100);
  phoneScaleSlider.value = scale;
  phoneScaleValue.textContent = scale + '%';
}
applyPhoneScale(mphoneStore.load('mphone_ui_scale', 100));
phoneScaleSlider.addEventListener('input', function() { phoneScaleValue.textContent = this.value + '%'; });
phoneScaleSlider.addEventListener('change', function() {
  applyPhoneScale(this.value);
  mphoneStore.save('mphone_ui_scale', Number(this.value));
});

// 聊天和剧情共用「请求回复」按钮的图标。
var replyButtonEmoji = '❄️';
(function() {
  var options = [
    ['❄️', '雪花（默认）'], ['✨', '闪光'], ['💎', '宝石'], ['🫧', '泡泡'], ['🎐', '风铃'], ['🎏', '鲤鱼旗'],
    ['💕', '双心'], ['❤️', '红心'], ['💙', '蓝心'], ['🌼', '小花'], ['🧸️', '小熊'], ['🤖', '机器人'],
    ['🍥', '鱼板'], ['🍰', '蛋糕'], ['🍩', '甜甜圈'], ['🍎', '苹果'], ['🫐', '蓝莓'], ['💊', '胶囊']
  ];
  var saved = mphoneStore.load('mphone_reply_emoji', replyButtonEmoji);
  var current = options.find(function(option) { return option[0] === (saved === '🧸' ? '🧸️' : saved); }) || options[0];
  var preview = document.getElementById('replyEmojiCurrent');
  var change = document.getElementById('replyEmojiChange');
  var group = document.getElementById('replyEmojiOptions');
  function paintCurrent(option) {
    replyButtonEmoji = option[0];
    preview.textContent = option[0];
    preview.setAttribute('aria-label', option[1]);
    preview.title = option[1];
  }
  function setOpen(open) {
    group.hidden = !open;
    change.setAttribute('aria-expanded', String(open));
    change.textContent = open ? '收起' : '更换';
  }
  paintCurrent(current);
  change.addEventListener('click', function() { setOpen(group.hidden); });
  document.getElementById('backAppearance').addEventListener('click', function() { setOpen(false); });
  options.forEach(function(option) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'reply-emoji-option';
    button.textContent = option[0];
    button.title = option[1];
    button.setAttribute('aria-label', option[1]);
    button.setAttribute('aria-pressed', String(option[0] === replyButtonEmoji));
    button.addEventListener('click', function() {
      group.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      paintCurrent(option);
      mphoneStore.save('mphone_reply_emoji', replyButtonEmoji);
      syncGenBtn();
      setOpen(false);
      change.focus();
    });
    group.appendChild(button);
  });
})();

// =============================================
// 外观界面 — 状态栏 Toggle & 自定义文字
// =============================================
var statusBar       = document.getElementById('statusBar');
var toggleStatusBar = document.getElementById('toggleStatusBar');
var sbCustomText    = document.getElementById('sbCustomText');
var sbSaveBtn       = document.getElementById('sbSaveBtn');
var sbSaveHint      = document.getElementById('sbSaveHint');
var statusCustom    = document.getElementById('statusCustomText');

// 自定义文字先预览，点对号才持久化
var savedCustomText = '';
var sbSaveInstruction = sbSaveHint.textContent;

// Toggle：控制状态栏显示 / 隐藏
toggleStatusBar.addEventListener('change', function() {
  statusBar.style.display = this.checked ? 'flex' : 'none';
  document.querySelector('.phone').classList.toggle('no-statusbar', !this.checked);
});

// 输入框实时预览（未保存，仅实时显示）
sbCustomText.addEventListener('input', function() {
  statusCustom.textContent = this.value;
  sbSaveHint.textContent = this.value === savedCustomText ? sbSaveInstruction : '尚未保存，点 ✓ 保留。';
});

// 保存按钮：将当前输入持久化
sbSaveBtn.addEventListener('click', function() {
  savedCustomText = sbCustomText.value;
  statusCustom.textContent = savedCustomText;
  sbSaveHint.textContent = '正在保存…';
  // 按钮小动画反馈
  sbSaveBtn.style.transform = 'scale(0.88)';
  setTimeout(function() { sbSaveBtn.style.transform = ''; }, 160);
});

// 关闭外观界面时，若未点保存则还原到已保存的文字
backAppearance.addEventListener('click', function() {
  appAppearance.classList.remove('active');
  sbCustomText.value = savedCustomText;
  statusCustom.textContent = savedCustomText;
  sbSaveHint.textContent = sbSaveInstruction;
});

// =============================================
// 外观界面 — 字体卡片
// =============================================
var fontInput     = document.getElementById('fontInput');
var fontApplyBtn  = document.getElementById('fontApplyBtn');
var fontPresetBtn = document.getElementById('fontPresetBtn');
var fpLine1       = document.getElementById('fpLine1');
var fpLine2       = document.getElementById('fpLine2');
var fpLine3       = document.getElementById('fpLine3');
var phoneEl       = document.querySelector('.phone');
var customFontStyleEl = null;
var customFontLinkEl  = null;

// 实时预览：输入时更新虚线框内三行文字的字体
fontInput.addEventListener('input', function() {
  var val = this.value.trim();
});

// ✓ 应用：将字体应用到整个手机界面
fontApplyBtn.addEventListener('click', function() {
  var val = fontInput.value.trim();

  // 清除之前注入的字体资源
  if (customFontStyleEl && customFontStyleEl.parentNode) {
    customFontStyleEl.parentNode.removeChild(customFontStyleEl);
    customFontStyleEl = null;
  }
  if (customFontLinkEl && customFontLinkEl.parentNode) {
    customFontLinkEl.parentNode.removeChild(customFontLinkEl);
    customFontLinkEl = null;
  }

  if (!val) {
    // 空：恢复默认字体
    phoneEl.style.fontFamily = '';

  } else if (val.indexOf('@font-face') !== -1 || /^@import/i.test(val)) {
    // ① 原始 CSS 代码（含 @font-face 或 @import）→ 直接注入 <style>
    customFontStyleEl = document.createElement('style');
    customFontStyleEl.textContent = val;
    document.head.appendChild(customFontStyleEl);
    // 检查是否已包含选择器级别的 font-family 应用规则（如 body { font-family: ... }）
    // 若有，则不设置内联样式，让 CSS 层叠自然生效
    // 若只有 @font-face / @import，则提取字体名并设置到 .phone
    var hasApplicationRule = /\{[^}]*font-family[^}]*\}/i.test(val);
    if (!hasApplicationRule) {
      var ffMatch = val.match(/font-family\s*:\s*['"]?([^;'"]+)['"]?/i);
      if (ffMatch) {
        phoneEl.style.fontFamily = '"' + ffMatch[1].trim() + '", system-ui, sans-serif';
      }
    } else {
      phoneEl.style.fontFamily = '';
    }

  } else if (/^https?:\/\//i.test(val) && (/\.css(\?|$)/i.test(val) || /fonts\.(googleapis|bunny|adobe)\.com/i.test(val) || /css/i.test(val))) {
    // ② CSS URL（Google Fonts 等）→ 注入 <link rel="stylesheet">
    customFontLinkEl = document.createElement('link');
    customFontLinkEl.rel = 'stylesheet';
    customFontLinkEl.href = val;
    document.head.appendChild(customFontLinkEl);
    // 尝试从 URL 参数中提取字体名（Google Fonts 格式）
    var familyMatch = val.match(/[?&]family=([^&:]+)/i);
    if (familyMatch) {
      var familyName = decodeURIComponent(familyMatch[1].replace(/\+/g, ' '));
      phoneEl.style.fontFamily = '"' + familyName + '", system-ui, sans-serif';
    }

  } else if (/^https?:\/\//i.test(val)) {
    // ③ 字体文件直链（.woff2 / .ttf / .otf 等）→ 生成 @font-face
    customFontStyleEl = document.createElement('style');
    customFontStyleEl.textContent =
      '@font-face { font-family: "MphoneCustomFont"; src: url("' + val + '"); }';
    document.head.appendChild(customFontStyleEl);
    phoneEl.style.fontFamily = '"MphoneCustomFont", system-ui, sans-serif';
  }

  // 动画反馈
  fontApplyBtn.style.transform = 'scale(0.88)';
  setTimeout(function() { fontApplyBtn.style.transform = ''; }, 160);
});

// 💾 存为预设：复用现有预设弹窗
fontPresetBtn.addEventListener('click', function(e) {
  e.stopPropagation();
  if (!fontInput.value.trim()) { shakeEl(fontInput); return; }
  presetModalMode = 'font';
  document.querySelector('#presetModal .modal-title').textContent = '备注名称';
  presetNameInput.value = '';
  presetModal.classList.add('open');
});

// =============================================
// 外观界面 — 字体大小滑条
// =============================================
var fontSizeSlider  = document.getElementById('fontSizeSlider');
var fontSizePxLabel = document.getElementById('fontSizePxLabel');
var fontScaleStyleEl = null;

// 基准字号映射表（选择器 → 原始 px）
var fontSizeBaseMap = [
  ['.status-time', 15],
  ['.clock-display', 21],
  ['.date-display', 12],
  ['.signature', 12.5],
  ['.dock-label', 10.5],
  ['.dock-icon', 25],
  ['.settings-title', 17],
  ['.section-label', 11],
  ['.field-label', 11],
  ['.field-input', 14],
  ['.field-password-row input', 14],
  ['.model-select-name', 14],
  ['.model-popup-item', 14],
  ['.temp-label', 12],
  ['.temp-value-display', 12],
  ['.action-btn', 15],
  ['.row-label', 15],
  ['.modal-title', 16],
  ['.modal-input', 14],
  ['.modal-btn', 15],
  ['.font-input', 13],
  ['.font-size-px-label', 11],
  ['.font-preview-line', 13],
  ['.status-custom-text', 11],
  ['.sb-row-label', 15],
  ['.sb-custom-label', 11],
  ['.sb-input', 14],
  ['.chat-tab-label', 10],
  ['.chat-room-main-title', 16],
  ['.chat-room-sub-title', 11],
  ['.cr-input', 14],
  ['.cr-emoji-btn', 18],
  ['.book-label', 10],
  ['.bookshelf-empty-hint', 11],
  ['.notes-popup-item', 14],
  ['.notes-del-cancel-btn', 12],
  ['.contact-card-alias', 15],
  ['.contact-card-name', 12],
  ['.persona-title-sm', 12],
  ['.persona-title', 15],
  ['.persona-subtitle', 10],
  ['.persona-textarea', 13],
  ['.wb-title', 15],
  ['.wb-subtitle', 10],
  ['.wb-count', 12],
  ['.char-field-row .char-field-label', 12],
  ['.char-field-row .field-input', 13],
  ['.save-nav-btn', 15],
  ['.char-role-tag', 7],
  ['.chat-char-card-name', 15],
  ['.chat-char-card-last', 12],
  ['.chat-bg-upload-btn', 12],
  ['.bubble-section-label', 11],
  ['.bubble-opacity-label', 12],
  ['.bubble-opacity-value', 12],
  ['.bubble-effect-chip', 12],
  ['.custom-css-textarea', 11],
  ['.custom-css-apply-btn', 13],
  ['.char-action-btn', 14],
  ['.prompt-tab', 11],
  ['.prompt-section-label', 10],
  ['.prompt-textarea', 13],
  ['.prompt-entry-text', 12],
  ['.prompt-add-btn', 13],
  ['.pf-entry-card-name', 13],
  ['.pf-entry-card-sub', 11],
  ['.pf-detail-title', 13],
  ['.pf-back-btn', 13],
  ['.pf-field-label', 10],
  ['.pf-text-input', 13],
  ['.pf-textarea', 13],
  ['.pf-radio-btn', 12],
  ['.pf-save-btn', 14],
  ['.pf-del-btn', 14],
  ['.settings-subnav-item', 12],
  ['.st-preset-select-name', 13],
  ['.st-preset-popup-item', 12],
  ['.st-entry-title', 13],
  ['.st-entry-preview', 11],
  ['.cot-switch-title', 13],
  ['.cot-switch-desc', 10],
  ['.new-chat-char-alias', 14],
  ['.new-chat-char-name', 11],
  ['.new-chat-btn', 15],
  ['.new-chat-modal-title', 15],
  ['.bv-page-num', 11],
  ['.img-picker-title', 15],
  ['.img-picker-section-label', 11],
  ['.img-picker-url-input', 13],
  ['.img-picker-url-confirm', 13],
  ['.img-picker-local-btn', 14],
  ['.img-picker-cancel', 14],
  ['.prompt-tab-del-popup-item', 13],
  ['.book-new-title', 15],
  ['.book-new-input', 13],
  ['.book-cover-btn', 11],
  ['.book-upload-sub-btn', 10],
  ['.book-new-btn', 14],
  ['.book-del-confirm-title', 15],
  ['.book-del-confirm-desc', 12],
  ['.book-del-confirm-btn', 14],
  ['.book-del-countdown', 11],
  ['.shelf-full-text', 14],
  ['.shelf-full-btn', 15],
  ['.ci-item', 9],
  ['.ci-item.ci-star', 11],
  ['.msg-plus-popup-item', 14],
  ['.wp-preview-label', 10],
  ['.wp-btn', 11],
  ['.mine-profile-realname', 16],
  ['.mine-profile-id-tag', 11],
  ['.mine-profile-bio', 12],
  ['.mine-field-label', 12],
  ['.mine-field-input', 13],
  ['.mine-field-textarea', 13],
  ['.mine-switch-btn', 14],
  ['.mine-acc-title', 15],
  ['.mine-acc-item-name', 13],
  ['.mine-acc-item-sub', 11],
  ['.mine-acc-btn', 13],
  ['.cr-plus-label', 11]
];

function applyFontScale(sizePx) {
  var scale = sizePx / 14;
  fontSizePxLabel.textContent = sizePx + 'px';
  // 更新预览框三行字号
  [fpLine1, fpLine2, fpLine3].forEach(function(el) {
    el.style.fontSize = sizePx + 'px';
  });
  // 注入/更新全局字体缩放样式
  if (!fontScaleStyleEl) {
    fontScaleStyleEl = document.createElement('style');
    fontScaleStyleEl.id = 'fontScaleStyle';
    document.head.appendChild(fontScaleStyleEl);
  }
  var css = fontSizeBaseMap.map(function(pair) {
    return '.phone ' + pair[0] + ' { font-size: ' + (pair[1] * scale).toFixed(2) + 'px !important; }';
  }).join('\n');
  fontScaleStyleEl.textContent = css;
}

fontSizeSlider.addEventListener('input', function() {
  applyFontScale(parseInt(this.value, 10));
});

// =============================================
// 外观 — 全局 CSS（作用于整个界面；内置助手设计的样式也写在这里）
// 网址带 ?safe 时不加载，样式写坏了也能打开改回来
// =============================================
var globalCssEl = document.createElement('style');
globalCssEl.id = 'globalCss';
document.head.appendChild(globalCssEl);
var globalCss = mphoneStore.load('mphone_global_css', '');
var globalCssScope = mphoneStore.load('mphone_global_css_scope', 'all') === 'skip-chat' ? 'skip-chat' : 'all';
var globalCssSafeMode = /[?&]safe\b/.test(location.search);
var globalCssInput = document.getElementById('globalCssInput');
var globalCssScopeStatus = document.getElementById('globalCssScopeStatus');
var globalCssChatRoom = document.getElementById('appChatRoom');
var globalCssScreensOverChat = ['appCharSetting', 'appGroupSetting', 'appReader', 'appPeek'].map(function(id) {
  return document.getElementById(id);
}).filter(Boolean);

var LOOK_AREA_LABELS = {
  'chat-pages': 'Chat 四页', 'chat-messages': 'Chat · 消息', 'chat-contacts': 'Chat · 通讯录',
  'chat-feed': 'Chat · 动态', 'chat-mine': 'Chat · 我的',
  'room-chat': '全部聊天窗口', 'room-drama': '全部剧情窗口'
};
var lookAreaCss = mphoneStore.load('mphone_look_area_css', {}) || {};
var lookAreaEl = document.createElement('style');
lookAreaEl.id = 'lookAreaCss';
globalCssEl.after(lookAreaEl);
function isLookArea(key) { return Object.prototype.hasOwnProperty.call(LOOK_AREA_LABELS, key); }
function lookAreaSelector(key) {
  if (key === 'room-chat') return '#appChatRoom:not(.cr-drama)';
  if (key === 'room-drama') return '#appChatRoom.cr-drama';
  if (key === 'chat-pages') return '#appChat';
  return '#appChat:has(.chat-tab-item.active[data-tab="' + key.slice(5) + '"])';
}
var CHAT_PAGE_SCOPE_MARK = '/* Chat 单页范围 */';
var chatPageExtras = { messages: '#msgRightWrap', contacts: '#contactsRightWrap',
  feed: '#feedInboxBtn, #feedMoreBtn, #feedPopup, #feedInboxOverlay' };
function prepareLookAreaDraft(key, css, previous = lookAreaCss[key] || '') {
  if (!key.startsWith('chat-') || key === 'chat-pages' || !css.trim()) return css;
  if (css.startsWith(CHAT_PAGE_SCOPE_MARK) || (previous.trim() && !previous.startsWith(CHAT_PAGE_SCOPE_MARK))) return css;
  return CHAT_PAGE_SCOPE_MARK + '\n' + css;
}
function compileLookAreaCss(key, css) {
  if (!isLookArea(key) || typeof css !== 'string' || !css.trim()) return '';
  var sheet = new CSSStyleSheet();
  sheet.replaceSync(cssGuard(css));
  var root = lookAreaSelector(key);
  var roots = [root];
  if (key.startsWith('chat-') && key !== 'chat-pages' && css.startsWith(CHAT_PAGE_SCOPE_MARK)) {
    var panel = key.slice(5);
    roots = [root + ' .chat-panel[data-panel="' + panel + '"]'];
    if (chatPageExtras[panel]) chatPageExtras[panel].split(', ').forEach(function(selector) {
      roots.push(root + ' ' + selector);
    });
  }
  var onlyHere = ':where(' + roots.map(function(s) { return s + ', ' + s + ' *'; }).join(', ') + ')';
  // Match the same elements while giving Chat overrides more weight than native class rules.
  var priority = '';
  if (key.startsWith('chat-')) {
    var chatScope = ':is(#appChat, :where(#appChat *))';
    priority = key === 'chat-pages' ? chatScope : chatScope + chatScope;
  }
  onlyHere += priority;
  function scopeRules(rules) {
    return Array.from(rules).map(function(rule) {
      if (rule.type === CSSRule.STYLE_RULE) {
        var selector = cssGuardSplit(rule.selectorText, ',').map(function(text) {
          text = text.trim();
          if (/^(?:html|body|:root|\.phone)$/.test(text)) return ':where(' + roots[0] + ')' + priority;
          var pos = cssGuardFind(text, 0, ':');
          while (pos >= 0 && !/^::|^:(?:before|after|first-letter|first-line)(?![\w-])/.test(text.slice(pos))) pos = cssGuardFind(text, pos + 1, ':');
          return pos < 0 ? text + onlyHere : text.slice(0, pos) + onlyHere + text.slice(pos);
        }).join(',');
        return selector + '{' + rule.style.cssText + '}';
      }
      if (rule.cssRules && /^@(?:media|supports|container|layer)\b/i.test(rule.cssText)) {
        return rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{' + scopeRules(rule.cssRules) + '}';
      }
      return '';
    }).join('\n');
  }
  return scopeRules(sheet.cssRules);
}
function chatLookResetKeys(target) {
  if (!isLookArea(target) || !target.startsWith('chat-')) return [];
  return target === 'chat-pages' ? Object.keys(LOOK_AREA_LABELS).filter(function(key) { return key.startsWith('chat-'); }) : [target];
}
function setLookAreaCss(key, css) {
  if (!isLookArea(key)) throw new Error('找不到这个美化区');
  if (css && css.trim() && !compileLookAreaCss(key, css)) throw new Error('没有能应用到这个区域的 CSS 规则');
  updateLookAreaCss({ [key]: css || '' });
}
function updateLookAreaCss(changes) {
  lookAreaCss = Object.assign({}, lookAreaCss, changes);
  mphoneStore.save('mphone_look_area_css', lookAreaCss);
  refreshGlobalCss();
  if (Object.hasOwn(changes, lookAreaSelect.value)) loadLookAreaField();
}
var lookAreaSelect = document.getElementById('lookAreaSelect');
var lookAreaInput = document.getElementById('lookAreaCssInput');
function loadLookAreaField() {
  lookAreaInput.value = lookAreaCss[lookAreaSelect.value] || '';
  lookAreaInput.dispatchEvent(new Event('input', { bubbles: true }));
}
var lookAreaCssExamples = {
  'chat-pages': '#appChat { background: #f8f3ef; }\n#appChat .chat-tab-bar { background: #fffaf6; }\n#appChat .chat-tab-item.active { color: #965b6c; }\n.chat-panel[data-panel="feed"] .feed-post { border-radius: 18px; }',
  'chat-messages': '.chat-session-search { border-radius: 22px; background: #fffaf6; }\n.chat-session { margin-block: 8px; border-radius: 18px; }\n.chat-session[data-section="pinned"] .chat-char-card { background: #fff0eb; }\n.chat-session[data-section="recent"] .chat-char-card { background: #fffaf6; }',
  'chat-contacts': '#contactList .chat-char-card { border-radius: 16px; background: #fffaf6; margin-block: 6px; }\n#contactIndex { color: #965b6c; }',
  'chat-feed': '.feed-banner-card { height: 132px; background-color: #f4ded8; background-size: cover; background-position: center; }\n.feed-banner-avatar { left: 18px; right: auto; }\n.feed-banner-name { left: 92px; right: auto; }\n.feed-post, .feed-inbox-row { border-radius: 18px; background: #fffaf6; }',
  'chat-mine': '.mine-profile-card, .mine-entry-card { border-radius: 22px; background: #fffaf6; }\n.mine-avatar-box { outline: 2px solid #deb6ae; outline-offset: 3px; }'
};
var lookAreaExample = document.getElementById('lookAreaCssExample');
function syncLookAreaExample() {
  lookAreaExample.hidden = !lookAreaCssExamples[lookAreaSelect.value];
}
lookAreaSelect.addEventListener('change', function() {
  loadLookAreaField();
  syncLookAreaExample();
});
syncLookAreaExample();
lookAreaExample.addEventListener('click', function() {
  var example = lookAreaCssExamples[lookAreaSelect.value];
  if (!example) return;
  lookAreaInput.value += (lookAreaInput.value.trim() ? '\n\n' : '') + example;
  lookAreaInput.dispatchEvent(new Event('input', { bubbles: true }));
  lookAreaInput.focus();
});
loadLookAreaField();
document.getElementById('lookAreaCssApply').addEventListener('click', function() {
  try { setLookAreaCss(lookAreaSelect.value, prepareLookAreaDraft(lookAreaSelect.value, lookAreaInput.value)); showToast('✓ 此区域样式已保存', 'success'); }
  catch (e) { showToast(e.message, 'error'); }
});

function globalCssForChat() {
  return globalCssSafeMode || globalCssScope === 'skip-chat' ? '' : globalCss;
}

function refreshGlobalCss() {
  var chatShowing = globalCssScope === 'skip-chat' && globalCssChatRoom.classList.contains('active') &&
    !globalCssScreensOverChat.some(function(screen) { return screen.classList.contains('active'); });
  // 暂停整张样式表，也会排除 body、:root 等祖先上的字体、颜色和变量。
  var css = globalCssSafeMode || chatShowing ? '' : (typeof cssGuard === 'function' ? cssGuard(globalCss) : globalCss);
  if (globalCssEl.textContent !== css) globalCssEl.textContent = css;
  var scoped = globalCssSafeMode ? '' : Object.keys(LOOK_AREA_LABELS).map(function(key) {
    try { return compileLookAreaCss(key, lookAreaCss[key]); } catch (_) { return ''; }
  }).join('\n');
  if (lookAreaEl.textContent !== scoped) lookAreaEl.textContent = scoped;
  if (typeof cssGuardPin === 'function') cssGuardPin();
}

function setGlobalCss(css, scope) {
  globalCss = css || '';
  if (scope) {
    globalCssScope = scope;
    mphoneStore.save('mphone_global_css_scope', scope);
  }
  mphoneStore.save('mphone_global_css', globalCss);
  refreshGlobalCss();
  globalCssInput.value = globalCss;
  if (typeof refreshCssPresetEditor === 'function') refreshCssPresetEditor('globalCssInput');
  globalCssScopeStatus.textContent = globalCssScope === 'skip-chat' ? '当前：跳过聊天和剧情' : '当前：全站生效';
}

var globalCssObserver = new MutationObserver(refreshGlobalCss);
[globalCssChatRoom].concat(globalCssScreensOverChat).forEach(function(screen) {
  globalCssObserver.observe(screen, { attributes: true, attributeFilter: ['class'] });
});
refreshGlobalCss();
globalCssInput.value = globalCss;
globalCssScopeStatus.textContent = globalCssScope === 'skip-chat' ? '当前：跳过聊天和剧情' : '当前：全站生效';
document.getElementById('globalCssApplyBtn').addEventListener('click', function() {
  var css = globalCssInput.value;
  function apply(scope) {
    setGlobalCss(css, scope);
    showToast('✓ 全局美化已应用', 'success');
  }
  openConfirm('全局美化应用到哪里？', function() { apply('skip-chat'); }, {
    desc: '全局覆盖会在所有界面加载这份 CSS。跳过聊天窗口也会跳过剧情，离开对话后恢复全局样式。',
    okText: '跳过聊天窗口',
    alt: '全局覆盖',
    onAlt: function() { apply('all'); }
  });
});

function cssClearOne(c, idx, view) {
  var target = view === 'drama' ? c.dramaLook : c;
  if (!target || !target.customCss) {
    showToast('这个窗口没有需要清除的 CSS', 'plain');
    return;
  }
  var name = c.charAlias || c.charName || '未命名';
  var which = view === 'drama' ? '剧情' : '聊天';
  openConfirm('清除「' + name + '」的' + which + '样式？', function() {
    var current = view === 'drama' ? c.dramaLook : c;
    if (charList[idx] !== c || current !== target) return;
    current.customCss = '';
    if (typeof saveCharList === 'function') saveCharList();
    var setting = document.getElementById('appCharSetting');
    if (setting && setting.classList.contains('active') && typeof editingCharIndex !== 'undefined' && editingCharIndex === idx) {
      if (typeof csLookParts !== 'undefined' && csLookParts[view]) csLookParts[view].customCss = '';
      var editingDrama = typeof csLookView !== 'undefined' && csLookView === 'drama';
      if (editingDrama === (view === 'drama')) document.getElementById('customCssInput').value = '';
    }
    if (c.isGroup && typeof grpEdit !== 'undefined' && grpEdit && grpEdit.g === c) {
      var box = document.getElementById(view === 'drama' ? 'grpDramaCss' : 'grpCss');
      if (box) box.value = '';
    }
    if (typeof applyChatRoomStyle === 'function' && charList[openingChatCharIdx] === c) applyChatRoomStyle(c);
    showToast('已清除这个窗口的样式', 'success');
  }, { desc: '只空掉这一份专属样式。全局样式和预设还在。', okText: '清除', wait: 3 });
}

function cssClearOpen() {
  var list = document.getElementById('cssClearList');
  list.replaceChildren();
  var rows = [];
  charList.forEach(function(c, i) { if (c) rows.push({ c: c, i: i }); });
  rows.sort(function(a, b) {
    if (!!a.c.builtinAssistant !== !!b.c.builtinAssistant) return a.c.builtinAssistant ? -1 : 1;
    if (!!a.c.pinned !== !!b.c.pinned) return a.c.pinned ? -1 : 1;
    return ((b.c.chatTouchedAt || 0) - (a.c.chatTouchedAt || 0)) || (a.i - b.i);
  });
  rows.forEach(function(row) {
    var c = row.c;
    var card = document.createElement('div');
    card.className = 'chat-char-card css-clear-card' + (c.builtinAssistant ? ' helper' : '') + (c.pinned ? ' pinned' : '');
    var av = document.createElement('div');
    av.className = 'chat-char-card-avatar';
    if (typeof paintCharAvatar === 'function') paintCharAvatar(av, c);
    var info = document.createElement('div');
    info.className = 'chat-char-card-info';
    var nameEl = document.createElement('div');
    nameEl.className = 'chat-char-card-name';
    nameEl.textContent = c.charAlias || c.charName || '未命名';
    info.appendChild(nameEl);
    var last = '';
    try {
      var hist = (typeof chatHistories !== 'undefined' && chatHistories[c.id]) || [];
      if (hist.length && typeof msgPreviewText === 'function') last = msgPreviewText(hist[hist.length - 1], c);
    } catch (e) {}
    if (last) {
      var lastEl = document.createElement('div');
      lastEl.className = 'chat-char-card-last';
      lastEl.textContent = last;
      info.appendChild(lastEl);
    }
    var acts = document.createElement('div');
    acts.className = 'css-clear-acts';
    function addBtn(view, label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pf-radio-btn';
      b.textContent = label;
      b.addEventListener('click', function() { cssClearOne(c, row.i, view); });
      acts.appendChild(b);
    }
    addBtn('chat', '聊天');
    if (!c.builtinAssistant) addBtn('drama', '剧情');
    card.appendChild(av);
    card.appendChild(info);
    card.appendChild(acts);
    list.appendChild(card);
  });
  if (!rows.length) {
    var empty = document.createElement('div');
    empty.className = 'auto-hint';
    empty.textContent = '还没有角色';
    list.appendChild(empty);
  }
  document.getElementById('cssClearOverlay').classList.add('open');
}

document.getElementById('globalCssClearBtn').addEventListener('click', function() {
  if (!String(globalCss || '').trim()) { showToast('现在没有全局样式', 'plain'); return; }
  openConfirm('清除全局样式？', function() {
    setGlobalCss('');
    showToast('已清除全局样式', 'success');
  }, { desc: '外观里这份会空掉。每个窗口自己的样式还在。', okText: '清除', wait: 3 });
});

document.getElementById('cssClearPickBtn').addEventListener('click', cssClearOpen);
document.getElementById('cssClearClose').addEventListener('click', function() {
  document.getElementById('cssClearOverlay').classList.remove('open');
});
closeOnBackdrop(document.getElementById('cssClearOverlay'), function() {
  document.getElementById('cssClearOverlay').classList.remove('open');
});

// =============================================
// 系统顶栏颜色：跟随当前页面顶部的颜色，或者使用用户选定的色值。
// 切换界面、改全局 / 角色 CSS 后都会重新取
// =============================================
var themeColorMeta = document.querySelector('meta[name="theme-color"]');
// iPhone 只在「添加到主屏幕」时记下状态栏样式：以前添加的是透明白字（网页铺到状态栏后面，顶部安全区大于 0），
// 这时底色太浅就看不见字，自动加深到白字看得清；重新添加后是白底黑字，不用加深
var safeTopProbe = document.createElement('div');
safeTopProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none;';
document.body.appendChild(safeTopProbe);
function iosWhiteStatusText() {
  return window.navigator.standalone === true && parseFloat(getComputedStyle(safeTopProbe).paddingTop) > 0;
}
function colorRgb(c) {
  safeTopProbe.style.color = '';
  safeTopProbe.style.color = c;
  var m = getComputedStyle(safeTopProbe).color.match(/[\d.]+/g) || [255, 255, 255];
  return m.slice(0, 3).map(Number);
}
function colorLum(rgb) {
  var l = rgb.map(function(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
}
function darkenForWhiteText(c) {
  var rgb = colorRgb(c);
  for (var i = 0; i < 30 && colorLum(rgb) > 0.3; i++) rgb = rgb.map(function(v) { return Math.round(v * 0.9); });
  return 'rgb(' + rgb.join(',') + ')';
}
var sysBarColorInput = document.getElementById('sysBarColor');
var sysBarFollow = document.getElementById('sysBarFollow');
var sysBarCustom = document.getElementById('sysBarCustom');
var sysBarSwitch = sysBarFollow.parentElement;
var savedSysBarColor = mphoneStore.load('mphone_sysbar_color', '');
var sysBarMode = mphoneStore.load('mphone_sysbar_mode', savedSysBarColor ? 'custom' : 'follow');
var topColorCanvas = document.createElement('canvas');
topColorCanvas.width = topColorCanvas.height = 1;
var topColorContext = topColorCanvas.getContext('2d', { willReadFrequently: true });

// 桌面壁纸按居中 cover 显示，取可见画面顶部的一条色带。
var wallpaperTopSample = null;
function wallpaperTopColor(phone) {
  var background = getComputedStyle(phone).backgroundImage;
  var match = background.match(/^url\((?:"([^"]*)"|'([^']*)'|([^)]*))\)$/);
  if (!match) {
    wallpaperTopSample = null;
    return '';
  }
  var src = match[1] || match[2] || match[3];
  if (!wallpaperTopSample || wallpaperTopSample.src !== src) {
    var current = { src: src, image: new Image(), ready: false, ratio: 0, color: '' };
    wallpaperTopSample = current;
    current.image.crossOrigin = 'anonymous';
    current.image.onload = function() {
      if (wallpaperTopSample !== current) return;
      current.ready = true;
      scheduleSystemBarColor();
    };
    current.image.src = src;
  }
  var sample = wallpaperTopSample;
  if (!sample.ready || !phone.clientWidth || !phone.clientHeight) return '';
  var ratio = phone.clientWidth / phone.clientHeight;
  if (sample.ratio === ratio) return sample.color;
  sample.ratio = ratio;

  var image = sample.image;
  var width = Math.min(image.naturalWidth, image.naturalHeight * ratio);
  var height = width / ratio;
  var left = (image.naturalWidth - width) / 2;
  var top = (image.naturalHeight - height) / 2;
  var canvas = document.createElement('canvas');
  canvas.width = 24;
  canvas.height = 4;
  var ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !width || !height) return '';
  try {
    ctx.drawImage(image, left + width * 0.1, top, width * 0.8, height * 0.09, 0, 0, canvas.width, canvas.height);
    var pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    var red = 0, green = 0, blue = 0, weight = 0;
    for (var i = 0; i < pixels.length; i += 4) {
      var alpha = pixels[i + 3];
      red += pixels[i] * alpha;
      green += pixels[i + 1] * alpha;
      blue += pixels[i + 2] * alpha;
      weight += alpha;
    }
    sample.color = weight ? 'rgb(' + [red, green, blue].map(function(channel) {
      return Math.round(channel / weight);
    }).join(',') + ')' : '';
  } catch (_) {
    sample.color = '';
  }
  return sample.color;
}

function windowTopColor() {
  var phone = document.querySelector('.phone');
  var screens = document.querySelectorAll('.app-screen.active, .settings-screen.active');
  var screen = phone, topZ = -Infinity;
  screens.forEach(function(candidate) {
    var z = Number(getComputedStyle(candidate).zIndex) || 0;
    if (z < topZ) return;
    topZ = z;
    screen = candidate;
  });
  var nav = screen.querySelector(':scope > .settings-nav');
  var explicit = getComputedStyle(nav || screen).getPropertyValue('--system-bar-color').trim();
  if (explicit && CSS.supports('color', explicit)) return explicit;
  var wallpaperColor = screen === phone ? wallpaperTopColor(phone) : '';
  if (wallpaperColor) return wallpaperColor;
  if (!topColorContext) return getComputedStyle(screen).backgroundColor;

  // 合成透明标题栏与页面底色。纯图片壁纸沿用下面的颜色层。
  topColorContext.fillStyle = '#fff';
  topColorContext.fillRect(0, 0, 1, 1);
  (screen === phone ? [phone] : [phone, screen, nav]).filter(Boolean).forEach(function(layer) {
    var style = getComputedStyle(layer);
    topColorContext.fillStyle = style.backgroundColor;
    topColorContext.fillRect(0, 0, 1, 1);
    var image = style.backgroundImage;
    if (image.indexOf('linear-gradient(') !== 0) return;
    var stops = image.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi);
    if (!stops || !stops.length) return;
    var fromBottom = /^linear-gradient\((?:to top\b|0deg\b)/.test(image);
    topColorContext.fillStyle = stops[fromBottom ? stops.length - 1 : 0];
    topColorContext.fillRect(0, 0, 1, 1);
  });
  var pixel = topColorContext.getImageData(0, 0, 1, 1).data;
  return 'rgb(' + pixel[0] + ',' + pixel[1] + ',' + pixel[2] + ')';
}

function updateSystemBarColor() {
  var c = sysBarMode === 'custom' ? sysBarColorInput.value : windowTopColor();
  if (iosWhiteStatusText()) c = darkenForWhiteText(c);
  if (themeColorMeta.getAttribute('content') !== c) themeColorMeta.setAttribute('content', c);
  document.documentElement.style.setProperty('--app-top-color', c);
}
var systemBarRaf = 0;
function scheduleSystemBarColor() {
  if (systemBarRaf) return;
  systemBarRaf = requestAnimationFrame(function() { systemBarRaf = 0; updateSystemBarColor(); });
}
new MutationObserver(scheduleSystemBarColor).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
new MutationObserver(scheduleSystemBarColor).observe(document.head, { subtree: true, childList: true, characterData: true });
new MutationObserver(scheduleSystemBarColor).observe(phoneEl, { attributes: true, attributeFilter: ['style'] });
if (typeof ResizeObserver === 'function') new ResizeObserver(scheduleSystemBarColor).observe(phoneEl);
else window.addEventListener('resize', scheduleSystemBarColor);
function setSysBarMode(mode) {
  sysBarMode = mode === 'custom' ? 'custom' : 'follow';
  var isCustom = sysBarMode === 'custom';
  sysBarColorInput.hidden = !isCustom;
  sysBarFollow.setAttribute('aria-pressed', String(!isCustom));
  sysBarCustom.setAttribute('aria-pressed', String(isCustom));
  sysBarSwitch.classList.toggle('is-custom', isCustom);
  updateSystemBarColor();
}
if (/^#[0-9a-f]{6}$/i.test(savedSysBarColor)) sysBarColorInput.value = savedSysBarColor;
setSysBarMode(sysBarMode);
function saveSysBarMode(mode) {
  setSysBarMode(mode);
  mphoneStore.save('mphone_sysbar_mode', sysBarMode);
}
sysBarFollow.addEventListener('click', function() { saveSysBarMode('follow'); });
sysBarCustom.addEventListener('click', function() { saveSysBarMode('custom'); });
var sysBarSwipeStart = null;
sysBarSwitch.addEventListener('touchstart', function(e) {
  sysBarSwipeStart = e.touches.length === 1 ? e.touches[0] : null;
}, { passive: true });
sysBarSwitch.addEventListener('touchcancel', function() { sysBarSwipeStart = null; });
sysBarSwitch.addEventListener('touchend', function(e) {
  var start = sysBarSwipeStart;
  sysBarSwipeStart = null;
  var end = e.changedTouches[0];
  if (!start || !end || start.identifier !== end.identifier) return;
  var dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
  if (Math.abs(dx) < 18 || Math.abs(dx) <= Math.abs(dy)) return;
  if (e.cancelable) e.preventDefault();
  saveSysBarMode(dx > 0 ? 'custom' : 'follow');
}, { passive: false });
sysBarColorInput.addEventListener('input', function() {
  mphoneStore.save('mphone_sysbar_color', this.value);
  updateSystemBarColor();
});

// 载入页开关（默认关，用户要的）：存在 localStorage，因为载入页在脚本加载前就要知道（index.html 开头那段）
(function() {
  var t = document.getElementById('bootSplashToggle');
  if (!t) return;
  try { t.checked = mphoneLocal.getItem('mphoneBootSplash') === '1'; } catch (e) {}
  t.addEventListener('change', function() {
    try { if (t.checked) mphoneLocal.setItem('mphoneBootSplash', '1'); else mphoneLocal.removeItem('mphoneBootSplash'); } catch (e) {}
  });
})();
