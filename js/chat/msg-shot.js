// 眠花糖机 — 多选后「截图」：把选中的消息画成一张长图，打开大图查看，可以保存、分享、收藏
// 样子按聊天室裁下来的一页：头像和起止时间、聊天背景、默认气泡形状（靠头像那角收小）、动作小字、引用条、隔得久的时间

var SHOT_W = 390, SHOT_S = 3;   // 画布按 390 宽排版，乘 3 倍清晰度
var SHOT_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
var SHOT_PAD = 14, SHOT_AV = 32, SHOT_GAP = 8, SHOT_FS = 14, SHOT_LH = 22, SHOT_BPX = 13, SHOT_BPY = 9;

function shotLoadImg(src) {
  return new Promise(function(resolve) {
    if (!src) { resolve(null); return; }
    var im = new Image();
    var timer = setTimeout(function() { finish(null); }, 6000);
    function finish(img) {
      clearTimeout(timer);
      im.onload = im.onerror = null;
      resolve(img);
    }
    if (!/^data:/.test(src)) im.crossOrigin = 'anonymous';
    im.onload = function() { finish(im); };
    im.onerror = function() { finish(null); };
    im.src = src;
  });
}
function shotWrap(ctx, text, maxW) {
  var lines = [];
  String(text || '').split('\n').forEach(function(para) {
    var line = '';
    Array.from(para).forEach(function(ch) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
      else line += ch;
    });
    lines.push(line);
  });
  return lines.length ? lines : [''];
}
function shotEllipsis(ctx, text, maxW) {
  text = String(text || '');
  if (ctx.measureText(text).width <= maxW) return text;
  var s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
function shotRound4(ctx, x, y, w, h, tl, tr, br, bl) {
  var m = Math.min(w, h) / 2;
  tl = Math.min(tl, m); tr = Math.min(tr, m); br = Math.min(br, m); bl = Math.min(bl, m);
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}
// 背景只按宽度铺一次，不跟着截图变高而放大。比图矮就裁掉上下，留下中间。
// 比图高时，图放在上面，底边慢慢化进图自己最下面的颜色，不再齐齐切一刀换成别的底色
function shotBottomColor(img) {
  try {
    var c = document.createElement('canvas');
    c.width = 8; c.height = 8;
    var g = c.getContext('2d', { willReadFrequently: true });
    var sh = Math.max(1, Math.round(img.height * 0.06));
    g.drawImage(img, 0, img.height - sh, img.width, sh, 0, 0, 8, 8);
    var d = g.getImageData(0, 0, 8, 8).data, r = 0, gg = 0, b = 0, n = 0;
    for (var i = 0; i < d.length; i += 4) {
      var a = d[i + 3];
      r += d[i] * a; gg += d[i + 1] * a; b += d[i + 2] * a; n += a;
    }
    return n ? [Math.round(r / n), Math.round(gg / n), Math.round(b / n)] : null;
  } catch (e) { return null; }
}
function shotRgb(color) {
  var m = String(color || '').match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  var hex = String(color || '').replace('#', '');
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  if (hex.length < 6) return [255, 240, 245];
  var n = parseInt(hex.slice(0, 6), 16);
  return Number.isFinite(n) ? [n >> 16 & 255, n >> 8 & 255, n & 255] : [255, 240, 245];
}
function shotPaintBg(ctx, img, color, w, h) {
  var base = shotRgb(color);
  ctx.fillStyle = '#FFF0F5';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  if (!img) return;
  var scale = w / img.width;
  var dh = img.height * scale;
  if (dh >= h) {
    ctx.drawImage(img, 0, (dh - h) / 2 / scale, img.width, h / scale, 0, 0, w, h);
    return;
  }
  ctx.drawImage(img, 0, 0, w, dh);
  var tail = shotBottomColor(img) || base;
  var fade = Math.min(dh, 120, Math.max(48, dh * 0.16));
  var g = ctx.createLinearGradient(0, dh - fade, 0, dh);
  g.addColorStop(0, 'rgba(' + tail[0] + ',' + tail[1] + ',' + tail[2] + ',0)');
  g.addColorStop(1, 'rgb(' + tail[0] + ',' + tail[1] + ',' + tail[2] + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, dh - fade, w, fade);
  ctx.fillStyle = 'rgb(' + tail[0] + ',' + tail[1] + ',' + tail[2] + ')';
  if (h > dh) ctx.fillRect(0, dh, w, h - dh);
}
function shotClock(t) {
  var d = new Date(t), p = function(n) { return (n < 10 ? '0' : '') + n; };
  return p(d.getHours()) + ':' + p(d.getMinutes());
}
function shotDay(t) {
  var d = new Date(t), now = new Date();
  var s = (d.getMonth() + 1) + '月' + d.getDate() + '日';
  if (d.getFullYear() !== now.getFullYear()) s = d.getFullYear() + '年' + s;
  return s;
}
function shotSpanText(a, b) {
  if (!a) return '';
  if (!b) b = a;
  var da = new Date(a), db = new Date(b);
  var same = da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
  if (same) return shotDay(a) + ' ' + shotClock(a) + ' – ' + shotClock(b);
  return shotDay(a) + ' ' + shotClock(a) + ' – ' + shotDay(b) + ' ' + shotClock(b);
}
function shotSplitActions(text) {
  var out = { before: [], text: '', after: [] }, said = [];
  if (typeof actionRe !== 'function' || typeof ACTION_SRC === 'undefined') {
    out.text = String(text || '').trim();
    return out;
  }
  var one = new RegExp('^' + ACTION_SRC + '$');
  String(text || '').split(new RegExp('(' + ACTION_SRC + ')')).forEach(function(part) {
    if (!part) return;
    if (one.test(part)) (said.length ? out.after : out.before).push(part.slice(1, -1).trim());
    else if (part.trim()) said.push(part.trim());
  });
  out.text = said.join('\n');
  return out;
}
function shotMeasureNotes(ctx, arr, maxW) {
  ctx.font = 'italic 12px ' + SHOT_FONT;
  return (arr || []).map(function(t) {
    var lines = shotWrap(ctx, t, maxW - 16);
    var tw = 0;
    lines.forEach(function(l) { tw = Math.max(tw, ctx.measureText(l).width); });
    return { lines: lines, w: Math.min(maxW, Math.ceil(tw) + 16), h: lines.length * 18 + 8 };
  });
}
function shotDur(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  return Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60);
}
// 和聊天窗口一样：同一边连着发的，只在这一段最后一条下面写时间。换人、隔了时间、撤回、旁白、日程都算新的一段
function shotMarkStamps(flow) {
  var prev = null, broken = false;
  flow.forEach(function(it) {
    if (it.kind === 'bubble') {
      var key = (it.side || (it.mine ? 'user' : 'ai')) + '\n' + (it.speaker || '');
      if (prev && (broken || prev._sideKey !== key) && prev.time) prev.stamp = shotClock(prev.time);
      it._sideKey = key;
      prev = it;
      broken = false;
    } else if (it.kind === 'time' || (it.kind === 'center' && !it.pat)) broken = true;
  });
  if (prev && prev.time) prev.stamp = shotClock(prev.time);
}
function shotNotesH(notes) {
  if (!notes || !notes.length) return 0;
  var h = 0;
  notes.forEach(function(n, i) { h += n.h + (i ? 4 : 0); });
  return h;
}

