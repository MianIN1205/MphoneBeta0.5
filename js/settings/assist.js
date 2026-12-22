// 眠花糖机 — 设置 → 辅助功能：系统通知、后台保活

// =============================================
// 辅助功能（设置 → 辅助功能）
// 通知：应用在后台时（切到桌面或其他软件），角色回复 / 主动消息 / 新动态从屏幕上方弹出系统通知，点通知回到对话。
// 后台保活：循环播放一段听不见的声音，让手机不那么快暂停这个网页。
// 只在应用还在后台运行时有效；彻底关掉后收不到（那需要推送服务器）。
// =============================================
var assistCfg = Object.assign({ notify: false, keepAlive: false, fakeStream: true }, mphoneStore.load('mphone_assist', {}));
function saveAssistCfg() { mphoneStore.save('mphone_assist', assistCfg); }

var apiSleepInput = document.getElementById('apiSleepOn');
var apiSleepHint = document.getElementById('apiSleepHint');
function paintApiSleep() {
  apiSleepInput.checked = mphoneIsSleeping();
  apiSleepHint.textContent = mphoneIsSleeping()
    ? '已暂停联网，本地可用'
    : '暂停 API 和云端';
}
apiSleepInput.addEventListener('change', function() { setMphoneSleep(this.checked); });
window.addEventListener('mphone-api-sleep-change', paintApiSleep);
paintApiSleep();

var notifyOnInput    = document.getElementById('notifyOn');
var keepAliveOnInput = document.getElementById('keepAliveOn');
var notifyHintEl     = document.getElementById('notifyHint');
var NOTIFY_HINT      = notifyHintEl.textContent;

function notifySupported() { return 'Notification' in window; }
function notifyReady() { return assistCfg.notify && notifySupported() && Notification.permission === 'granted'; }

function refreshAssistUI() {
  notifyOnInput.checked = notifyReady();
  keepAliveOnInput.checked = assistCfg.keepAlive;
  notifyHintEl.textContent = !notifySupported()
    ? '这个浏览器不支持系统通知。iPhone 需要 iOS 16.4 以上，并且从桌面图标打开。'
    : Notification.permission === 'denied'
      ? '通知权限被拒绝了，需要到手机设置里给这个应用（或浏览器）打开通知权限。'
      : NOTIFY_HINT;
}

notifyOnInput.addEventListener('change', function() {
  if (!this.checked) { assistCfg.notify = false; saveAssistCfg(); refreshAssistUI(); return; }
  if (!notifySupported()) { refreshAssistUI(); showToast('✗ 这个浏览器不支持系统通知', 'error'); return; }
  Notification.requestPermission().then(function(p) {
    assistCfg.notify = p === 'granted';
    saveAssistCfg();
    refreshAssistUI();
    showToast(p === 'granted' ? '✓ 已开启消息通知' : '✗ 没有得到通知权限', p === 'granted' ? 'success' : 'error');
  });
});

