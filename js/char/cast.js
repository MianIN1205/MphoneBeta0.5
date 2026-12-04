// 眠花糖机 v0.5 — 六张大阿尔卡纳，用可见的聊天线索描述此刻的氛围
var CAST_MOON_LENGTH = 30;
var CAST_STAR_WINDOW = 6;
var CAST_JUSTICE_LENGTH = 50;
var CAST_HERMIT_HOURS = 2;
var CAST_LOVERS_RE = /亲亲|抱抱|贴贴|想你了|哄我|要抱抱|想抱|想要你陪/i;

function castPromptText(msgs) {
  if (!msgs.length) return '';
  var recent = msgs.slice(-CAST_STAR_WINDOW);
  var last = recent[recent.length - 1];
  // 隐者：用当前时间检查最近一条，用户回来后立即解除旧判断。
  if (last.time && Date.now() - last.time >= CAST_HERMIT_HOURS * 3600000) return '距离上条可见消息已有一段时间';
  var signals = [];
  if (CAST_LOVERS_RE.test(last.content)) signals.push('最后一条用了亲昵的表达');
  if (/[？?]/.test(last.content) && recent.filter(function(m) { return /[？?]/.test(m.content); }).length >= 2) {
    signals.push('最近几条里有多条提问');
  }
  var tail = recent.slice(-3);
  if (tail.length === 3 && tail.every(function(m) { return m.content.length >= CAST_MOON_LENGTH; })) {
    signals.push('最近连续发了几条较长的消息');
  } else if (recent.length >= 2 && last.content.length >= CAST_MOON_LENGTH &&
      recent.reduce(function(total, m) { return total + m.content.length; }, 0) / recent.length >= CAST_JUSTICE_LENGTH) {
    signals.push('近期多条消息篇幅较长');
  }
  return signals.slice(0, 2).join('；');
}