// 一条消息画成什么：{ kind: 'bubble' | 'center', mine, text, img, imgSrc, color, fg }
// 多图消息的 imgSrc 只是首图，保留原顺序和有意重复的照片。
function chatRecordImageSources(m) {
  if (m.recalled) return [];
  var sources = Array.isArray(m.images) ? m.images.map(function(pic) {
    return typeof pic === 'string' ? pic : pic && pic.src;
  }).filter(Boolean) : [];
  return sources.length ? sources : (m.imgSrc ? [m.imgSrc] : []);
}

function shotItemOf(el, char, photos) {
  var m = el._msg, bubble = el.querySelector('.chat-msg-bubble');
  var cs = bubble ? getComputedStyle(bubble) : null;
  var bg = cs && cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : (m.role === 'user' ? 'rgba(238,186,202,0.95)' : 'rgba(186,206,222,0.95)');
  var fg = cs ? cs.color : '#333';
  var fill = function(t) { return m.role === 'assistant' && typeof fillMacros === 'function' ? fillMacros(t, char) : t; };
  var it = { time: m.time || 0 };
  if (m.recalled) { it.kind = 'center'; it.text = (m.recalledBy === 'user' || m.role === 'user') ? '撤回了一条消息' : '对方撤回了一条消息'; return it; }
  if (m.pat) { it.kind = 'center'; it.pat = true; it.text = el.textContent.trim() || '拍了拍'; return it; }
  if (m.narr) { it.kind = 'center'; it.narr = true; it.text = fill(m.content || ''); return it; }
  if (m.action || m.cal) { it.kind = 'center'; it.text = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 80); return it; }
  it.kind = 'bubble';
  it.mine = m.role === 'user';
  it.side = m.role === 'user' ? 'user' : 'ai';
  it.speaker = m.speaker || '';
  it.color = bg;
  it.fg = fg;
  if (m.forward) { it.text = forwardPreview(m).join('\n'); }
  else if (photos.length) { it.imgSrc = photos[0]; it.alt = '[图片]'; }
  else if (m.sticker) { it.imgSrc = (typeof m.sticker === 'object' ? m.sticker.url : '') || (el.querySelector('img') || {}).src; it.alt = '[表情包] ' + ((m.sticker && m.sticker.name) || ''); it.sticker = true; }
  else if (m.textImg) it.textImg = m.textImg;
  else if (m.file) {
    it.file = m.file;
    var sizeText = typeof fileSizeText === 'function' ? fileSizeText(m.file.size) : (m.file.size ? (m.file.size < 1024 ? m.file.size + ' B' : Math.round(m.file.size / 1024) + ' KB') : '');
    it.fileMeta = [sizeText, m.file.text ? String(m.file.text).length + ' 字' : ''].filter(Boolean).join(' · ');
  } else if (m.voice) {
    it.voice = m.voice || {};
    it.transcript = m.transcript || '';
  } else {
    var sp = shotSplitActions(fill(String(m.content || '')));
    it.before = sp.before;
    it.after = sp.after;
    it.text = sp.text;
    it.actionOnly = !sp.text && (sp.before.length + sp.after.length) > 0;
  }
  if (m.quote) it.quote = (m.quote.author || '') + '：' + (typeof fillMacros === 'function' ? fillMacros(m.quote.text || '', char) : (m.quote.text || ''));
  return it;
}

