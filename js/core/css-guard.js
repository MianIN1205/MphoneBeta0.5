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
    var end = cssGuardMatch(css, brace);
    if (end < 0) { out += css.slice(i); break; }
    var sel = css.slice(i, brace);
    var body = css.slice(brace + 1, end);
    var head = sel.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (/^@/i.test(head) && !/^@font-face/i.test(head) && !/^@(-webkit-)?keyframes/i.test(head)) {
      out += sel + '{' + cssGuardWalk(body) + '}';
    } else if (/^@font-face/i.test(head) || /^@(-webkit-)?keyframes/i.test(head)) {
      out += css.slice(i, end + 1);
    } else {
      out += sel + '{' + cssGuardDecls(sel, body) + '}';
    }
    i = end + 1;
  }
  return out;
}

function cssGuardFind(css, from, ch) {
  var quote = '';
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
    if (c === ch) return i;
  }
  return -1;
}

function cssGuardMatch(css, open) {
  var depth = 0, quote = '';
  for (var i = open; i < css.length; i++) {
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
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (!depth) return i;
    }
  }
  return -1;
}

function cssGuardKeep(sel) {
  return sel.split(',').some(function(part) {
    var raw = part.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (/::?[\w-]+/.test(raw)) return false;
    var s = raw;
    if (/^(\*|html|body|\.phone)$/.test(s)) return true;
    if (/#(dockAppearance|dockSettings|appAppearance|globalCssClearBtn|cssClearPickBtn|cssClearOverlay|cssClearClose)\b/.test(s)) return true;
    if (/(^|[\s>+~])\.(dock|back-btn|settings-nav)(?![-a-zA-Z0-9_])/.test(s)) return true;
    return false;
  });
}

function cssGuardCover(body) {
  var t = body.replace(/\/\*[\s\S]*?\*\//g, '').toLowerCase().replace(/\s+/g, '');
  if (!/position:(fixed|absolute)/.test(t)) return false;
  var edge = function(name) { return new RegExp(name + ':0(px)?([;!]|$)').test(t); };
  if (/inset:0(px)?([;!0]|$)/.test(t)) return true;
  if (edge('top') && edge('bottom') && edge('left') && edge('right')) return true;
  if (edge('top') && edge('left') && /width:100%/.test(t) && /height:100%/.test(t)) return true;
  return false;
}

function cssGuardDecls(sel, body) {
  var keep = cssGuardKeep(sel);
  var bits = body.split(';');
  var out = [];
  bits.forEach(function(d) {
    if (!d.trim()) return;
    if (keep) {
      var prop = d.replace(/\/\*[\s\S]*?\*\//g, '').split(':')[0].trim().toLowerCase();
      if (prop === 'pointer-events' && /none/i.test(d)) return;
      if (prop === 'display' && /none/i.test(d)) return;
      if (prop === 'visibility' && /hidden/i.test(d)) return;
      if (prop === 'opacity' && /^\s*0(\s*!important)?\s*$/i.test(d.slice(d.indexOf(':') + 1))) return;
    }
    out.push(d);
  });
  if (!keep && cssGuardCover(body)) out.push('pointer-events:none !important');
  return out.join(';');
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
  document.head.appendChild(el);
}

cssGuardPin();
