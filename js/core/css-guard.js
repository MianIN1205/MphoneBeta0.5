// 眠花糖机 — 美化 CSS 的内置保护。
// 用户写的样式照常生效。盖住整页的层不再接点击，返回和程序坞上的「外观」也不会被关掉。
// 真要清掉，退出再打开，到外观 → 全局 CSS 美化里清。

function cssGuard(css) {
  if (!css || typeof css !== 'string') return '';
  try { return cssGuardWalk(css); } catch (e) { return css; }
}

function cssGuardWalk(css) {
  var i = 0, n = css.length, out = '';
  while (i < n) {
    if (css.charCodeAt(i) === 47 && css.charCodeAt(i + 1) === 42) {
      var cend = css.indexOf('*/', i + 2);
      if (cend < 0) { out += css.slice(i); break; }
      out += css.slice(i, cend + 2);
      i = cend + 2;
      continue;
    }
    var brace = cssGuardFind(css, i, '{');
    if (brace < 0) { out += css.slice(i); break; }
    var end = cssGuardFind(css, brace + 1, '}');
    if (end < 0) { out += css.slice(i); break; }
    var sel = css.slice(i, brace);
    var body = css.slice(brace + 1, end);
    var head = sel.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (/^@/i.test(head) && !/^@font-face/i.test(head) && !/^@(-webkit-)?keyframes/i.test(head)) {
      out += sel + '{' + cssGuardWalk(body) + '}';
    } else if (/^@font-face/i.test(head) || /^@(-webkit-)?keyframes/i.test(head)) {
      out += css.slice(i, end + 1);
    } else {
      out += cssGuardRule(sel, body);
    }
    i = end + 1;
  }
  return out;
}