// 发一条系统通知（有后台缓存程序时用它发，安卓只认这种；直接打开本地文件时退回普通通知）
function showSystemNotification(title, body, opts) {
  // badge 是通知栏和通知顶上那个小图标：安卓只认透明底的单色图，给彩色的会换成 Chrome 的图标（用户看到的谷歌 logo）
  var options = Object.assign({ body: body, icon: 'icons/icon.png', badge: 'icons/badge.png' }, opts || {});
  var direct = function() { try { new Notification(title, options); } catch (_) {} };
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) { direct(); return; }
  navigator.serviceWorker.getRegistration().then(function(reg) {
    if (reg) reg.showNotification(title, options).catch(direct);
    else direct();
  }, direct);
}
// 头像图片不太大时用作通知图标
function notifyIcon(char) {
  var av = char && char.charAvatar;
  return av && av.length < 300000 ? av : 'icons/icon.png';
}
// 通知显示名称：填了就用它当标题（比如「微信」），内容写成「角色：消息」
// ---------- 消息提示音 ----------
// 收到新消息横幅时播放一声轻柔的提示音；内置几首旋律，也可以上传 ≤1 秒的自定义音频
var MSG_SOUND_PRESETS = [
  { id: 'bubble',   name: '水泡',   notes: [[523, 0, 0.12], [659, 0.13, 0.12]] },                                        // C5→E5 轻快两音
  { id: 'droplet',  name: '露珠',   notes: [[784, 0, 0.08], [1047, 0.1, 0.14]] },                                         // G5→C6 清脆滴落
  { id: 'breeze',   name: '微风',   notes: [[440, 0, 0.15], [523, 0.12, 0.15], [659, 0.24, 0.18]] },                      // A4→C5→E5 三音和弦上行
  { id: 'starfall', name: '星落',   notes: [[880, 0, 0.1], [784, 0.11, 0.1], [659, 0.22, 0.16]] },                        // A5→G5→E5 下行三音
  { id: 'lullaby',  name: '摇篮',   notes: [[523, 0, 0.14], [587, 0.15, 0.1], [523, 0.26, 0.18]] }                        // C5→D5→C5 温柔回旋
];
var _soundCtx = null;
function _getSoundCtx() {
  if (!_soundCtx) _soundCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (_soundCtx.state === 'suspended') _soundCtx.resume();
  return _soundCtx;
}
function _playNotes(notes, vol) {
  try {
    var ctx = _getSoundCtx(), now = ctx.currentTime;
    notes.forEach(function(n) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = n[0];
      var t0 = now + n[1], dur = n[2];
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur);
    });
  } catch (_) {}
}
// 自定义铃声存在 assistCfg.soundCustom（base64 dataURL，≤1s 音频）
function _playCustomSound() {
  try {
    var a = new Audio(assistCfg.soundCustom);
    a.volume = 0.4;
    a.play();
  } catch (_) {}
}
function playMsgSound() {
  if (!assistCfg.sound) return;
  var id = assistCfg.soundId || 'bubble';
  if (id === 'custom' && assistCfg.soundCustom) { _playCustomSound(); return; }
  var preset = MSG_SOUND_PRESETS.find(function(p) { return p.id === id; }) || MSG_SOUND_PRESETS[0];
  _playNotes(preset.notes, 0.13);
}

// 通话铃声：发起语音/视频通话时播放来电旋律（循环，直到接通或挂断）
var CALL_RING_NOTES = [
  [523, 0, 0.2], [659, 0.25, 0.2], [784, 0.5, 0.2], [659, 0.75, 0.2],
  [523, 1.0, 0.2], [659, 1.25, 0.2], [784, 1.5, 0.3]
];   // C5-E5-G5-E5-C5-E5-G5 轻柔来电旋律，约 1.8s 一轮
var _callRingTimer = null, _callRingOn = false;
function startCallRing() {
  if (!assistCfg.callSound) return;
  _callRingOn = true;
  (function loop() {
    if (!_callRingOn) return;
    _playNotes(CALL_RING_NOTES, 0.10);
    _callRingTimer = setTimeout(loop, 2200);
  })();
}
function stopCallRing() {
  _callRingOn = false;
  clearTimeout(_callRingTimer);
}

// 铃声选择 UI
var msgSoundOnInput = document.getElementById('msgSoundOn');
var msgSoundOptions = document.getElementById('msgSoundOptions');
var msgSoundCustomBtn = document.getElementById('msgSoundCustomBtn');
var msgSoundCustomFile = document.getElementById('msgSoundCustomFile');
var callSoundOnInput = document.getElementById('callSoundOn');
msgSoundOnInput.checked = !!assistCfg.sound;
callSoundOnInput.checked = !!assistCfg.callSound;

