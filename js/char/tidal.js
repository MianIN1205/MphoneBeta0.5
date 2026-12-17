// 眠花糖机 v0.5 — 四 Aces 节奏感知（暮色感知系统 · 第一层）
// 四张小阿尔卡纳 Ace 感知用户沟通节奏的四个维度：
//   wands      (权杖) — 消息频率（快/慢）
//   cups       (圣杯) — 消息长度（长/短）
//   swords     (宝剑) — 语气强度（激烈/平缓）
//   pentacles  (星币) — 话题连续性（深入/跳跃）
// 每个维度是一个 0–100 灵摆，50 = 中性
// 只看最近 TIDAL_WINDOW 条用户消息
// 偏离中位才向 prompt 注入一小段文字

// ── 常量（待调） ──
var TIDAL_LONG_LENGTH = 30;
var TIDAL_BREAK_HOURS = 2;
var TIDAL_WINDOW = 20;    // 取最近多少条用户消息
var TIDAL_LOW    = 30;    // 灵摆值 ≤ 此值 → 偏低
var TIDAL_HIGH   = 70;    // 灵摆值 ≥ 此值 → 偏高

// ── 灵摆选项（覆盖 pendulum 默认） ──
var TIDAL_PEND_OPTS = { inertia: 0.5, halfLife: 20 * 60000, resoStep: 0.08, resoMax: 0.25, min: 0, max: 100 };

// ── 节奏计算 ──
// 从历史里取最近 N 条用户消息
function twilightUserMessages(hist) {
  var out = [], now = Date.now();
  for (var i = hist.length - 1; i >= 0 && out.length < TIDAL_WINDOW; i--) {
    var message = hist[i];
    if (message.callLog || message.forward) break;
    if (message.role !== 'user' || userMsgHiddenFromChar(message) || message.recalled ||
        message.whisperChat || message.note || message.action || message.cal || message.narr || message.pat || message.privateCard ||
        message.game || message.play || message.file || message.sticker || message.textImg || message.imgSrc) continue;
    var content = message.voice ? message.transcript : message.content;
    if (typeof content !== 'string' || !content.trim()) continue;
    // 离开较久后重新观察，避免昨天的节奏被当成此刻的状态。
    if (message.time && (out.length ? out[0].time : now) - message.time >= TIDAL_BREAK_HOURS * 3600000) break;
    out.unshift({ content: content.trim(), time: message.time });
  }
  return out;
}

// wands: 消息间隔 → 频率。间隔短 → 高，间隔长 → 低
function _tidalWands(msgs) {
  if (msgs.length < 2) return 50;
  var gaps = [];
  for (var i = 1; i < msgs.length; i++) {
    if (!msgs[i].time || !msgs[i - 1].time) continue;
    var g = msgs[i].time - msgs[i - 1].time;
    if (g > 0) gaps.push(g);
  }
  if (!gaps.length) return 50;
  var median = gaps.sort(function(a, b) { return a - b; })[Math.floor(gaps.length / 2)];
  // 1 分钟以内 → 90，10 分钟 → 50，1 小时以上 → 10
  if (median <= 60000) return 90;
  if (median >= 3600000) return 10;
  return Math.round(90 - (median - 60000) / (3600000 - 60000) * 80);
}

// cups: 消息平均长度。长 → 高
function _tidalCups(msgs) {
  if (!msgs.length) return 50;
  var total = msgs.reduce(function(s, m) { return s + (m.content || '').length; }, 0);
  var avg = total / msgs.length;
  // 5 字以内 → 20，30 字 → 50，100 字以上 → 90
  if (avg <= 5) return 20;
  if (avg >= 100) return 90;
  return Math.round(20 + (avg - 5) / 95 * 70);
}

// swords: 感叹号 + 问号密度。多 → 高
function _tidalSwords(msgs) {
  if (!msgs.length) return 50;
  var puncts = 0, chars = 0;
  msgs.forEach(function(m) {
    var t = m.content || '';
    chars += t.length;
    puncts += (t.match(/[！!？?]/g) || []).length;
  });
  if (!chars) return 50;
  var density = puncts / chars;
  // 0% → 30，5% → 50，15%+ → 85
  if (density <= 0) return 30;
  if (density >= 0.15) return 85;
  return Math.round(30 + density / 0.15 * 55);
}

