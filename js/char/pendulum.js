// 眠花糖机 v0.5 — 灵摆引擎（暮色感知系统 · 底层数值引擎）
// 统一的惯性混合引擎：所有 0–100 / [-1,1] 维度都用它推动
// state = { value, dir, resonance, updatedAt }
// push  = 目标值（同值域）
// opts  = { inertia, halfLife, resoStep, resoMax, min, max, now }

// ── 常量（待调） ──
var PEND_INERTIA      = 0.6;             // 惯性系数
var PEND_HALF_LIFE    = 30 * 60000;      // 衰减半衰期（30 分钟）
var PEND_RESONANCE    = 0.1;             // 连续同向推动时每次额外加成
var PEND_MAX_RESONANCE = 0.3;            // 共振加成上限

// ── 核心函数 ──
// 返回更新后的 state（会原地修改 state）
function pendulum(state, push, opts) {
  if (!state || typeof push !== 'number') return state || {};
  opts = opts || {};
  var inertia  = opts.inertia  != null ? opts.inertia  : PEND_INERTIA;
  var halfLife = opts.halfLife != null ? opts.halfLife : PEND_HALF_LIFE;
  var resoStep = opts.resoStep != null ? opts.resoStep : PEND_RESONANCE;
  var resoMax  = opts.resoMax  != null ? opts.resoMax  : PEND_MAX_RESONANCE;
  var lo       = opts.min      != null ? opts.min      : -1;
  var hi       = opts.max      != null ? opts.max      : 1;

  var now     = opts.now != null ? opts.now : Date.now();
  var old     = state.value != null ? state.value : (lo + hi) / 2;
  var oldDir  = state.dir || 0;   // +1 / -1 / 0
  var reso    = state.resonance || 0;

  // 时间衰减：离上次越久，旧值越向中点回归
  var elapsed = Math.max(0, now - (state.updatedAt || 0));
  var decay   = halfLife > 0 ? Math.exp(-elapsed / halfLife * 0.693) : 1;
  var mid     = (lo + hi) / 2;
  var decayed = old * decay + mid * (1 - decay);

  // 推动方向
  var dir = push > decayed ? 1 : push < decayed ? -1 : 0;

  // 共振：连续同向 → 累加；反向 → 清零
  if (dir !== 0 && dir === oldDir) {
    reso = Math.min(resoMax, reso + resoStep);
  } else {
    reso = 0;
  }

  // 惯性混合
  var effectiveInertia = Math.min(0.95, inertia * decay);
  var mixed = decayed * effectiveInertia + push * (1 - effectiveInertia);
  // 共振额外推一点
  if (dir !== 0) mixed += dir * reso * (hi - lo) * 0.1;

  mixed = Math.max(lo, Math.min(hi, mixed));
  // 精度：两位小数
  mixed = Math.round(mixed * 100) / 100;

  state.value     = mixed;
  state.dir       = dir;
  state.resonance = reso;
  state.updatedAt = now;
  return state;
}

// 便捷：初始化一个灵摆状态
function pendulumInit(value) {
  return { value: value != null ? value : 0, dir: 0, resonance: 0, updatedAt: Date.now() };
}