function paintSoundOptions() {
  msgSoundOptions.innerHTML = '';
  var current = assistCfg.soundId || 'bubble';
  MSG_SOUND_PRESETS.forEach(function(p) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'msg-sound-opt' + (current === p.id ? ' active' : '');
    btn.textContent = p.name;
    btn.onclick = function() {
      assistCfg.soundId = p.id;
      saveAssistCfg();
      paintSoundOptions();
      _playNotes(p.notes, 0.13);
    };
    msgSoundOptions.appendChild(btn);
  });
  // 自定义那个
  var cBtn = document.createElement('button');
  cBtn.type = 'button';
  cBtn.className = 'msg-sound-opt' + (current === 'custom' ? ' active' : '');
  cBtn.textContent = assistCfg.soundCustom ? '我的铃声 ✓' : '我的铃声';
  cBtn.onclick = function() {
    if (assistCfg.soundCustom) {
      assistCfg.soundId = 'custom';
      saveAssistCfg();
      paintSoundOptions();
      _playCustomSound();
    } else {
      msgSoundCustomFile.click();
    }
  };
  msgSoundOptions.appendChild(cBtn);
}
paintSoundOptions();

msgSoundOnInput.addEventListener('change', function() {
  assistCfg.sound = this.checked;
  saveAssistCfg();
  if (this.checked) playMsgSound();
});
callSoundOnInput.addEventListener('change', function() {
  assistCfg.callSound = this.checked;
  saveAssistCfg();
  if (this.checked) { startCallRing(); setTimeout(stopCallRing, 2000); }   // 试听一小段
});
msgSoundCustomBtn.onclick = function() { msgSoundCustomFile.click(); };
msgSoundCustomFile.addEventListener('change', function() {
  var file = this.files[0];
  this.value = '';
  if (!file) return;
  if (file.size > 200000) { showToast('文件太大了，请选 1 秒以内的短音频', 'error'); return; }
  var reader = new FileReader();
  reader.onload = function() {
    // 检查时长
    var a = new Audio(reader.result);
    a.addEventListener('loadedmetadata', function() {
      if (a.duration > 1.5) { showToast('这段音频超过 1 秒了，请裁短一些', 'error'); return; }
      assistCfg.soundCustom = reader.result;
      assistCfg.soundId = 'custom';
      saveAssistCfg();
      paintSoundOptions();
      _playCustomSound();
      showToast('✓ 已设为自定义铃声', 'success');
    });
    a.addEventListener('error', function() { showToast('这个文件播放不了', 'error'); });
  };
  reader.readAsDataURL(file);
});

