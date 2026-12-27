// 眠花糖机 — 角色自主活动：主动发消息、聊天后按概率发动态、定时调度

// ---------- 自主活动 ----------
var DEFAULT_AUTO = { msgOn: false, intimacyOn: true, anxietyOn: true, mode: 'random', fixedMin: 60, randMin: 30, randMax: 180, postOn: false, postChance: 30, postMaxDay: 2, postGapH: 4 };
var autoCard = document.getElementById('autoCard');   // 以前用 .auto-card 找到的是页面里第一张同类卡片，固定 / 随机切换不起作用

function setAutoForm(a, char) {
  document.getElementById('autoMsgLog')?.remove();
  if (char) {
    var log = document.createElement('details');
    log.id = 'autoMsgLog';
    log.className = 'auto-hint';
    log.innerHTML = '<summary>主动消息记录</summary><div style="white-space:pre-line"></div>';
    log.ontoggle = function() {
      if (!log.open) return;
      var p = autoNext[char.id], m = p?.msg, r = p?.attempt;
      var hist = chatHistories[char.id] || [], last = hist[hist.length - 1]?.time || 0;
      function fmt(t) { return new Date(t).toLocaleString('zh-CN', {hour12:false}); }
      var lines = [];
      if (r) {
        lines.push('上次预计 ' + fmt(r.due), '开始生成 ' + fmt(r.start) + (r.hidden ? '（后台）' : '（前台）'));
        if (r.received) lines.push((r.networkTime ? '浏览器收完响应 ' : '收到正文 ') + fmt(r.received));
        lines.push(r.end ? r.result + ' ' + fmt(r.end) : (char._autoBusy ? '处理中' : '未记录完成时间'));
        if (r.background) lines.push('此前后台检查 ' + fmt(r.background));
        if (r.resume) lines.push('切回前台 ' + fmt(r.resume));
        if (r.gap >= 60) lines.push('两次检查间隔 ' + r.gap + ' 秒');
        if (r.defer) lines.push('到期暂缓 · ' + r.defer);
        if (r.audio) lines.push('当时保活 · ' + r.audio);
      }
      if (m && (!r || r.end || !char._autoBusy)) lines.push('下次预计 ' + fmt(autoDue(m, Object.assign({}, DEFAULT_AUTO, char.auto), char, last, Date.now())));
      if (typeof keepAliveState === 'function') lines.push('当前保活 · ' + keepAliveState());
      if (typeof keepAlivePausedAt !== 'undefined' && keepAlivePausedAt) lines.push('最近音频中断 ' + fmt(keepAlivePausedAt));
      if (autoCheckLog.length) lines.push('最近检查（本次打开）', autoCheckLog.map(function(item) {
        return fmt(item.time) + (item.hidden ? ' 后台' : ' 前台');
      }).join('\n'));
      log.lastChild.textContent = lines.join('\n') || '暂无排期';
    };
    document.getElementById('autoMsgSub').appendChild(log);
  }
  a = Object.assign({}, DEFAULT_AUTO, a || {});
  document.getElementById('autoMsgOn').checked  = a.msgOn;
  document.getElementById('autoIntimacyOn').checked = a.intimacyOn;
  document.getElementById('autoAnxietyOn').checked = a.anxietyOn;
  document.getElementById('autoPostOn').checked = a.postOn;
  document.getElementById('autoFixedMin').value = a.fixedMin;
  document.getElementById('autoRandMin').value  = a.randMin;
  document.getElementById('autoRandMax').value  = a.randMax;
  document.getElementById('autoPostChance').value = a.postChance;
  document.getElementById('autoPostMaxDay').value = a.postMaxDay;
  document.getElementById('autoPostGapH').value = a.postGapH;
  document.querySelectorAll('#autoModeRow .pf-radio-btn').forEach(function(b) {
    b.classList.toggle('selected', b.dataset.mode === a.mode);
  });
  syncAutoFormUI();
}

