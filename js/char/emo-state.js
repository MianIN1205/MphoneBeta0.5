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

// ---------- 情绪惯性：新情绪和旧情绪混合（v0.5 暮色感知：用灵摆引擎驱动三维 PAD） ----------
var EMO_INERTIA = 0.6;
var EMO_INTENSITY_BONUS = 0.15;
function emoMerge(char, newLabel, newIntensity) {
  var old = emoGet(char);
  var target = EMO_LABEL_MAP[newLabel];
  if (!target) return old;
  newIntensity = Math.max(1, Math.min(3, parseInt(newIntensity, 10) || 2));
  var factor = newIntensity / 3;
  var state = { label: newLabel, intensity: newIntensity };

  // 如果灵摆引擎可用，用 pendulum 驱动每个 PAD 维度
  if (typeof pendulum === 'function') {
    if (!old._pend) old._pend = {};
    EMO_DIMS.forEach(function(d) {
      if (!old._pend[d]) old._pend[d] = Object.assign(pendulumInit(old[d] ?? (char.emoBaseline || EMO_DEFAULT)[d] ?? 0), { updatedAt: old.updatedAt || Date.now() });
      var push = target[d] * factor;
      var baseline = (char.emoBaseline || EMO_DEFAULT)[d] || 0;
      pendulum(old._pend[d], push, { inertia: EMO_INERTIA, halfLife: PEND_HALF_LIFE, min: -1, max: 1 });
      var mixed = old._pend[d].value * 0.95 + baseline * 0.05;
      state[d] = Math.max(-1, Math.min(1, Math.round(mixed * 100) / 100));
    });
    state._pend = old._pend;
  } else {
    // 回退：原始手写惯性混合
    var oldInertia = Math.min(0.85, EMO_INERTIA + EMO_INTENSITY_BONUS * ((old.intensity || 0) / 3));
    var elapsed = Date.now() - (old.updatedAt || 0);
    var decay = Math.exp(-elapsed / (30 * 60000) * 0.693);
    var effectiveInertia = oldInertia * decay;
    EMO_DIMS.forEach(function(d) {
      var baseline = (char.emoBaseline || EMO_DEFAULT)[d] || 0;
      var oldVal = old[d] || baseline;
      var newVal = target[d] * factor;
      var mixed = oldVal * effectiveInertia + newVal * (1 - effectiveInertia);
      mixed = mixed * 0.95 + baseline * 0.05;
      state[d] = Math.max(-1, Math.min(1, Math.round(mixed * 100) / 100));
    });
  }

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
// 记录当轮信号，读数时自然回落，历史卡片保留当轮的快照。
var TWILIGHT_METRIC_HALF_LIFE = { desire: 60, anxiety: 120 };
var ANXIETY_KINDS = ['期待', '等待', '担忧', '回避'];
function twilightMetricValue(char, key, now) {
  var saved = char && char.emoState && char.emoState[key];
  if (!saved || !Number.isFinite(saved.value) || !Number.isFinite(saved.at)) return 0;
  var minutes = Math.max(0, now - saved.at) / 60000;
  return Math.max(0, Math.min(100, Math.round(saved.value * Math.pow(0.5, minutes / TWILIGHT_METRIC_HALF_LIFE[key]))));
}
function twilightAnxietyStage(score) {
  if (score >= 90) return '很想现在确认';
  if (score >= 80) return '很难放下，想尽快联系';
  if (score >= 60) return '会经常想这件事';
  if (score >= 40) return '时不时想起';
  if (score >= 20) return '在意但可以暂时不管';
  return '微微挂心';
}
function twilightAnxietyHint(char, now) {
  var anxiety = char.emoState && char.emoState.anxiety;
  var score = twilightMetricValue(char, 'anxiety', now);
  if (!score) return '';
  var reason = anxiety && anxiety.reason;
  return (reason ? '你牵挂的事是「' + reason + '」。' : '') + '此刻你' + twilightAnxietyStage(score) +
    '。如果和眼前的话题有关，可以自然带到，避免重复追问。';
}
function twilightReadMetrics(char, attrs) {
  function attr(name) {
    var result = attrs.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*"([^"]*)"'));
    return result ? result[1].trim() : '';
  }
  var now = Date.now(), patch = {};
  Object.entries({ desire: '欲望', anxiety: '焦虑' }).forEach(function(pair) {
    var key = pair[0], signal = attr(pair[1]);
    if (!/^(?:100|[0-9]{1,2})$/.test(signal)) return;
    var previous = char.emoState && char.emoState[key];
    var next = Number(signal);
    var value = previous && next !== 0 ? Math.round(0.35 * twilightMetricValue(char, key, now) + 0.65 * next) : next;
    patch[key] = { value: value, at: now };
    var kind = attr('焦虑类型');
    if (key === 'anxiety' && value && ANXIETY_KINDS.includes(kind)) {
      patch[key].kind = kind;
      patch[key].reason = Array.from(attr('牵挂')).slice(0, 24).join('');
    }
  });
  if (Object.keys(patch).length) Object.assign(emoGet(char), patch);
}
function emoExtractTag(char, text) {
  var found = null, metricAttrs = '';
  text = String(text || '').replace(EMO_TAG_RE, function(_, attrs, body) {
    var label = '', intensity = 2;
    if (attrs) {
      if (/(?:^|\s)(?:欲望|焦虑)\s*=/.test(attrs)) metricAttrs = attrs;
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
  if (char && metricAttrs) twilightReadMetrics(char, metricAttrs);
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
  return '你现在的心情：' + desc + '。上一轮的心境可以自然延续，随着眼前的对话变化。';
}
function emoWriteRule() {
  return '在全部消息最后另起一行写 <情绪 标签="' + EMO_LABELS.slice(0, 8).join('|') + '|…" 强度="1|2|3" 欲望="0" 焦虑="0" 焦虑类型="等待" 牵挂="等消息"/>，' +
    '标签选最贴合你此刻心情的一个词（' + EMO_LABELS.join('、') + '），强度 1=隐约 2=明显 3=强烈。欲望是成年角色当下的性欲强度 0–100，与好感、想念或普通兴奋分开。默认 0，没有明确成年设定或当前语境没有这方面信号时写 0。焦虑是角色对不确定结果的心理牵挂 0–100，焦虑类型选期待、等待、担忧、回避之一。低于 20 是微微挂心，20–39 在意但可以暂时不管，40–59 时不时想起，60–79 会经常想这件事，80–89 很难放下、想尽快联系，90–100 很想现在确认；无明显牵挂时写 0。焦虑大于 0 且有明确对象时，用「牵挂」简短说明，例如等面试结果、担心朋友没到家。只概括本轮已知的事情，最多 24 字。这是隐藏数值，保持正文自然。这行用户看不到。';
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
  // 同一条用户消息只积累一次。重试回复与单方面的主动消息不会重复加分。
  var latest = null;
  for (var j = hist.length - 1; j >= 0; j--) {
    if (hist[j].role === 'user' && hist[j].time && !userMsgHiddenFromChar(hist[j])) { latest = hist[j]; break; }
  }
  if (!latest || latest.time <= (itm.lastUserAt || 0)) return;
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
  var daysSince = (now - (itm.updatedAt || now)) / 86400000;
  if (daysSince > 3) delta -= Math.min(5, (daysSince - 3) * 0.5);
  var newScore = Math.max(0, Math.min(100, itm.score + delta));
  char.intimacy = { score: Math.round(newScore * 10) / 10, level: intimacyLevel(newScore).name, updatedAt: now, lastUserAt: latest.time };
}

// ---------- 亲密度 → 行为区间（给提示词用） ----------
function intimacyBehaviorGuide(char) {
  var state = char && char.intimacy;
  if (!state || !state.updatedAt || !Number.isFinite(state.score) || state.score < 35) return '';
  return '互动积累：' + intimacyLevel(state.score).label + '。这只反映互动记录，双方关系、称呼和相处分寸以角色资料及当下对话为准。';
}

// ---------- 共同记忆回调：在合适时机主动提起共同回忆 ----------
function emoMemoryCallback(char) {
  if (!char || typeof memCurrent !== 'function') return '';
  var cfg = memCfgOf(char);
  if (!cfg.on || !cfg.read) return '';
  if (intimacyGet(char).score < 35) return '';
  var emo = emoGet(char);
  var memories = memCurrent(char.id).filter(function(m) { return m.type === 'precious' || m.type === 'long'; });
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
    if (m.lastReplyAt && Date.now() - m.lastReplyAt < 3 * 86400000) s -= 0.4;
    return { m: m, s: s };
  }).filter(function(x) { return x.s > 0.2; }).sort(function(a, b) { return b.s - a.s; });
  if (!scored.length) return '';
  var pick = scored[0].m;
  return '你心里此刻隐约想起了一件事：' + (pick.cues && pick.cues.length ? '〔' + pick.cues.slice(0, 3).join(' · ') + '〕' : '') +
    pick.text.slice(0, 80) + '——如果和眼前的对话有关，可以自然地提起。';
}

// =============================================
// 暮色感知系统 · 系统状态栏
// 四项数值由程序计算，角色回复里的位置、活动和心声另存为短文字。
// =============================================

// ---------- 心情 0–100 映射 ----------
var MOOD_PLEASURE_WEIGHT   = 50;    // 待调
var MOOD_AROUSAL_WEIGHT    = 5;     // 待调
var MOOD_DOMINANCE_PENALTY = 3;     // 待调

function moodScore(char) {
  var s = emoGet(char);
  var p = s.pleasure || 0, a = s.arousal || 0, d = s.dominance || 0;
  var raw = (p + 1) * MOOD_PLEASURE_WEIGHT + a * MOOD_AROUSAL_WEIGHT - Math.abs(d) * MOOD_DOMINANCE_PENALTY;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

// ---------- 系统状态栏四个值 ----------
function systemStatusValues(char) {
  var now = Date.now();
  return {
    mood:     moodScore(char),
    intimacy: Math.round(intimacyGet(char).score),
    desire:   twilightMetricValue(char, 'desire', now),
    anxiety:  twilightMetricValue(char, 'anxiety', now)
  };
}

// ---------- 判断是否走系统状态栏 ----------
function isSystemStatus(char) {
  if (!char || char.builtinAssistant || char.isGroup) return false;
  var look = char.look || {};
  if ('statusOn' in look && !look.statusOn) return false;
  var settings = Object.assign({}, DEFAULT_LOOK, look);
  if (settings.statusCss && !statusPresets.some(function(p) {
    return p.systemStyle && p.css === settings.statusCss && JSON.stringify(statusPresetSpec(p)) === JSON.stringify(statusSpec(settings));
  })) return false;
  var spec = statusSpec(settings);
  if (!spec) return false;
  // 旧角色可能保留原始模板，也可能存的是点击「默认」后生成的正则。
  if (typeof statusBuiltin === 'function' && JSON.stringify(spec) === JSON.stringify(statusPresetSpec(statusBuiltin()))) return true;
  return !look.statusFind && !look.statusRules &&
    settings.statusTpl === DEFAULT_LOOK.statusTpl && settings.statusFields === DEFAULT_LOOK.statusFields;
}

// ---------- 系统状态栏 HTML 渲染 ----------
function readSystemStatusNotes(raw) {
  var notes = {}, fields = { 天气: 'weather', 位置: 'place', 地点: 'place', 在哪里: 'place', 在做什么: 'activity', 正在做什么: 'activity', 心情: 'mood', 心声: 'thought', 心里话: 'thought' };
  var limits = { weather: 20, place: 18, activity: 30, mood: 26, thought: 60 };
  String(raw || '').split(/[\r\n|｜]+/).forEach(function(line) {
    var match = line.match(/^\s*(天气|位置|地点|在哪里|在做什么|正在做什么|心情|心声|心里话)\s*[：:]\s*(.*?)\s*$/);
    if (!match || !match[2] || /^[.…—–-]+$/.test(match[2])) return;
    var key = fields[match[1]];
    notes[key] = Array.from(match[2]).slice(0, limits[key]).join('');
  });
  return notes;
}

function systemStatusHtml(char, notes) {
  notes = notes || {};
  var vals = systemStatusValues(char);
  var labels = { mood: '心情', intimacy: '好感度', desire: '欲望', anxiety: '焦虑' };
  var time = dayPart(zoneParts(Date.now(), charTimeZone(char)).h);
  var fields = {
    char: char.charName || char.charAlias || '',
    天气: notes.weather || time,
    心情: notes.mood || emoDescribe(char) || '—',
    位置: notes.place || '—',
    在做什么: notes.activity || '—',
    心里话: notes.thought || ''
  };

  function meter(key) {
    var value = Math.max(0, Math.min(100, Number(vals[key]) || 0));
    return '<span class="ss-meter ss-meter-' + key + '" role="meter" aria-label="' + labels[key] +
      '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '"><i style="width:' + value + '%"></i></span>';
  }

  var anxiety = char.emoState && char.emoState.anxiety;
  var anxietyKind = vals.anxiety && anxiety && ANXIETY_KINDS.includes(anxiety.kind) ? anxiety.kind : '';
  var concern = anxietyKind && [anxietyKind, anxiety.reason].filter(Boolean).join(' · ');
  var summary = ['intimacy', 'desire', 'anxiety'].map(function(key) {
    return '<div class="ss-metric"><span class="k">' + labels[key] + '</span><span>' + vals[key] + '</span>' +
      meter(key) + '</div>';
  }).join('');
  // 复用旧默认模板的标题、天气徽章、正文和心里话。仅替换数值布局。
  var oldScore = '<div class="row"><span class="k">好感度</span><span>{{好感度}} / 100</span></div>\n' +
    '<div class="bar"><i style="width:{{好感度}}%"></i></div>';
  var styles = [
    ':host,.box{white-space:normal}.row>span:last-child,.ft{min-width:0;overflow-wrap:anywhere}',
    '.ss-mood{display:flex;align-items:center;gap:5px;flex-wrap:wrap}',
    '.ss-meter{display:inline-block;width:44px;max-width:100%;height:4px;border-radius:4px;background:#f3dde3;overflow:hidden;flex-shrink:0}',
    '.ss-meter i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#f6a5b8,#e06b8b)}',
    '.ss-meter-mood{width:28px;background:#e0eaf8}.ss-meter-mood i{background:linear-gradient(90deg,#9bbfeb,#6b9be0)}',
    '.ss-meter-desire{background:#eae2fa}.ss-meter-desire i{background:linear-gradient(90deg,#c2adf4,#9a7cda)}',
    '.ss-meter-anxiety{background:#fae7da}.ss-meter-anxiety i{background:linear-gradient(90deg,#f6c5a5,#e09b6b)}',
    '.ss-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:5px 0 0}',
    '.ss-metric{display:flex;align-items:center;gap:4px;min-width:0;font-size:11px;white-space:nowrap}',
    '.ss-metric .k{width:auto}.ss-metric .ss-meter{flex:0 1 40px;min-width:0}'
  ].join('');
  var template = DEFAULT_STATUS_TPL.replace('</style>\n', styles + '</style>')
    .replace('<span>{{心情}}</span>', '<span class="ss-mood"><span>' + vals.mood + '</span>' + meter('mood') + '<span>{{心情}}</span></span>')
    .replace(oldScore, '<div class="ss-metrics">' + summary + '</div>' +
      (concern ? '<div class="row"><span class="k">牵挂</span><span>' + escHtmlAsset(concern) + '</span></div>' : ''));
  if (!notes.thought) template = template.replace('<div class="ft">「{{心里话}}」</div>', '');
  return template.replace(/\{\{([^{}]+)\}\}/g, function(_, key) { return escHtmlAsset(fields[key] || ''); });
}