// 原来关闭逐条显示时，沿用不补间隔的习惯。
(function() {
  var hints = {
    auto: '边收到边显示。私聊一次收到多条时，逐条显示。',
    live: '私聊写完一条就显示，剧情边写边显示，不加间隔。',
    full: '等回复全部写完，再一次显示。'
  };
  if (!Object.prototype.hasOwnProperty.call(hints, assistCfg.chatPace)) {
    assistCfg.chatPace = assistCfg.fakeStream === false ? 'live' : 'auto';
  }
  var buttons = document.querySelectorAll('#chatPace button');
  function paint() {
    buttons.forEach(function(b) {
      var on = b.dataset.pace === assistCfg.chatPace;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    var hint = document.getElementById('chatPaceHint');
    if (hint) hint.textContent = hints[assistCfg.chatPace];
  }
  function select(mode) {
    assistCfg.chatPace = mode;
    assistCfg.fakeStream = mode === 'auto';
    saveAssistCfg();
    paint();
  }
  buttons.forEach(function(b) {
    b.addEventListener('click', function() { select(b.dataset.pace); });
  });
  var legacy = document.getElementById('fakeStreamOn');
  if (legacy && !buttons.length) {
    legacy.checked = assistCfg.fakeStream;
    legacy.addEventListener('change', function() { select(legacy.checked ? 'auto' : 'live'); });
  }
  paint();
})();
var notifyNameInput = document.getElementById('notifyName');
notifyNameInput.value = assistCfg.notifyName || '';
notifyNameInput.addEventListener('input', function() { assistCfg.notifyName = this.value.trim(); saveAssistCfg(); });
function notifyTitleBody(name, body) {
  return assistCfg.notifyName ? [assistCfg.notifyName, name + '：' + body] : [name, body];
}
// 角色发来的新消息（只在应用处于后台时通知）
function notifyNewMessages(char, added) {
  if (!notifyReady() || document.visibilityState === 'visible' || !char || !added || !added.length) return;
  playMsgSound();
  var last = added[added.length - 1];
  var body = msgPreviewText(last, char) + (added.length > 1 ? '（共 ' + added.length + ' 条）' : '');
  var tb = notifyTitleBody(char.charAlias || char.charName || '新消息', body);
  showSystemNotification(tb[0], tb[1],
    { icon: notifyIcon(char), tag: 'chat-' + char.id, renotify: true, data: { open: 'chat', charId: char.id } });
}
// 动态通知携带原帖和评论。前台排队显示，同一轮的角色和 NPC 分开通知。
var feedNoticeQueue = [];
function showNextFeedNotice() {
  if (document.visibilityState !== 'visible' || inappNotice.classList.contains('show')) return;
  var next = feedNoticeQueue.shift();
  if (next) showInAppNotice(next.sender, [{ role: 'assistant', content: next.text, time: Date.now() }], next.target);
}
function notifyFeedActivity(char, post, text, comment) {
  if (!char || !post || !text) return;
  var target = { open: 'feed', postId: post.id, commentId: comment && comment.id };
  var npc = comment && comment.author.type === 'npc' ? comment.author : null;
  var sender = npc ? { id: npc.id, charName: npc.name, charAvatar: npc.avatar || '' } : char;
  if (document.visibilityState === 'visible') {
    feedNoticeQueue.push({ sender: sender, target: target, text: text });
    showNextFeedNotice();
    return;
  }
  playMsgSound();
  if (!notifyReady()) return;
  var tb = notifyTitleBody(sender.charAlias || sender.charName || '角色', text);
  var tag = 'feed-' + post.id + '-' + (target.commentId || (sender.id + '-' + text.slice(0, 12)));
  showSystemNotification(tb[0] + ' · 动态', tb[1], { icon: notifyIcon(sender), tag: tag, renotify: true, data: target });
}

// 小手机里的消息横幅：在小手机里、但没在看这个对话时收到消息，从顶部弹出（头像、名字、内容），点一下进对话，4 秒后收起
// 往上滑可以收起；滑掉以后同一个角色的这一轮回复不再弹（下一轮、别的角色照常弹）。小手机在后台时不弹（那时走系统通知）
var inappNotice = document.getElementById('inappNotice');
var inappTimer = null;
var inappDismissed = {};   // 角色 id → 滑掉的那一轮回复的时间
function hideInAppNotice() {
  clearTimeout(inappTimer);
  inappNotice.classList.remove('show');
  inappNotice.style.transform = '';
  inappNotice.style.opacity = '';
  if (feedNoticeQueue.length) queueMicrotask(showNextFeedNotice);
}
document.addEventListener('visibilitychange', showNextFeedNotice);
function showInAppNotice(char, added, target) {
  if (!char || !added || !added.length || document.visibilityState !== 'visible') return;
  var round = added[0].time || 0;
  if (round && inappDismissed[char.id] === round) return;
  playMsgSound();
  inappNotice._round = round;
  inappNotice._target = target || { open: 'chat', charId: char.id };
  inappNotice.querySelector('.inapp-kind').hidden = inappNotice._target.open !== 'feed';
  paintCharAvatar(inappNotice.querySelector('.inapp-av'), char);
  inappNotice.querySelector('.inapp-name').textContent = char.charAlias || char.charName || '新消息';
  var last = added[added.length - 1];
  inappNotice.querySelector('.inapp-text').textContent = fillMacros(msgPreviewText(last, char), char);   // 不写「共几条」（用户要的）
  inappNotice._charId = char.id;
  inappNotice.classList.add('show');
  clearTimeout(inappTimer);
  inappTimer = setTimeout(hideInAppNotice, 4000);
}
// 手指跟着往上推，推过一段就收起；几乎没动就算点一下
var inappDrag = null;
inappNotice.addEventListener('pointerdown', function(e) {
  inappDrag = { y: e.clientY, dy: 0 };
  clearTimeout(inappTimer);
  inappNotice.style.transition = 'none';
  try { inappNotice.setPointerCapture(e.pointerId); } catch (_) {}
});
inappNotice.addEventListener('pointermove', function(e) {
  if (!inappDrag) return;
  inappDrag.dy = Math.min(0, e.clientY - inappDrag.y);
  inappNotice.style.transform = 'translateY(' + inappDrag.dy + 'px)';
  inappNotice.style.opacity = String(Math.max(0.2, 1 + inappDrag.dy / 80));
});
function endInAppDrag() {
  if (!inappDrag) return;
  var dy = inappDrag.dy;
  inappDrag = null;
  inappNotice.style.transition = '';
  if (dy < -25) {
    // 滑掉：这一轮回复记下来，不再弹
    inappDismissed[inappNotice._charId] = inappNotice._round;
    inappNotice.style.transform = 'translateY(-30px)';
    inappNotice.style.opacity = '0';
    setTimeout(hideInAppNotice, 220);
    return;
  }
  inappNotice.style.transform = '';
  inappNotice.style.opacity = '';
  if (dy > -6) openFromInAppNotice();
  else inappTimer = setTimeout(hideInAppNotice, 4000);
}
inappNotice.addEventListener('pointerup', endInAppDrag);
inappNotice.addEventListener('pointercancel', function() { if (inappDrag) { inappDrag.dy = 0; inappDrag = null; inappNotice.style.transition = ''; inappNotice.style.transform = ''; inappNotice.style.opacity = ''; inappTimer = setTimeout(hideInAppNotice, 4000); } });
function openFromInAppNotice() {
  var target = inappNotice._target;
  hideInAppNotice();
  openFromNotification(target);
}

// 点通知：打开对应的对话 / 动态
function openFromNotification(data) {
  if (!data) return;
  document.querySelectorAll('.app-screen.active, .settings-screen.active').forEach(function(screen) {
    if (screen.id !== 'appChat' && screen.id !== 'appChatRoom') screen.classList.remove('active');
  });
  if (!document.getElementById('appChat').classList.contains('active')) dockChat.click();
  if (data.open === 'feed') {
    if (appChatRoom.classList.contains('active')) document.querySelector('#appChatRoom .back-btn').click();
    var tab = document.querySelector('.chat-tab-item[data-tab="feed"]');
    if (tab) tab.click();
    closeFeedComment();
    focusFeedTarget(data.postId, data.commentId);
    return;
  }
  var idx = findCharIdx(data.charId);
  if (idx < 0) return;
  if (!charList[idx].inChat) { charList[idx].inChat = true; saveCharList(); renderChatCharList(); }
  if (appChatRoom.classList.contains('active') && openingChatCharIdx === idx) return;
  var msgTab = document.querySelector('.chat-tab-item[data-tab="messages"]');
  if (msgTab) msgTab.click();
  var card = document.querySelector('#chatCharList .chat-char-card[data-index="' + idx + '"]');
  if (card) card.click();
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'mphone-open') openFromNotification(e.data);
  });
}
// 应用没开着时点通知：网址带 ?open=…，加载完再打开
(function() {
  var q = new URLSearchParams(location.search);
  if (!q.get('open')) return;
  var data = { open: q.get('open'), charId: q.get('char'), postId: q.get('post'), commentId: q.get('comment') };
  ['open', 'char', 'post', 'comment'].forEach(function(key) { q.delete(key); });
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash);
  onMphoneReady(function() { setTimeout(function() { openFromNotification(data); }, 300); });
})();

