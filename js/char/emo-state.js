// 眠花糖机 v0.5 — 情绪状态机 + 亲密度
// · char.emoState：角色的当前情绪（代码管理的数据，不是提示词建议）
// · 情绪有惯性：每轮回复后从回复中提取情绪 → 和当前状态做衰减混合
// · 亲密度：char.intimacy，代码根据互动历史打分 → 决定行为区间
// · 只是数据 + 读写工具，不是独立引擎；reply.js / prompt.js / life.js 读写它

// =============================================
// 情绪维度：用 PAD 三维简化版（pleasure 愉悦、arousal 唤醒、dominance 主导）
// 值域 [-1, 1]，0 = 中性。角色人设可定义"基线情绪"（char.emoBaseline）
// =============================================
var EMO_DIMS = ['pleasure', 'arousal', 'dominance'];
var EMO_DEFAULT = { pleasure: 0, arousal: 0, dominance: 0 };

// 离散情绪 → PAD 映射表
var EMO_LABEL_MAP = {
  '开心':   { pleasure:  0.7, arousal:  0.4, dominance:  0.3 },
  '甜':     { pleasure:  0.8, arousal:  0.3, dominance:  0.1 },
  '兴奋':   { pleasure:  0.6, arousal:  0.8, dominance:  0.4 },
  '安心':   { pleasure:  0.5, arousal: -0.3, dominance:  0.2 },
  '平静':   { pleasure:  0.2, arousal: -0.4, dominance:  0.0 },
  '害羞':   { pleasure:  0.3, arousal:  0.5, dominance: -0.4 },
  '好笑':   { pleasure:  0.6, arousal:  0.5, dominance:  0.3 },
  '骄傲':   { pleasure:  0.5, arousal:  0.3, dominance:  0.6 },
  '想念':   { pleasure:  0.0, arousal:  0.3, dominance: -0.2 },
  '委屈':   { pleasure: -0.5, arousal:  0.3, dominance: -0.5 },
  '难过':   { pleasure: -0.6, arousal: -0.2, dominance: -0.3 },
  '心疼':   { pleasure: -0.3, arousal:  0.2, dominance:  0.1 },
  '生气':   { pleasure: -0.6, arousal:  0.7, dominance:  0.5 },
  '害怕':   { pleasure: -0.5, arousal:  0.6, dominance: -0.6 },
  '烦躁':   { pleasure: -0.4, arousal:  0.5, dominance:  0.2 },
  '疲惫':   { pleasure: -0.2, arousal: -0.6, dominance: -0.2 },
  '无聊':   { pleasure: -0.2, arousal: -0.5, dominance:  0.0 },
  '吃醋':   { pleasure: -0.4, arousal:  0.5, dominance: -0.2 },
  '感动':   { pleasure:  0.7, arousal:  0.4, dominance: -0.1 },
  '紧张':   { pleasure: -0.3, arousal:  0.7, dominance: -0.4 }
};
var EMO_LABELS = Object.keys(EMO_LABEL_MAP);

// ---------- 读写当前情绪 ----------
function emoGet(char) {
  if (!char) return Object.assign({}, EMO_DEFAULT);
  if (!char.emoState) char.emoState = Object.assign({}, char.emoBaseline || EMO_DEFAULT, { label: '', intensity: 0, updatedAt: 0 });
  return char.emoState;
}
function emoSet(char, state) {
  if (!char) return;
  char.emoState = Object.assign(emoGet(char), state, { updatedAt: Date.now() });
}

// ---------- 情绪惯性：新情绪和旧情绪混合 ----------
var EMO_INERTIA = 0.6;
var EMO_INTENSITY_BONUS = 0.15;
function emoMerge(char, newLabel, newIntensity) {
  var old = emoGet(char);
  var target = EMO_LABEL_MAP[newLabel];
  if (!target) return old;
  newIntensity = Math.max(1, Math.min(3, parseInt(newIntensity, 10) || 2));
  var factor = newIntensity / 3;
  var oldInertia = Math.min(0.85, EMO_INERTIA + EMO_INTENSITY_BONUS * ((old.intensity || 0) / 3));
  var elapsed = Date.now() - (old.updatedAt || 0);
  var decay = Math.exp(-elapsed / (30 * 60000) * 0.693);
  var effectiveInertia = oldInertia * decay;
  var state = { label: newLabel, intensity: newIntensity };
  EMO_DIMS.forEach(function(d) {
    var baseline = (char.emoBaseline || EMO_DEFAULT)[d] || 0;
    var oldVal = old[d] || baseline;
    var newVal = target[d] * factor;
    var mixed = oldVal * effectiveInertia + newVal * (1 - effectiveInertia);
    mixed = mixed * 0.95 + baseline * 0.05;
    state[d] = Math.max(-1, Math.min(1, Math.round(mixed * 100) / 100));
  });
  emoSet(char, state);
  return char.emoState;
}