// pentacles: 话题连续性 — 相邻消息重复词比例。高 → 深入
function _tidalPentacles(msgs) {
  if (msgs.length < 2) return 50;
  var overlaps = 0, pairs = 0;
  for (var i = 1; i < msgs.length; i++) {
    var prev = _tidalWords(msgs[i - 1].content || '');
    var curr = _tidalWords(msgs[i].content || '');
    if (!prev.length || !curr.length) continue;
    var set = Object.create(null);
    prev.forEach(function(w) { set[w] = 1; });
    var hit = curr.filter(function(w) { return set[w]; }).length;
    overlaps += hit / Math.max(curr.length, 1);
    pairs++;
  }
  if (!pairs) return 50;
  var ratio = overlaps / pairs;
  // 0 → 20, 0.3 → 50, 0.6+ → 85
  return Math.round(Math.min(85, Math.max(20, 20 + ratio / 0.6 * 65)));
}

// 简易分词（中文按字、英文按空格，去停用词）
function _tidalWords(text) {
  text = String(text || '');
  var stops = '的了是在我你他她它有个这那不就也都';
  // 英文单词
  var en = text.match(/[a-zA-Z]{2,}/g) || [];
  // 中文双字
  var cn = [];
  var cleaned = text.replace(/[a-zA-Z0-9\s.,!?！？，。、；：""''（）《》【】\-—…～~\n\r]/g, '');
  for (var i = 0; i < cleaned.length - 1; i++) {
    var pair = cleaned[i] + cleaned[i + 1];
    if (stops.indexOf(cleaned[i]) < 0 && stops.indexOf(cleaned[i + 1]) < 0) cn.push(pair);
  }
  return en.concat(cn);
}

// 按消息条数描述，不把一次连发当作多轮对话。
function tidalLengthHint(msgs) {
  var lengths = msgs.map(function(m) { return m.content.length; });
  var last = lengths[lengths.length - 1];
  var longer = last >= TIDAL_LONG_LENGTH;
  var n = 0;
  for (var i = lengths.length - 1; i >= 0; i--) {
    if (longer ? lengths[i] < TIDAL_LONG_LENGTH : lengths[i] > 10) break;
    n++;
  }
  if (n >= 3) {
    var before = lengths.slice(0, -n).slice(-6);
    var opposite = before.filter(function(len) {
      return longer ? len <= 10 : len >= TIDAL_LONG_LENGTH;
    }).length;
    var change = before.length >= 3 && opposite >= before.length * 0.75;
    var prefix = change ? (longer ? '此前多是短句，' : '此前多是长消息，') : '';
    return prefix + '最近连续' + n + '条' + (longer ? '消息较长' : '都是短句');
  }
  // 近期刚转向时不沿用旧的长短判断。
  return '';
}

// 用当前可见消息重建灵摆，撤回、改字以及重复预览都不会沿用旧判断。
function tidalPromptText(msgs) {
  if (msgs.length < 2) return '';
  var lengthHint = tidalLengthHint(msgs);
  var dimensions = [
    [_tidalWands, '近期发消息的间隔较长', '近期发消息的间隔较短'],
    [_tidalCups, '近期多是短句', '近期消息较长'],
    [_tidalSwords, '', '近期问号或感叹号较多'],
    [_tidalPentacles, '', '相邻消息里反复出现相同词语']
  ];
  return dimensions.map(function(dimension) {
    var state = pendulumInit(50);
    state.updatedAt = msgs[0].time || 0;
    for (var i = 1; i < msgs.length; i++) {
      var now = msgs[i].time || state.updatedAt;
      var opt = Object.assign({ now: now }, TIDAL_PEND_OPTS);
      pendulum(state, dimension[0](msgs.slice(0, i + 1)), opt);
    }
    if (dimension[0] === _tidalCups) {
      if (lengthHint) return lengthHint;
      var lastLength = msgs[msgs.length - 1].content.length;
      var tail = msgs.slice(-6);
      if (state.value <= TIDAL_LOW && tail.filter(function(m) { return m.content.length <= 10; }).length <= tail.length / 2) return "";
      if (state.value >= TIDAL_HIGH && tail.filter(function(m) { return m.content.length >= TIDAL_LONG_LENGTH; }).length <= tail.length / 2) return "";
      if (lastLength >= TIDAL_LONG_LENGTH && state.value <= TIDAL_LOW) return '';
      if (lastLength < TIDAL_LONG_LENGTH && state.value >= TIDAL_HIGH) return '';
    }
    return state.value <= TIDAL_LOW ? dimension[1] : state.value >= TIDAL_HIGH ? dimension[2] : '';
  }).filter(Boolean).join('；');
}
