// 眠花糖机 v0.5 — 六张大阿尔卡纳，用可见的聊天线索描述此刻的氛围
var CAST_STAR_WINDOW = 6;
var CAST_LOVERS_RE = /亲亲|抱抱|贴贴|想你了|哄我|要抱抱|想抱|想要你陪/i;

function castPromptText(msgs) {
  if (!msgs.length) return '';
  var recent = msgs.slice(-CAST_STAR_WINDOW);
  var last = recent[recent.length - 1];
  // 隐者：用当前时间检查最近一条，用户回来后立即解除旧判断。
  if (last.time && Date.now() - last.time >= TIDAL_BREAK_HOURS * 3600000) return '距离上条可见消息已有一段时间';
  var signals = [];
  if (CAST_LOVERS_RE.test(last.content)) signals.push('最后一条用了亲昵的表达');
  if (/[？?]/.test(last.content) && recent.filter(function(m) { return /[？?]/.test(m.content); }).length >= 2) {
    signals.push('最近几条里有多条提问');
  }
  // 篇幅与变化统一由 tidalPromptText 输出，避免两个时间窗口重复描述。
  return signals.slice(0, 2).join('；');
}