function readAutoForm() {
  var num = function(id, def, min, max) {
    var v = parseInt(document.getElementById(id).value, 10);
    if (isNaN(v)) v = def;
    return Math.max(min, Math.min(max, v));
  };
  var modeBtn = document.querySelector('#autoModeRow .pf-radio-btn.selected');
  var rMin = num('autoRandMin', 30, 1, 10080), rMax = num('autoRandMax', 180, 1, 10080);
  return {
    msgOn:      document.getElementById('autoMsgOn').checked,
    intimacyOn: document.getElementById('autoIntimacyOn').checked,
    anxietyOn:  document.getElementById('autoAnxietyOn').checked,
    mode:       modeBtn ? modeBtn.dataset.mode : 'random',
    fixedMin:   num('autoFixedMin', 60, 1, 10080),
    randMin:    Math.min(rMin, rMax),
    randMax:    Math.max(rMin, rMax),
    postOn:     document.getElementById('autoPostOn').checked,
    postChance: num('autoPostChance', 30, 0, 100),
    postMaxDay: num('autoPostMaxDay', 2, 1, 20),
    postGapH:   num('autoPostGapH', 4, 0, 168)
  };
}

function syncAutoFormUI() {
  document.getElementById('autoMsgSub').classList.toggle('open', document.getElementById('autoMsgOn').checked);
  document.getElementById('autoPostSub').classList.toggle('open', document.getElementById('autoPostOn').checked);
  var modeBtn = document.querySelector('#autoModeRow .pf-radio-btn.selected');
  autoCard.classList.toggle('mode-fixed', !!modeBtn && modeBtn.dataset.mode === 'fixed');
}

document.getElementById('autoMsgOn').addEventListener('change', syncAutoFormUI);
document.getElementById('autoPostOn').addEventListener('change', syncAutoFormUI);
document.querySelectorAll('#autoModeRow .pf-radio-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    document.querySelectorAll('#autoModeRow .pf-radio-btn').forEach(function(b) { b.classList.remove('selected'); });
    this.classList.add('selected');
    syncAutoFormUI();
  });
});

// 发动态的频率：今天（按本地日期）发够了条数、或者离上一条还没隔够时间，就不自动发（手动点「让 TA 发」不管这个）
function autoPostAllowed(char) {
  var a = Object.assign({}, DEFAULT_AUTO, char.auto || {});
  var mine = charRecentPosts(char, 30), now = Date.now();
  if (mine[0] && now - mine[0].time < a.postGapH * 3600000) return false;
  var day0 = new Date(); day0.setHours(0, 0, 0, 0);
  return mine.filter(function(p) { return p.time >= day0.getTime(); }).length < a.postMaxDay;
}

// 记录最后几条对方发了但还没被回复的消息（只发出去、没按 ❄️ 请求回复的文字、图片、语音、拍一拍）
function unrepliedUserMsgs(hist) {
  var out = [];
  for (var i = hist.length - 1; i >= 0; i--) {
    var m = hist[i];
    if (m.callLog) break;
    if (m.recalled || m.note || m.narr || m.action || m.cal) continue;
    if (m.role !== 'user') break;
    out.unshift(m);
  }
  return out;
}

// 主动发消息：写入聊天记录；正在看这个聊天就直接显示，否则计未读
// 对方有没回复的消息时，先回应这些，回应完再看要不要开新话题
function autoIntimacyTone(char) {
  if (typeof intimacyGet !== 'function') return '';
  var score = intimacyGet(char).score;
  if (score >= 80) return '关系很亲密时，可以直接说想念或关心，沿用你们已有的称呼和相处方式。';
  if (score >= 35) return '关系已经熟悉，可以带一点自然的关心或玩笑，从你们聊过的事接话。';
  return '关系还在熟悉，语气轻松克制，可以分享小事或问候，暂时少用亲昵称呼。';
}

// 一次主动联系可能拆成多个气泡，只有首条带 autoPrevAt（首次可能为 0）。
function unansweredAutoRounds(hist) {
  var count = 0;
  for (var i = hist.length - 1; i >= 0; i--) {
    var item = hist[i];
    if (item.callLog) break;
    if (item.recalled || item.note || item.narr || item.action || item.cal) continue;
    if (item.role === 'user') break;
    if (item.role === 'assistant' && Number.isFinite(item.autoPrevAt)) count++;
  }
  return count;
}