// 静态截图不能点开 +N，保留所有格子，但只画一次头像。
function shotAlbum(images) {
  var wide = images.length === 3 && images.every(function(i) { return i && i.width > i.height; });
  var tall = images.length === 3 && images.every(function(i) { return i && i.width < i.height; });
  var cols = wide ? 1 : tall ? 3 : 2, w = wide ? 182 : 200;
  var cw = (w + 3) / cols - 3, ch = wide ? 91 : tall ? cw * 5 / 3 : cw;
  var canvas = document.createElement('canvas');
  canvas.width = w * SHOT_S;
  canvas.height = Math.round((Math.ceil(images.length / cols) * (ch + 3) - 3) * SHOT_S);
  var g = canvas.getContext('2d');
  g.scale(SHOT_S, SHOT_S);
  images.forEach(function(im, i) {
    var x = i % cols * (cw + 3), y = Math.floor(i / cols) * (ch + 3);
    if (!im) { g.fillStyle = '#eee'; g.fillRect(x,y,cw,ch); g.fillStyle = '#777'; g.fillText('[图片]',x+6,y+18); return; }
    var scale = Math.max(cw / im.width, ch / im.height);
    var sw = cw / scale, sh = ch / scale;
    g.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x,y,cw,ch);
  });
  return canvas;
}