function cssGuardFind(css, from, ch) {
  var quote = '', round = 0, square = 0, curly = 0;
  for (var i = from; i < css.length; i++) {
    var c = css.charAt(i);
    if (quote) {
      if (c === '\\') { i++; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '/' && css.charAt(i + 1) === '*') {
      var end = css.indexOf('*/', i + 2);
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (c === '\\') { i++; continue; }
    if (c === ch && !round && !square && !curly) return i;
    if (c === '(') round++;
    else if (c === ')' && round) round--;
    else if (c === '[') square++;
    else if (c === ']' && square) square--;
    else if (c === '{' && !round && !square) curly++;
    else if (c === '}' && curly && !round && !square) curly--;
  }
  return -1;
}

function cssGuardSplit(css, delimiter) {
  var parts = [], start = 0, end;
  while ((end = cssGuardFind(css, start, delimiter)) >= 0) {
    parts.push(css.slice(start, end));
    start = end + 1;
  }
  parts.push(css.slice(start));
  return parts;
}

var WINDOW_LOOK_LAYERS = '@layer muse-window-important, muse-window-style;';
var windowLookLayerEl = document.createElement('style');
windowLookLayerEl.textContent = WINDOW_LOOK_LAYERS;
document.head.prepend(windowLookLayerEl);

function windowLookCss(css) {
  var original = cssGuard(css);
  if (!original) return '';
  try {
    var sheet = new CSSStyleSheet();
    sheet.replaceSync(original);
    function elevate(rules, important) {
      return Array.from(rules).map(function(rule) {
        if (rule.selectorText && rule.style) {
          var declarations = Array.from(rule.style).filter(function(name) {
            return !!rule.style.getPropertyPriority(name) === important;
          }).map(function(name) { return name + ':' + rule.style.getPropertyValue(name) + ' !important;'; }).join('');
          var children = rule.cssRules ? elevate(rule.cssRules, important) : '';
          return declarations || children ? rule.selectorText + '{' + declarations + children + '}' : '';
        }
        if (rule.cssRules && /^@(?:media|supports|container|layer|scope|starting-style)\b/i.test(rule.cssText)) {
          return rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{' + elevate(rule.cssRules, important) + '}';
        }
        return '';
      }).join('\n');
    }
    return original + '\n@layer muse-window-important{' + elevate(sheet.cssRules, true) +
      '}\n@layer muse-window-style{' + elevate(sheet.cssRules, false) + '}';
  } catch (_) { return original; }
}

function cssGuardKeep(sel) {
  if (/^(\*|html|body|:root|\.phone|\.dock|\.settings-nav)$/.test(sel)) return true;
  if (/(^|[\s>+~])#(dockAppearance|dockSettings|appAppearance|globalCssClearBtn|cssClearPickBtn|cssClearOverlay|cssClearClose)(?:\.[\w-]+)*$/.test(sel)) return true;
  return /^#appAppearance(?:\.[\w-]+)*[\s>]+(?:\.settings-nav|\.back-btn)$/.test(sel);
}

function cssGuardCover(sel, body) {
  // 只处理页面根部的遮罩，卡片和弹窗内铺满的控件可以正常点按。
  if (!/^(?:html|body|:root|\.phone)(?:::?(?:before|after)|\s*>\s*[.#][\w-]+(?:::?(?:before|after))?)$/.test(sel)) return false;
  var t = body.replace(/\/\*[\s\S]*?\*\//g, '');
  function has(name, value) {
    return new RegExp('(?:^|;)\\s*' + name + '\\s*:\\s*(?:' + value + ')\\s*(?:!\\s*important\\s*)?(?:;|$)', 'i').test(t);
  }
  if (!has('position', 'fixed|absolute')) return false;
  var zero = '0(?:px)?';
  return has('inset', zero + '(?:\\s+' + zero + '){0,3}') || (has('top', zero) && has('left', zero) &&
    ((has('bottom', zero) && has('right', zero)) || has('width', '100%') && has('height', '100%')));
}

function cssGuardRule(sel, body) {
  var plain = [], protectedSelectors = [], covers = [];
  cssGuardSplit(sel, ',').forEach(function(part) {
    var name = part.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (cssGuardKeep(name)) protectedSelectors.push(part);
    else if (cssGuardCover(name, body)) covers.push(part);
    else plain.push(part);
  });
  var guarded = body;
  if (protectedSelectors.length) {
    guarded = cssGuardSplit(body, ';').filter(function(decl) {
      return !/^\s*(?:(display|pointer-events)\s*:\s*none|visibility\s*:\s*(?:hidden|collapse)|opacity\s*:\s*0(?:\.0+|%)?)\s*(?:!\s*important\s*)?$/i
        .test(decl.replace(/\/\*[\s\S]*?\*\//g, ''));
    }).join(';');
    if (guarded === body) {
      if (!covers.length) return sel + '{' + body + '}';
      plain = plain.concat(protectedSelectors);
      protectedSelectors = [];
    }
  }
  return cssGuardCoverRule(plain, covers, body) +
    (protectedSelectors.length ? protectedSelectors.join(',') + '{' + guarded + '}' : '');
}

function cssGuardCoverRule(plain, covers, body) {
  return (plain.length ? plain.join(',') + '{' + body + '}' : '') +
    (covers.length ? covers.join(',') + '{' + body.trimEnd().replace(/;?$/, ';') + 'pointer-events:none !important}' : '');
}

function cssGuardPin() {
  var el = document.getElementById('mphoneCssGuard');
  if (!el) {
    el = document.createElement('style');
    el.id = 'mphoneCssGuard';
    el.textContent = '.phone .dock{display:flex !important;visibility:visible !important;pointer-events:auto !important}' +
      '#dockAppearance{display:flex !important;visibility:visible !important;opacity:1 !important;pointer-events:auto !important}' +
      '#appAppearance.active .back-btn,#appAppearance.active #globalCssClearBtn,#appAppearance.active #cssClearPickBtn,' +
      '#cssClearOverlay #cssClearClose,#cssClearOverlay .pf-radio-btn{pointer-events:auto !important}';
  }
  if (document.head.lastElementChild !== el) document.head.appendChild(el);
}

cssGuardPin();