function autoSendMessage(idx, attempt) {
  var receivedAt = 0;
  var char = charList[idx];
  var hist = getChatHistory(idx);
  var last = hist[hist.length - 1];
  var pending = unrepliedUserMsgs(hist);
  var now = Date.now(), lastUser = null, lastSelf = null, call = null;
  for (var k = hist.length - 1; k >= 0; k--) {
    var item = hist[k];
    if (item.recalled || item.note || item.narr || item.action || item.cal) continue;
    if (item.callLog) { call = item; break; }
    if (!Number.isFinite(item.time) || item.time <= 0 || item.time > now) continue;
    if (item.role === 'user' && !lastUser) lastUser = item;
    if (item.role === 'assistant' && !lastSelf) lastSelf = item;
    if (lastUser && lastSelf) break;
  }
  var gap = '';
  if (lastSelf) gap += '你上次发消息距今 ' + chatGapText(now - lastSelf.time) + '。';
  if (lastUser) gap += '对方上次发消息距今 ' + chatGapText(now - lastUser.time) + '。';
  if (!gap && call?.time && call.time <= now) gap = '距离上次通话结束已过去 ' + chatGapText(now - call.time) + '。';
  var ask = pending.length ? '对方还有 ' + pending.length + ' 条消息未回复。' : '';
  // v0.5 注入当前情绪状态到主动消息的提示词
  var moodHint = '';
  if (typeof emoDescribe === 'function') {
    var md = emoDescribe(char);
    if (md) moodHint = '你现在的心情：' + md + '。主动消息的语气和内容自然地带着这个心情。';
  }
  var settings = Object.assign({}, DEFAULT_AUTO, char.auto || {});
  var tone = settings.intimacyOn ? autoIntimacyTone(char) : '';
  var concern = settings.anxietyOn && typeof twilightAnxietyHint === 'function' ? twilightAnxietyHint(char, Date.now()) : '';
  var importantDates = importantDateContext(char, hist);
  var unanswered = unansweredAutoRounds(hist);
  if (unanswered) gap += '你已连续主动联系 ' + unanswered + ' 次，对方还没回复。';
  var trace = {};
  var msgs = buildMsgs(idx, hist, null, false, null, [], trace).concat(chatFormatRules(char, importantDates), [activityAsk(
    '【主动消息】这是你主动发给对方的消息。现在是 ' + nowText(char) + '。' + gap + ask +
    '结合双方最后的状态和实际过去的时间，判断现在的情况。' + [moodHint, tone, concern].filter(Boolean).join(' '))]);
  // TA 正在写的时候算这个聊天窗口「正在回复」：点开能看到正在输入、❄️ 变 ⏹（点了就打断），不会再叫一次回复撞在一起
  var gk = typeof genKey === 'function' ? genKey(char, true) : '', ctrl = new AbortController();
  var gen = { ctrl: ctrl, char: char, auto: true, typing: null, previews: function() { return []; } };
  if (gk) { genStates[gk] = gen; syncGenBtn(); syncAutoPreview(char); }
  function genDone() {
    if (gk && genStates[gk] === gen) { delete genStates[gk]; syncGenBtn(); syncAutoPreview(char); }
    if (gen.typing) gen.typing.row.remove();
  }
  var lastContent = last && last.content;
  function outdated() {
    return ctrl.signal.aborted || chatHistories[char.id] !== hist || !charList.includes(char) ||
      !char.auto?.msgOn || hist[hist.length - 1] !== last || (last && last.content !== lastContent);
  }
  return Promise.resolve().then(function() {
    return callApiOnce(msgs, char, ctrl.signal, true, function(counts, sent, system) {
      ppCapture(hist, trace, "主动", counts, msgs, sent, system);
    }, function(full) {
      if (full && full.trim()) receivedAt = Date.now();
    }, function(t) {
      if (receivedAt && t < receivedAt) {
        receivedAt = t;
        if (attempt) attempt.networkTime = true;
      }
    });
  }).then(function(text) {
    receivedAt = receivedAt || Date.now();
    if (attempt) attempt.received = receivedAt;
    var original = text;
    genDone();
    if (outdated()) return ctrl.signal.aborted ? '已取消' : '会话已变化，跳过';
    text = stripQuotes(text);
    if (!text || !splitPrivateChatParts(text).length) {
      ppFinish(trace, original, []);
      return '无可显示内容';
    }
    var viewing = appChatRoom.classList.contains('active') && charList[openingChatCharIdx] === char;
    var foreground = document.visibilityState === 'visible';
    var showNow = viewing;   // 聊天室开着就画进聊天列表（停在剧情那边时也画，切回来就看得到），另一边的按钮冒小红点
    if (viewing && typeof crMarkOtherView === 'function') crMarkOtherView(true);
    if (typeof replyTakeTags === 'function') text = replyTakeTags(char, text);   // 和正式回复取同一张标签表（js/chat/reply.js）：改密码、星星、待关心、记下持有
    var dateChanges = takeImportantDateTags(text, importantDates);
    text = dateChanges.text;
    var autoPrevAt = 0;
    for (var i = hist.length - 1; i >= 0; i--) {
      var m = hist[i];
      if (m.role === 'assistant' && m.time && !m.note && !m.action && !m.cal && !m.narr && !m.pat) {
        autoPrevAt = m.time;
        break;
      }
    }
    var added = commitAssistantReply(hist, text,
      showNow ? document.getElementById('chatMsgList') : null,
      showNow ? document.getElementById('chatRoomEmpty') : null, { autoPrevAt: autoPrevAt }, null, receivedAt);
    ppFinish(trace, original, added);
    if (!added.length) return '无可显示内容';
    saveImportantDates(char, importantDates, dateChanges);
    if (typeof peekCaughtDone === 'function') peekCaughtDone(char);
    saveHistories();
    // 主动发来消息的角色出现在消息列表
    if (!char.inChat) { char.inChat = true; saveCharList(); }
    if (!viewing || !foreground) {
      chatUnread[char.id] = (chatUnread[char.id] || 0) + added.length;
      mphoneStore.save('mphone_unread', chatUnread);
      if (typeof showInAppNotice === 'function') showInAppNotice(char, added);
      else showToast('「' + charAuthor(char).name + '」给你发来一条消息', 'success');
    }
    if (typeof notifyNewMessages === 'function') notifyNewMessages(char, added);
    renderChatCharList();
  }, function(err) {
    genDone();
    if (outdated()) return ctrl.signal.aborted ? '已取消' : '会话已变化，跳过';
    throw err;
  });
}