// ---------- PAD → 人类可读描述（给提示词用） ----------
function emoDescribe(char) {
  var s = emoGet(char);
  if (!s.label && !s.updatedAt) return '';
  var parts = [];
  if (s.label) {
    var iWord = s.intensity >= 3 ? '非常' : s.intensity >= 2 ? '有点' : '隐约';
    parts.push(iWord + s.label);
  }
  if (s.arousal > 0.4) parts.push('情绪比较激动');
  else if (s.arousal < -0.4) parts.push('情绪比较低沉');
  if (s.dominance > 0.4) parts.push('态度比较强势');
  else if (s.dominance < -0.4) parts.push('态度比较被动');
  return parts.join('，');
}

// ---------- 从回复中提取情绪标签 ----------
var EMO_TAG_RE = /<情绪(?:\s+([^>]*?))?\s*\/?>(?:([^<]*)<\/情绪>)?/gi;
function emoExtractTag(char, text) {
  var found = null;
  text = String(text || '').replace(EMO_TAG_RE, function(_, attrs, body) {
    var label = '', intensity = 2;
    if (attrs) {
      var lm = attrs.match(/标签\s*=\s*["'""]?([^"'"">\s]+)/);
      var im = attrs.match(/强度\s*=\s*["'""]?([123])/);
      if (lm) label = lm[1];
      if (im) intensity = parseInt(im[1], 10);
    }
    if (!label && body) label = body.trim();
    if (label && EMO_LABEL_MAP[label]) found = { label: label, intensity: intensity };
    return '';
  });
  if (found) emoMerge(char, found.label, found.intensity);
  return text;
}

// ---------- 情绪关键词粗猜（模型忘了写标签时用回复正文猜） ----------
var EMO_GUESS_RE = {
  '开心': /哈哈|嘻嘻|太好了|开心|好开心|耶|棒/,
  '甜':   /喜欢你|爱你|亲亲|抱抱|么么|贴贴|宝贝/,
  '生气': /生气|气死|烦死|讨厌|火大|滚/,
  '难过': /难过|伤心|失落|想哭|心情不好|哭了/,
  '害羞': /害羞|脸红|不好意思|羞/,
  '委屈': /委屈|凭什么|冤枉|不公平/,
  '想念': /想你|想念|好久没|好想/,
  '害怕': /害怕|好怕|吓死|恐怖/,
  '疲惫': /好累|累死|困死|好困|好烦/,
  '好笑': /笑死|hhh|233|哈哈哈|好好笑/,
  '吃醋': /吃醋|酸了|你和谁|跟谁/,
  '感动': /感动|好感动|眼眶|泪目/
};
function emoGuessFromText(text) {
  text = String(text || '');
  for (var label in EMO_GUESS_RE) {
    if (EMO_GUESS_RE[label].test(text)) return label;
  }
  return '';
}

// ---------- 情绪提示词注入（prompt.js 调用） ----------
function emoPromptLines(char) {
  var desc = emoDescribe(char);
  if (!desc) return '';
  return '你现在的心情：' + desc + '。情绪有惯性——不会因为对方一句话就立刻切换，刚才的心情会带进这次回复。\n' +
    '在全部消息最后另起一行写 <情绪 标签="' + EMO_LABELS.slice(0, 8).join('|') + '|…" 强度="1|2|3"/>，' +
    '标签选最贴合你此刻心情的一个词，强度 1=隐约 2=明显 3=强烈。这行用户看不到。';
}
function emoWriteRule() {
  return '在全部消息最后另起一行写 <情绪 标签="' + EMO_LABELS.slice(0, 8).join('|') + '|…" 强度="1|2|3"/>，' +
    '标签选最贴合你此刻心情的一个词（' + EMO_LABELS.join('、') + '），强度 1=隐约 2=明显 3=强烈。这行用户看不到。';
}

// =============================================
// 亲密度系统
// char.intimacy = { score, level, updatedAt }
// score ∈ [0, 100]，由代码根据互动历史计算
// =============================================
var INTIMACY_LEVELS = [
  { name: 'stranger',      min:  0, label: '陌生' },
  { name: 'acquaintance',  min: 15, label: '认识' },
  { name: 'friend',        min: 35, label: '熟悉' },
  { name: 'close',         min: 60, label: '亲近' },
  { name: 'intimate',      min: 80, label: '亲密' }
];
function intimacyGet(char) {
  if (!char) return { score: 0, level: 'stranger', updatedAt: 0 };
  if (!char.intimacy) char.intimacy = { score: 0, level: 'stranger', updatedAt: 0 };
  return char.intimacy;
}
function intimacyLevel(score) {
  for (var i = INTIMACY_LEVELS.length - 1; i >= 0; i--) {
    if (score >= INTIMACY_LEVELS[i].min) return INTIMACY_LEVELS[i];
  }
  return INTIMACY_LEVELS[0];
}
function intimacyLevelLabel(char) {
  return intimacyLevel(intimacyGet(char).score).label;
}

// ---------- 亲密度增长：每次互动后调用 ----------
function intimacyUpdate(char, hist) {
  if (!char || !hist || !hist.length) return;
  var itm = intimacyGet(char), now = Date.now(), delta = 0.3;
  // 连续天数奖励
  var daySet = {}, lim = Math.max(0, hist.length - 200);
  for (var i = hist.length - 1; i >= lim; i--) {
    if (hist[i].time) daySet[new Date(hist[i].time).toDateString()] = 1;
  }
  var recent7 = 0;
  for (var d = 0; d < 7; d++) {
    if (daySet[new Date(now - d * 86400000).toDateString()]) recent7++;
  }
  if (recent7 >= 5) delta += 0.5;
  else if (recent7 >= 3) delta += 0.2;
  // 情绪共鸣
  var emo = emoGet(char);
  if (emo.pleasure > 0.3) delta += 0.2;
  if (emo.pleasure < -0.4 && emo.arousal > 0.3) delta -= 0.3;
  // 记忆数量
  var memCount = (typeof memList === 'function' ? memList(char.id) : []).length;
  if (memCount > 20) delta += 0.2;
  if (memCount > 50) delta += 0.1;
  // 时间衰减
  var daysSince = (now - (itm.updatedAt || 0)) / 86400000;
  if (daysSince > 3) delta -= Math.min(5, (daysSince - 3) * 0.5);
  var newScore = Math.max(0, Math.min(100, itm.score + delta));
  char.intimacy = { score: Math.round(newScore * 10) / 10, level: intimacyLevel(newScore).name, updatedAt: now };
}

// ---------- 亲密度 → 行为区间（给提示词用） ----------
function intimacyBehaviorGuide(char) {
  var lv = intimacyLevel(intimacyGet(char).score);
  switch (lv.name) {
    case 'stranger':     return '你们还不太熟。保持礼貌和适当距离，不要用亲昵的称呼或过于主动。';
    case 'acquaintance': return '你们认识了但还不算很熟。可以友善、偶尔开玩笑，但不要太黏或太直接表达感情。';
    case 'friend':       return '你们已经比较熟了。可以开玩笑、吐槽、分享日常，但在亲密举动上还是保持分寸。';
    case 'close':        return '你们很亲近。可以用亲昵一点的语气，主动关心，偶尔撒娇或耍赖，可以自然地提起共同记忆。';
    case 'intimate':     return '你们非常亲密。可以用昵称、自然地表达想念和依赖，主动提起你们之间的回忆和约定，可以在合适的时候任性一点。';
    default:             return '';
  }
}

// ---------- 共同记忆回调：在合适时机主动提起共同回忆 ----------
function emoMemoryCallback(char) {
  if (!char || typeof memList !== 'function') return '';
  if (intimacyGet(char).score < 35) return '';
  var emo = emoGet(char);
  var memories = memList(char.id).filter(function(m) { return m.type === 'precious' || m.type === 'long'; });
  if (!memories.length) return '';
  var scored = memories.map(function(m) {
    var s = 0;
    if (m.emo && emo.label && m.emo === emo.label) s += 0.5;
    var target = EMO_LABEL_MAP[m.emo];
    if (target) {
      var diff = EMO_DIMS.reduce(function(sum, d) { return sum + Math.abs((emo[d] || 0) - target[d]); }, 0);
      s += Math.max(0, 1 - diff / 3) * 0.3;
    }
    if (m.type === 'precious') s += 0.2;
    if (m.lastHit && Date.now() - m.lastHit < 3 * 86400000) s -= 0.4;
    return { m: m, s: s };
  }).filter(function(x) { return x.s > 0.2; }).sort(function(a, b) { return b.s - a.s; });
  if (!scored.length) return '';
  var pick = scored[0].m;
  return '你心里此刻隐约想起了一件事：' + (pick.cues && pick.cues.length ? '〔' + pick.cues.slice(0, 3).join(' · ') + '〕' : '') +
    pick.text.slice(0, 80) + '——如果和眼前的对话有关，可以自然地提起。';
}