function makeMsgShot(els, char, title, drama) {
  var items = [];
  els.forEach(function(el) {
    var photos = chatRecordImageSources(el._msg);
    var item = shotItemOf(el, char, photos);
    if (item.imgSrc && photos.length > 1) item.album = photos;
    items.push(item);
  });
  var acc = (typeof resolveCharAccount === 'function' ? resolveCharAccount(char) : null) || {};
  // 跟这个窗口自己的背景走：聊天用聊天的，剧情用剧情的。设了图就铺图，没设图用底色；仿 siya 没设图时是那块灰
  var part = (typeof viewLookPart === 'function') ? (viewLookPart(char, !!drama) || {})
    : ((typeof roomLookPart === 'function') ? (roomLookPart(char) || {}) : {});
  var bg = part.chatBg || {};
  var plain = (typeof tplBgColor === 'function' && tplBgColor(part)) || bg.color || '#FFF0F5';
  var wallSrc = bg.image || '';
  var name = (char && (char.charAlias || char.charName)) || String(title || '').split(' · ')[0] || '角色';
  var headTitle = '「' + name + '」的' + (drama ? '剧情' : '聊天');
  var cache = new Map();
  function load(src) {
    if (!cache.has(src)) cache.set(src, shotLoadImg(src));
    return cache.get(src);
  }
  var media = items.map(function(it) {
    var member = char.isGroup && it.speaker ? charList[findCharIdx(it.speaker)] : null;
    return Promise.all([it.album ? Promise.all(it.album.map(load)).then(shotAlbum) : load(it.imgSrc), load(member && member.charAvatar)]).then(function(images) {
      it.img = images[0];
      it.avatar = images[1];
    });
  });
  return Promise.all([load(char.charAvatar), load(acc.avatar), load(wallSrc)].concat(media)).then(function(imgs) {
    var avC = imgs[0], avU = imgs[1], wall = imgs[2];
    var c = document.createElement('canvas'), ctx = c.getContext('2d');
    var W = SHOT_W, pad = SHOT_PAD, av = SHOT_AV, gap = SHOT_GAP, fs = SHOT_FS, lh = SHOT_LH;
    var maxBW = Math.round((W - pad * 2) * 0.68);
    var edgeL = pad + av + gap, edgeR = W - pad - av - gap;
    var times = items.map(function(it) { return it.time; }).filter(Boolean);
    var headSub = times.length ? shotSpanText(times[0], times[times.length - 1]) : '';
    var headH = 18 + 34 + 12 + 1 + 16;

    var flow = [], prevT = 0;
    items.forEach(function(it) {
      if (it.time && prevT && it.time - prevT >= 5 * 60000) {
        var gapMs = it.time - prevT;
        var label = gapMs >= 3600000 && typeof durText === 'function'
          ? ('距离上次聊天 ' + durText(gapMs))
          : (typeof fmtMsgTime === 'function' ? fmtMsgTime(it.time) : shotClock(it.time));
        flow.push({ kind: 'time', text: label });
      }
      if (it.time) prevT = it.time;
      flow.push(it);
    });
    if (!drama) shotMarkStamps(flow);

    var y = headH;
    flow.forEach(function(it) {
      if (it.kind === 'time') { it.h = 28; it.y = y; y += it.h; return; }
      if (it.kind === 'center') {
        ctx.font = (it.narr ? 14 : 12) + 'px ' + SHOT_FONT;
        it.lines = shotWrap(ctx, it.text, W - pad * 2 - (it.narr ? 52 : 80));
        it.h = it.lines.length * (it.narr ? 24 : 18) + (it.narr ? 24 : 16);
        it.y = y; y += it.h + 10; return;
      }
      it.beforeN = shotMeasureNotes(ctx, it.before, maxBW);
      it.afterN = shotMeasureNotes(ctx, it.after, maxBW);
      var block = 0;
      if (it.img && !it.sticker) {
        var k = it.album ? 1 / SHOT_S : Math.min(1, 170 / it.img.width, 220 / it.img.height);
        it.iw = Math.max(1, Math.round(it.img.width * k)); it.ih = Math.max(1, Math.round(it.img.height * k));
        it.bw = it.iw; it.bh = it.ih;
      } else if (it.img && it.sticker) { it.iw = it.ih = 96; it.bw = it.bh = 96; }
      else if (it.textImg) { it.iw = 148; it.ih = 132; it.bw = 148; it.bh = 132; }
      else if (it.voice) {
        var dur = Number(it.voice.dur) || 1;
        it.bw = Math.min(220, Math.max(120, Math.round(92 + dur * 7)));
        it.bh = 44;
        it.durText = shotDur(dur);
        if (it.transcript) {
          ctx.font = '13px ' + SHOT_FONT;
          it.trLines = shotWrap(ctx, it.transcript, Math.min(maxBW, 250) - 22);
          var trw = 0;
          it.trLines.forEach(function(l) { trw = Math.max(trw, ctx.measureText(l).width); });
          it.trW = Math.min(maxBW, Math.max(96, Math.ceil(trw) + 22));
          it.trH = it.trLines.length * 20 + 14;
        }
      } else if (it.file) {
        it.bw = 200;
        ctx.font = '13.5px ' + SHOT_FONT;
        var fileLines = shotWrap(ctx, it.file.name || '文件', 138);
        it.fileLines = fileLines.slice(0, 2);
        if (fileLines.length > 2) it.fileLines[1] = shotEllipsis(ctx, it.fileLines[1] + '…', 138);
        it.bh = Math.max(56, 20 + it.fileLines.length * 18 + (it.fileMeta ? 14 : 0));
      } else if (!it.actionOnly) {
        ctx.font = fs + 'px ' + SHOT_FONT;
        it.lines = shotWrap(ctx, it.text || it.alt || '', maxBW - SHOT_BPX * 2);
        var tw = 0;
        it.lines.forEach(function(l) { tw = Math.max(tw, ctx.measureText(l).width); });
        it.bw = Math.min(maxBW, Math.max(46, Math.ceil(tw) + SHOT_BPX * 2));
        it.bh = Math.max(36, it.lines.length * lh + SHOT_BPY * 2);
      } else { it.bw = 0; it.bh = 0; it.lines = []; }
      if (it.beforeN.length) block += shotNotesH(it.beforeN) + (it.bh ? 6 : 0);
      block += it.bh;
      if (it.quote) {
        ctx.font = '12px ' + SHOT_FONT;
        it.qlines = shotWrap(ctx, it.quote, maxBW - 18).slice(0, 2);
        var qw = 0;
        it.qlines.forEach(function(l) { qw = Math.max(qw, ctx.measureText(l).width); });
        it.qw = Math.min(maxBW, Math.ceil(qw) + 18);
        it.qh = it.qlines.length * 17 + 8;
        block += (it.bh || it.beforeN.length ? 6 : 0) + it.qh;
      }
      if (it.afterN.length) block += 6 + shotNotesH(it.afterN);
      if (it.trH) block += 6 + it.trH;
      if (it.stamp) block += 16;
      it.h = Math.max(av, block);
      it.y = y;
      y += it.h + 10;
    });
    var H = y + 8 + 36;
    // 长截图自动降倍率，保持在手机浏览器可导出的画布范围内。
    var scale = Math.min(SHOT_S, 16384 / H, Math.sqrt(16777216 / (W * H)));
    c.width = Math.max(1, Math.floor(W * scale));
    c.height = Math.max(1, Math.floor(H * scale));
    ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    ctx.textBaseline = 'top';
    ctx.imageSmoothingQuality = 'high';

    shotPaintBg(ctx, wall, plain, W, H);

    var ax = pad, ay = 18, as = 28;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax + as / 2, ay + as / 2, as / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (avC) ctx.drawImage(avC, ax, ay, as, as);
    else { ctx.fillStyle = '#c9d9e8'; ctx.fillRect(ax, ay, as, as); }
    ctx.restore();
    var textMax = W - pad * 2 - as - 12;
    ctx.fillStyle = '#5a4650';
    ctx.font = '600 15px ' + SHOT_FONT;
    ctx.textAlign = 'left';
    ctx.fillText(shotEllipsis(ctx, headTitle, textMax), ax + as + 10, ay + 1);
    if (headSub) {
      ctx.fillStyle = '#a08b94';
      ctx.font = '11px ' + SHOT_FONT;
      ctx.fillText(shotEllipsis(ctx, headSub, textMax), ax + as + 10, ay + 20);
    }
    var lineY = ay + 34 + 12;
    ctx.strokeStyle = 'rgba(90,70,80,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, lineY + 0.5);
    ctx.lineTo(W - pad, lineY + 0.5);
    ctx.stroke();

    var drawAv = function(img, x, top, mine) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + av / 2, top + av / 2, av / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      if (img) ctx.drawImage(img, x, top, av, av);
      else { ctx.fillStyle = mine ? '#f3c6d3' : '#c9d9e8'; ctx.fillRect(x, top, av, av); }
      ctx.restore();
    };
    var drawNotes = function(notes, mine, top) {
      var yy = top;
      ctx.font = 'italic 12px ' + SHOT_FONT;
      notes.forEach(function(n, i) {
        if (i) yy += 4;
        var x = mine ? edgeR - n.w : edgeL;
        shotRound4(ctx, x, yy, n.w, n.h, 8, 8, 8, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fill();
        ctx.fillStyle = '#777';
        n.lines.forEach(function(l, li) { ctx.fillText(l, x + 8, yy + 4 + li * 18); });
        yy += n.h;
      });
      return yy;
    };
    var fillShape = function(x, y0, w, h, radii, color) {
      ctx.save();
      ctx.shadowColor = 'rgba(90,70,80,0.10)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 1;
      shotRound4(ctx, x, y0, w, h, radii[0], radii[1], radii[2], radii[3]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    };

    flow.forEach(function(it) {
      var top = it.y;
      if (it.kind === 'time') {
        ctx.font = '11px ' + SHOT_FONT;
        var tw = ctx.measureText(it.text).width;
        var pw = tw + 28, ph = 20, px = (W - pw) / 2, py = top + 4;
        shotRound4(ctx, px, py, pw, ph, 8, 8, 8, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fill();
        ctx.fillStyle = '#777';
        ctx.textAlign = 'center';
        ctx.fillText(it.text, W / 2, py + 4);
        ctx.textAlign = 'left';
        return;
      }
      if (it.kind === 'center') {
        ctx.textAlign = 'center';
        if (it.narr) {
          var nw = W - pad * 2 - 20, nh = it.h;
          fillShape(pad + 10, top, nw, nh, [14, 14, 14, 14], 'rgba(255,255,255,0.72)');
          ctx.fillStyle = '#666';
          ctx.font = '14px ' + SHOT_FONT;
          it.lines.forEach(function(l, i) { ctx.fillText(l, W / 2, top + 12 + i * 24); });
        } else {
          ctx.font = '12px ' + SHOT_FONT;
          var rw = Math.min(W - 80, ctx.measureText(it.lines[0] || '').width + 28);
          it.lines.forEach(function(l) { rw = Math.max(rw, Math.min(W - 80, ctx.measureText(l).width + 28)); });
          var rh = it.h - 4, rx = (W - rw) / 2, ry = top + 2;
          shotRound4(ctx, rx, ry, rw, rh, 8, 8, 8, 8);
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fill();
          ctx.fillStyle = '#777';
          it.lines.forEach(function(l, i) { ctx.fillText(l, W / 2, ry + 6 + i * 18); });
        }
        ctx.textAlign = 'left';
        return;
      }
      var mine = it.mine;
      var cy = top;
      if (it.beforeN && it.beforeN.length) cy = drawNotes(it.beforeN, mine, cy) + (it.bh ? 6 : 0);
      var bubbleTop = cy;
      var avTop = bubbleTop + Math.max(it.bh, av) - av;
      var avatar = mine ? avU : (it.avatar || avC);
      if (it.bh) drawAv(avatar, mine ? W - pad - av : pad, avTop, mine);
      if (it.img || it.textImg) {
        var iw = it.iw, ih = it.ih, ix = mine ? edgeR - iw : edgeL;
        fillShape(ix, cy, iw, ih, [12, 12, 12, 12], '#fff');
        ctx.save();
        shotRound4(ctx, ix, cy, iw, ih, 12, 12, 12, 12);
        ctx.clip();
        if (it.img) ctx.drawImage(it.img, ix, cy, iw, ih);
        else {
          var g = ctx.createLinearGradient(ix, cy, ix + iw, cy + ih);
          g.addColorStop(0, '#fde7ea'); g.addColorStop(1, '#f3e6f5');
          ctx.fillStyle = g; ctx.fillRect(ix, cy, iw, ih);
          ctx.fillStyle = '#7a5a66'; ctx.font = '12px ' + SHOT_FONT; ctx.textAlign = 'center';
          var picLines = shotWrap(ctx, it.textImg, iw - 20).slice(0, 6);
          var picTop = cy + (ih - picLines.length * 18) / 2;
          picLines.forEach(function(l, i) { ctx.fillText(l, ix + iw / 2, picTop + i * 18); });
          ctx.textAlign = 'left';
        }
        ctx.restore();
        cy += ih;
      } else if (it.voice) {
        var vw = it.bw, vh = it.bh, vx = mine ? edgeR - vw : edgeL;
        var vrad = mine ? [18, 18, 4, 18] : [18, 18, 18, 4];
        fillShape(vx, cy, vw, vh, vrad, 'rgba(238,186,202,0.88)');
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(vx + 22, cy + vh / 2, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(160,80,120,0.85)';
        ctx.beginPath();
        ctx.moveTo(vx + 18, cy + vh / 2 - 6);
        ctx.lineTo(vx + 28, cy + vh / 2);
        ctx.lineTo(vx + 18, cy + vh / 2 + 6);
        ctx.closePath();
        ctx.fill();
        var bars = Math.max(6, Math.floor((vw - 96) / 5));
        var bx0 = vx + 44;
        ctx.fillStyle = 'rgba(160,80,120,0.55)';
        for (var bi = 0; bi < bars; bi++) {
          var bhgt = 6 + ((bi * 5 + 3) % 7) * 2;
          ctx.fillRect(bx0 + bi * 5, cy + (vh - bhgt) / 2, 2.5, bhgt);
        }
        ctx.fillStyle = 'rgba(80,60,70,0.72)';
        ctx.font = '11px ' + SHOT_FONT;
        ctx.textAlign = 'right';
        ctx.fillText(it.durText || '0:01', vx + vw - 10, cy + (vh - 11) / 2);
        ctx.textAlign = 'left';
        cy += vh;
      } else if (it.file) {
        var fw = it.bw, fh = it.bh, fx = mine ? edgeR - fw : edgeL;
        var frad = mine ? [18, 18, 4, 18] : [18, 18, 18, 4];
        fillShape(fx, cy, fw, fh, frad, it.color || (mine ? 'rgba(238,186,202,0.88)' : 'rgba(186,206,222,0.88)'));
        ctx.fillStyle = it.fg || '#333';
        ctx.font = '13.5px ' + SHOT_FONT;
        (it.fileLines || ['文件']).forEach(function(l, i) { ctx.fillText(l, fx + 12, cy + 10 + i * 18); });
        if (it.fileMeta) {
          ctx.globalAlpha = 0.6;
          ctx.font = '10.5px ' + SHOT_FONT;
          ctx.fillText(it.fileMeta, fx + 12, cy + fh - 16);
          ctx.globalAlpha = 1;
        }
        var ix = fx + fw - 44, iy = cy + 8;
        shotRound4(ctx, ix, iy, 26, 34, 2, 6, 2, 2);
        ctx.fillStyle = '#fdeef2';
        ctx.fill();
        ctx.strokeStyle = '#d98a9c';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#c06080';
        ctx.font = '700 8px ' + SHOT_FONT;
        ctx.textAlign = 'center';
        ctx.fillText(String((it.file && it.file.ext) || '').slice(0, 4).toUpperCase(), ix + 13, iy + 20);
        ctx.textAlign = 'left';
        cy += fh;
      } else if (!it.actionOnly) {
        var bw = it.bw, bh = it.bh, bx = mine ? edgeR - bw : edgeL;
        var rad = mine ? [18, 18, 4, 18] : [18, 18, 18, 4];
        fillShape(bx, cy, bw, bh, rad, it.color || (mine ? 'rgba(238,186,202,0.88)' : 'rgba(186,206,222,0.88)'));
        ctx.fillStyle = it.fg || '#333';
        ctx.font = fs + 'px ' + SHOT_FONT;
        it.lines.forEach(function(l, i) { ctx.fillText(l, bx + SHOT_BPX, cy + SHOT_BPY + 4 + i * lh); });
        cy += bh;
      } else if (it.beforeN && it.beforeN.length) {
        drawAv(avatar, mine ? W - pad - av : pad, top + it.h - av - (it.stamp ? 16 : 0), mine);
      }
      if (it.qlines) {
        cy += 6;
        var qx = mine ? edgeR - it.qw : edgeL;
        shotRound4(ctx, qx, cy, it.qw, it.qh, 6, 6, 6, 6);
        ctx.fillStyle = 'rgba(90,70,80,0.08)';
        ctx.fill();
        ctx.fillStyle = '#888';
        ctx.font = '12px ' + SHOT_FONT;
        it.qlines.forEach(function(l, i) { ctx.fillText(l, qx + 9, cy + 4 + i * 17); });
        cy += it.qh;
      }
      if (it.afterN && it.afterN.length) {
        drawNotes(it.afterN, mine, cy + 6);
        cy += 6 + shotNotesH(it.afterN);
      }
      if (it.trLines) {
        cy += 6;
        var tx = mine ? edgeR - it.trW : edgeL;
        shotRound4(ctx, tx, cy, it.trW, it.trH, 10, 10, 10, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.fill();
        ctx.fillStyle = '#555';
        ctx.font = '13px ' + SHOT_FONT;
        it.trLines.forEach(function(l, i) { ctx.fillText(l, tx + 11, cy + 7 + i * 20); });
      }
      if (it.stamp) {
        ctx.font = '10px ' + SHOT_FONT;
        ctx.fillStyle = '#777';
        ctx.textAlign = mine ? 'right' : 'left';
        ctx.fillText(it.stamp, mine ? edgeR : edgeL, top + it.h - 13);
        ctx.textAlign = 'left';
      }
    });

    var footY = H - 36;
    ctx.strokeStyle = 'rgba(90,70,80,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, footY + 0.5);
    ctx.lineTo(W - pad, footY + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#9a7d88';
    ctx.font = '12px ' + SHOT_FONT;
    ctx.textAlign = 'center';
    ctx.fillText('眠花糖机 · Muse', W / 2, footY + 12);
    ctx.textAlign = 'left';
    var url = c.toDataURL('image/png');
    if (url === 'data:,') throw new Error('截图画布无法导出');
    return url;
  });
}

var crSelShotBtn = document.getElementById('crSelShot');
if (crSelShotBtn) crSelShotBtn.addEventListener('click', function() {
  if (!msgSel || !msgSel.picked.length) return;
  var char = charList[openingChatCharIdx] || {};
  var drama = msgSel.listId === 'dramaMsgList';
  var els = selectableEls(msgSel.list).filter(function(el) { return el._msg && msgSel.picked.indexOf(el) >= 0; });
  var title = (char.charAlias || char.charName || '角色') + (drama ? ' · 剧情' : ' · 聊天');
  showToast('正在生成截图…', 'plain');
  Promise.resolve().then(function() {
    return makeMsgShot(els, char, title, drama);
  }).then(function(url) {
    exitMsgSelect();
    if (typeof openImgViewer === 'function') openImgViewer(url, { source: '与 ' + title.replace(' · ', ' 的'), author: '聊天截图' });
  }).catch(function(err) {
    console.warn('[Mphone] 截图失败:', err);
    showToast('✗ 截图没生成出来', 'error');
  });
});