// 调度：每个角色记录下次活动时间 { 角色 id: { at, sig } }，设置变化时重新排期
var autoNext = mphoneStore.load('mphone_auto_next', {});

function autoDelay(a) {
  var mins = a.mode === 'fixed' ? a.fixedMin : a.randMin + Math.random() * (a.randMax - a.randMin);
  return Math.max(1, mins) * 60000;
}

function autoMessagePlan(a, now, sig) {
  var delay = autoDelay(a);
  return { at: now + delay, sig: sig, delay: delay };
}

function autoMessageDueAt(plan, settings, char, lastMessageAt, now) {
  var anchor = Math.max(plan.at - plan.delay, lastMessageAt);
  var due = anchor + plan.delay;
  if (settings.anxietyOn === false || typeof twilightMetricValue !== 'function') return due;
  var anxiety = char.emoState && char.emoState.anxiety;
  if (!anxiety) return due;
  // 以本轮起点或最近一次状态更新取值，避免高焦虑在倒计时中途衰减而错过本轮。
  var score = twilightMetricValue(char, 'anxiety', Math.min(now, Math.max(anchor, anxiety.at)));
  var min = Math.max(1, settings.mode === 'fixed' ? settings.fixedMin : Math.min(settings.randMin, settings.randMax)) * 60000;
  if (score >= 90) {
    var urgent = (20 - (score - 90) * 1.5) * 60000;
    return anchor + Math.max(AUTO_QUIET_MS, Math.min(urgent, min));
  }
  if (score >= 80) return anchor + min;
  if (!score) return due;
  return anchor + Math.round(plan.delay + (min - plan.delay) * score / 80);
}

var AUTO_RETRY_MINUTES = [5, 10];
function autoRetryable(err, reason) {
  if (['noapi', 'auth', 'money', 'region', 'model', 'forbidden', 'notfound', 'cors', 'tls', 'capability', 'context', 'refusal', 'badreq', 'toolarge'].includes(reason)) return false;
  return ['empty', 'network', 'offline', 'dns', 'timeout', 'gatewayTimeout', 'overloaded', 'server', 'delivery', 'ratelimit', 'rateTokens'].includes(reason)
    || [408, 429].includes(Number(err && err.status)) || Number(err && err.status) >= 500;
}

function autoDue(msg, a, char, last, now) {
  var retry = msg.retryCount && msg.retryFor === last;
  return Math.max(last + AUTO_QUIET_MS, retry ? msg.at : autoMessageDueAt(msg, a, char, last, now));
}

var autoLastCheck = 0, autoLastBackground = 0, autoLastResume = 0;
var autoCheckLog = [];