// ---------- 后台保活 ----------
// 循环播放低音量音轨，尽量延长页面在后台的运行时间。
var keepAliveAudio = null;
function keepAliveSoundUrl() {
  var rate = 8000, n = rate * 2;
  var buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  function str(o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (var i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.random() * 2 - 1), true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
var keepAlivePending = null;
var keepAliveStatus = document.getElementById('keepAliveStatus');
function paintKeepAliveStatus(message) {
  keepAliveStatus.textContent = message;
}
var keepAliveRetried = false, keepAlivePausedAt = 0, keepAliveRetryTimer = null;
function keepAliveState() {
  if (!assistCfg.keepAlive) return '未开启';
  if (keepAliveAudio?.error) return '音频异常';
  if (!keepAliveAudio || keepAliveAudio.paused) return '已暂停';
  return keepAliveAudio.readyState < 3 ? '等待音频' : '播放中';
}
function keepAliveProgress() {
  if (document.visibilityState !== 'hidden' || !assistCfg.keepAlive || keepAliveAudio.paused) return;
  if (typeof autoPulse === 'function') autoPulse();
}
function keepAliveInterrupted() {
  if (!assistCfg.keepAlive || (!keepAliveAudio.paused && !keepAliveAudio.error)) return;
  keepAlivePausedAt = Date.now();
  queueKeepAlive();
  if (document.visibilityState !== 'hidden' || keepAliveRetried || keepAliveAudio.error) return;
  keepAliveRetried = true;
  keepAliveRetryTimer = setTimeout(function() {
    if (assistCfg.keepAlive && document.visibilityState === 'hidden' && keepAliveAudio.paused &&
        !mphoneIsSleeping()) startKeepAlive();
  }, 2000);
}
function queueKeepAlive() {
  if (!assistCfg.keepAlive) return;
  paintKeepAliveStatus('保活尚未运行，点一下页面可重试。');
  document.addEventListener('click', startKeepAlive, true);
}
function startKeepAlive() {
  document.removeEventListener('click', startKeepAlive, true);
  if (!assistCfg.keepAlive || keepAlivePending) return;
  if (!keepAliveAudio) {
    keepAliveAudio = new Audio(keepAliveSoundUrl());
    keepAliveAudio.loop = true;
    keepAliveAudio.setAttribute('playsinline', '');
    keepAliveAudio.addEventListener('pause', keepAliveInterrupted);
    keepAliveAudio.addEventListener('error', keepAliveInterrupted);
    keepAliveAudio.addEventListener('timeupdate', keepAliveProgress);
  }
  keepAlivePending = Promise.resolve(keepAliveAudio.play()).then(function() {
    if (!assistCfg.keepAlive) return;
    if (keepAliveAudio.paused) { queueKeepAlive(); return; }
    paintKeepAliveStatus('保活运行中，系统仍可能暂停或回收页面。');
  }).catch(queueKeepAlive).then(function() { keepAlivePending = null; });
}
function resumeKeepAlive() {
  clearTimeout(keepAliveRetryTimer);
  keepAliveRetried = false;
  if (!assistCfg.keepAlive || document.visibilityState !== 'visible') return;
  startKeepAlive();
}
keepAliveOnInput.addEventListener('change', function() {
  clearTimeout(keepAliveRetryTimer);
  assistCfg.keepAlive = this.checked;
  saveAssistCfg();
  if (this.checked) { startKeepAlive(); return; }
  document.removeEventListener('click', startKeepAlive, true);
  if (keepAliveAudio) keepAliveAudio.pause();
  paintKeepAliveStatus('让回复更容易在后台完成，会多耗一些电。');
});
document.addEventListener('visibilitychange', resumeKeepAlive);
window.addEventListener('pageshow', resumeKeepAlive);

refreshAssistUI();
resumeKeepAlive();