// 保活音轨和常规定时器共用检查间隔，不额外抽取动态概率。
function autoPulse() {
  var elapsed = Date.now() - autoLastCheck;
  if (!autoLastCheck || elapsed < 0 || elapsed >= 30000) autoTick();
}
function autoResume() {
  autoLastResume = Date.now();
  if (autoLastCheck && autoLastResume - autoLastCheck < 30000) autoTick(true);
  else autoPulse();
}
// 最早排期只挂一个计时器。唤醒后重查当前会话，不沿用旧的发送决定。
var autoWakeTimer = null, autoWakeAt = 0;
function autoWakeAtDue(due) {
  if (!Number.isFinite(due) || (autoWakeTimer && autoWakeAt <= due)) return;
  clearTimeout(autoWakeTimer);
  autoWakeAt = due;
  autoWakeTimer = setTimeout(function() {
    autoWakeTimer = null;
    autoTick(true);
  }, Math.max(100, Math.min(2147483647, due - Date.now())));
}
function autoTick(messagesOnly) {
  if (mphoneIsSleeping()) return;
  var now = Date.now(), changed = false;
  var gap = autoLastCheck ? Math.round((now - autoLastCheck) / 1000) : 0;
  autoLastCheck = now;
  var hidden = document.visibilityState === 'hidden';
  var previousBackground = autoLastBackground;
  if (hidden) autoLastBackground = now;
  autoCheckLog.push({ time: now, hidden: hidden });
  if (autoCheckLog.length > 4) autoCheckLog.shift();
  charList.forEach(function(char, idx) {
    if (char.isGroup) return;
    var a = Object.assign({}, DEFAULT_AUTO, char.auto || {});
    if (!a.msgOn && !a.postOn) {
      if (autoNext[char.id]) { delete autoNext[char.id]; changed = true; }
      return;
    }
    var plan = autoNext[char.id] || (autoNext[char.id] = {});
    var interval = JSON.stringify([a.mode, a.fixedMin, a.randMin, a.randMax]);
    var history = getChatHistory(idx), last = history[history.length - 1];
    var lastMessageAt = (last && last.time) || 0;
    function nextFor(kind, enabled, sig) {
      if (!enabled) {
        if (plan[kind]) { delete plan[kind]; changed = true; }
        return null;
      }
      if (!plan[kind] || plan[kind].sig !== sig || !Number.isFinite(plan[kind].at)) {
        plan[kind] = kind === 'msg' ? autoMessagePlan(a, lastMessageAt || now, sig) : { at: now + autoDelay(a), sig: sig };
        changed = true;
      }
      return plan[kind];
    }
    var msg = nextFor('msg', a.msgOn, interval);
    var post = nextFor('post', a.postOn, interval);
    if (msg && (!Number.isFinite(msg.delay) || msg.delay < 60000)) {
      msg.delay = autoDelay(a); // 旧排期只保存了到期时间，没有保存抽中的间隔
      changed = true;
    }
    var busy = char._autoBusy || (typeof genBusyChar === 'function' && genBusyChar(char));
    // 只在用户看得见当前角色的聊天室时暂缓，浏览本身不改变排期。
    var viewing = document.visibilityState === 'visible' &&
      appChatRoom.classList.contains('active') && openingChatCharIdx === idx;
    // 重开时可以沿用保存的排期，但最近发过消息的话，必须重新等够聊天间隔。
    var retryCount = msg && msg.retryFor === lastMessageAt ? msg.retryCount || 0 : 0;
    var due = msg && autoDue(msg, a, char, lastMessageAt, now);
    if (msg && due > now) autoWakeAtDue(due);
    if (msg && now >= due && (busy || viewing)) {
      msg.defer = busy ? '角色有其他任务' : '正在查看聊天';
      msg.deferDue = due;
    }
    if (busy) return;
    var messageDue = msg && now >= due && !viewing;
    var postDue = !messagesOnly && post && now >= post.at;
    if (!messageDue && !postDue) return;
    var run, reserved, previousPostAt = post && post.at;
    if (messageDue) {
      reserved = plan.msg = autoMessagePlan(a, now, interval);
      changed = true;
      plan.attempt = {
        due: due, start: now, hidden: hidden, gap: gap,
        background: previousBackground,
        resume: !hidden && autoLastResume >= due ? autoLastResume : 0,
        defer: msg.deferDue === due ? msg.defer : '',
        audio: typeof keepAliveState === 'function' ? keepAliveState() : ''
      };
      run = autoSendMessage;
    } else if (postDue) {
      post.at = now + autoDelay(a);
      changed = true;
      if (autoPostAllowed(char) && Math.random() * 100 < a.postChance) run = generateCharPost;
    }
    if (!run) return;
    char._autoBusy = true;
    function saveMessagePlan(next, result) {
      if (!reserved || autoNext[char.id] !== plan || plan.msg !== reserved) return;
      plan.attempt.end = Date.now();
      plan.attempt.result = result || '发送失败';
      plan.msg = next;
      if (next.at > Date.now()) autoWakeAtDue(next.at);
      mphoneStore.save('mphone_auto_next', autoNext);
    }
    var requestConfig = messageDue ? getApiCfg(char) : null;
    Promise.resolve().then(function() {
      var currentIdx = charList.indexOf(char);
      if (currentIdx >= 0) return messageDue ? run(currentIdx, plan.attempt) : run(currentIdx);
      return '会话已变化，跳过';
    }).then(function(result) {
      if (!messageDue) return;
      var next = autoMessagePlan(a, Date.now(), interval);
      // 仅首轮空回复补试一次，期间有新消息则按正常间隔等待。
      if (result === '无可显示内容' && !retryCount) {
        next.at = Date.now() + AUTO_RETRY_MINUTES[0] * 60000;
        next.delay = msg.delay;
        next.retryFor = lastMessageAt;
        next.retryCount = 1;
        next.emptyRetry = true;
      }
      saveMessagePlan(next, result || '已发送');
    }, function(err) {
      if (mphoneIsSleeping() || explainError(err).id === 'sleeping') {
        if (messageDue) saveMessagePlan(msg, '休眠暂停');
        else if (autoNext[char.id] === plan && plan.post === post) {
          post.at = previousPostAt;
          mphoneStore.save('mphone_auto_next', autoNext);
        }
        return;
      }
      if (!messageDue) { console.warn('[Mphone] 自主活动失败:', err); return; }
      var explanation = explainError(err);
      var retry = !(retryCount && msg.emptyRetry) && !llmThinkingError(err) && autoRetryable(err, explanation.id) && retryCount < AUTO_RETRY_MINUTES.length;
      var next = autoMessagePlan(a, Date.now(), interval);
      if (retry) {
        next.at = Date.now() + AUTO_RETRY_MINUTES[retryCount] * 60000;
        next.delay = msg.delay;
        next.retryCount = retryCount + 1;
        next.retryFor = lastMessageAt;
      }
      saveMessagePlan(next, retry ? '失败，待重试' : '发送失败');
      var currentRoom = document.visibilityState === 'visible' && appChatRoom.classList.contains('active') && charList[openingChatCharIdx] === char && currentCrSubView === 'chat';
      if (currentRoom) showErrNotice(err, document.getElementById('chatMsgList'), document.getElementById('chatRoomEmpty'), requestConfig, history, 'auto-message');
      else errRemember(history, err, requestConfig, { anchor: history[history.length - 1], operation: 'auto-message' });
      if (!retry && !currentRoom) showToast('「' + charAuthor(char).name + '」想发主动消息，但发送失败：' + explanation.title, 'error');
    }).finally(function() {
      delete char._autoBusy;
      if (!messageDue && plan.msg?.deferDue) autoWakeAtDue(Date.now() + 100);
    });
  });
  // 清理已删除角色
  Object.keys(autoNext).forEach(function(id) {
    if (findCharIdx(id) < 0) { delete autoNext[id]; changed = true; }
  });
  if (changed) mphoneStore.save('mphone_auto_next', autoNext);
}

// 只给实际消息保留最短静默时间，翻看或输入草稿不延后排期。
var AUTO_QUIET_MS = 5 * 60000;
function markChatActive() { var c = charList[openingChatCharIdx]; if (c) c._lastChatAt = Date.now(); }
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'hidden') autoTick();
  else autoResume();
});
window.addEventListener('pageshow', function(e) { if (e.persisted) autoResume(); });

// 动态里的收藏状态要用到后面脚本的函数，等全部加载完再画
onMphoneReady(function() {
  renderFeed();
  setTimeout(autoTick, 5000);
});
// 前台仍按原节奏轮询，避免启动检查或切换页面后跳过整轮。
setInterval(function() {
  if (document.visibilityState === 'hidden') autoPulse();
  else autoTick();
}, 30000);
