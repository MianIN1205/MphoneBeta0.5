// 眠花糖机 — 角色帮你记的提醒 / 闹钟 / 日程：记进桌面「纪念日」，聊天里出卡片

// =============================================
// 时间：角色写的「2026-11-02 08:00」「11月2日 08:00」「2026-11-02」都认；没写年份时取今年，已经过去就算明年
// =============================================
function parseCalTime(s) {
  s = String(s || '').trim();
  var m = s.match(/(?:(\d{4})\s*[-/.年]\s*)?(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?(?:\s*(\d{1,2})\s*[:：点时]\s*(\d{1,2})?)?/);
  if (!m) return null;
  var now = new Date(), y = m[1] ? +m[1] : now.getFullYear(), mo = +m[2], d = +m[3];
  var h = m[4] !== undefined ? +m[4] : null, mi = m[5] !== undefined ? +m[5] : 0;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || (h !== null && (h > 23 || mi > 59))) return null;
  if (!m[1] && new Date(y, mo - 1, d, 23, 59) < now) y++;
  return { date: y + '-' + pad(mo) + '-' + pad(d), time: h === null ? '' : pad(h) + ':' + pad(mi) };
}

// =============================================
// 角色回复里的 <日程 类型="提醒|闹钟|日程" 时间="2026-11-02 08:00">起床</日程>：
// 直接记进桌面「纪念日」（和这个角色有关），聊天里出现一张卡片；不加到手机系统的日历
// =============================================
var CAL_TAG_RE = /<(日程|提醒|闹钟)((?:\s+[^>]*)?)>([\s\S]*?)<\/\1>/g;
function calAttr(attrs, name) {
  var m = String(attrs || '').match(new RegExp(name + '\\s*=\\s*["“\'「]([^"”\'」]*)["”\'」]'));
  return m ? m[1].trim() : '';
}
function addCharEvent(char, item) {
  // 重新生成时可能再记一次：同一个角色、同一件事、同一时间只记一条
  var same = annivs.filter(function(a) { return a.by === char.id && a.title === item.title && a.date === item.date && (a.time || '') === item.time; })[0];
  if (same) return same;
  var a = { id: 'an' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: 'event', title: item.title,
            date: item.date, time: item.time, yearly: false, pin: false, show: false, charIds: [char.id], remind: item.kind, by: char.id };
  annivs.push(a);
  saveAnnivs();
  if (document.getElementById('appAnniv').classList.contains('active')) renderAnnivs();
  return a;
}
// 取出标记、记下日程；返回去掉标记后的文字，记下的放进 out（{ id, kind, title, date, time }）
function extractCalTags(char, raw, out) {
  return String(raw || '').replace(CAL_TAG_RE, function(all, tag, attrs, text) {
    var title = text.replace(/\s+/g, ' ').trim().slice(0, 24);
    var kind = calAttr(attrs, '类型') || tag;
    if (!CAL_ICON[kind]) kind = '日程';
    var when = parseCalTime(calAttr(attrs, '时间'));
    if (!title || !when) return '';
    var a = addCharEvent(char, { kind: kind, title: title, date: when.date, time: when.time });
    out.push({ id: a.id, kind: kind, title: title, date: when.date, time: when.time });
    return '';
  }).replace(/\n{3,}/g, '\n\n').trim();
}
// 告诉角色可以这样帮忙记（聊天窗口的回复格式里）
var CAL_RULE = '如果{{user}}请你提醒 TA 某件事、帮 TA 定闹钟或者记日程，或者你们约好了某个时间要一起做的事，可以在全部消息最后另起一行写 ' +
  '<日程 类型="提醒|闹钟|日程" 时间="YYYY-MM-DD HH:MM">要做的事（简短）</日程>，它会记进{{user}}小手机里的日历，你之后也会看到。' +
  '时间按{{user}}那边的时间写，没有具体几点就只写日期；类型三选一。不需要时不要写，也不要重复记已经记过的。';

// 角色自己记住的生日和纪念日，按聊天账号存放。预览只读，写入随正式回复。
function importantMonthDay(value) {
  var match = /^(?:\d{4}[-/.年])?(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(String(value || '').trim());
  if (!match) return '';
  var date = new Date(2000, +match[1] - 1, +match[2]);
  return date.getMonth() + 1 === +match[1] && date.getDate() === +match[2] ? pad(+match[1]) + '-' + pad(+match[2]) : '';
}

function statedUserBirthday(char, account, history) {
  var date = '((?:\\d{4}[-/.年])?\\d{1,2}\\s*[-/.月]\\s*\\d{1,2}\\s*日?)';
  function dates(text, subject) {
    var re = new RegExp('(?:' + subject + ')\\s*的?\\s*(?:生日|生辰)\\s*(?:是|在|[:：])?\\s*' + date + '(?!\\d)', 'gi');
    return [...new Set(Array.from(String(text || '').matchAll(re), function(match) {
      return importantMonthDay(match[1]);
    }).filter(Boolean))];
  }
  for (var msg of history.slice(-60).reverse()) {
    if (msg.role !== 'user' || msg.recalled || msg.action || typeof msg.content !== 'string') continue;
    var recent = dates(msg.content, '(?:^|[\\s，。！？、；])我');
    if (recent.length) return recent.length === 1 ? recent[0] : '';
  }
  var aliases = [account.nickname, char.userNickname].filter(function(name) {
    return name && !/^(我|你|他|她|TA)$/i.test(name);
  }).map(function(name) { return name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
  var subject = ['用户', '\\{\\{user\\}\\}'].concat(aliases).join('|');
  var impression = impressionFor(char.userImpressions, account.uid);
  var profile = [...new Set(dates(char.charPersona, subject).concat(dates(impression, subject + '|(?:^|\\n)\\s*(?:[-*·]\\s*)?')))];
  return profile.length === 1 ? profile[0] : '';
}

function importantDateContext(char, history, now = new Date()) {
  var account = resolveCharAccount(char);
  var stored = char.importantDates && char.importantDates[account.uid] || {};
  var learned = stored.dates || {};
  var explicitBirthday = importantMonthDay(account.birthday);
  var statedBirthday = explicitBirthday ? '' : statedUserBirthday(char, account, history);
  var birthday = explicitBirthday || statedBirthday || learned.birthday;
  var dates = Object.entries(learned).map(function(pair) {
    return { key: pair[0], title: pair[0], date: pair[1] };
  }).filter(function(item) { return item.key !== 'birthday'; });
  annivs.forEach(function(item) {
    if ((item.kind || 'anniv') !== 'anniv' || !item.yearly || item.withUser === false || item.npc) return;
    var ids = item.charIds || [];
    if (ids.length && !ids.includes(char.id)) return;
    if (birthday && importantMonthDay(item.date) === birthday && /生日|生辰/.test(item.title)) return;
    if (!dates.some(function(date) { return date.title === item.title; })) {
      dates.push({ key: 'calendar:' + item.id, title: item.title, date: importantMonthDay(item.date) });
    }
  });
  if (birthday) dates.unshift({ key: 'birthday', title: '{{user}}的生日', date: birthday });
  var today = dayStart(now), year = now.getFullYear();
  var pending = dates.map(function(item) {
    var date = parseYmd(year + '-' + item.date);
    if (!item.date || isNaN(date)) return null;
    if (date < today) date = parseYmd((year + 1) + '-' + item.date);
    var occurrence = new Date(date);
    if (pad(occurrence.getMonth() + 1) + '-' + pad(occurrence.getDate()) !== item.date) return null;
    var days = Math.round((date - today) / DAY_MS);
    if (days > 2) return null;
    return Object.assign(item, { days: days, mark: occurrence.getFullYear() + '-' + item.date + (days ? '/提前' : '/当天') });
  }).filter(function(item) {
    return item && (!stored.mentioned || stored.mentioned[item.key] !== item.mark);
  }).sort(function(a, b) { return a.days - b.days; }).slice(0, 3);
  return { uid: account.uid, birthday: birthday, statedBirthday: statedBirthday, explicitBirthday: explicitBirthday, learned: learned, pending: pending };
}

function importantDateFocus(context) {
  if (!context.pending.length) return '';
  var clues = context.pending.map(function(item, i) {
    var when = ['今天', '明天', '后天'][item.days];
    return (i + 1) + '. ' + when + '是「' + item.title + '」。';
  });
  return '你自己记得快到的重要日子：\n' + clues.join('\n') +
    '\n有合适的时机，就按你们平常相处的方式提一句，或用一句话留个约定。对方正在说重要的事就先接住，稍后再提。' +
    '这轮真的提到某一项后，在回复末尾写 <提过纪念日>对应序号</提过纪念日>，每项单独写。没提就不写。';
}

function importantDateRule(context) {
  var known = Object.keys(context.learned).filter(function(key) { return key !== 'birthday'; });
  return '把你从{{user}}那里知道的生日和你们共同的重要日子记好。只有资料或用户的话给了明确日期才记录，别猜，也别把剧情日期、别人的生日或一次性约会记进来。' +
    '在回复末尾写 <记住纪念日 日期="MM-DD" 类型="生日">用户生日</记住纪念日> 或 <记住纪念日 日期="MM-DD">第一次见面</记住纪念日>。' +
    '生日只指{{user}}的生日。已知日期无需重写，除非用户明确更正。' +
    (context.birthday ? '已知生日：' + context.birthday + '。' : '') +
    (known.length ? '你已记住：' + known.slice(-12).join('、') + '。' : '');
}

var IMPORTANT_DATE_TAG = /<(记住纪念日|提过纪念日)((?:\s+[^>]*)?)>([\s\S]*?)<\/\1>/g;
function takeImportantDateTags(text, context) {
  var dates = Object.create(null), mentioned = Object.create(null);
  if (context.statedBirthday) dates.birthday = context.statedBirthday;
  text = text.replace(IMPORTANT_DATE_TAG, function(all, tag, attrs, value) {
    value = value.trim();
    if (tag === '提过纪念日') {
      var item = /^[1-3]$/.test(value) && context.pending[+value - 1];
      if (item) mentioned[item.key] = item.mark;
    } else {
      var date = importantMonthDay(calAttr(attrs, '日期'));
      var birthday = calAttr(attrs, '类型') === '生日';
      if (date && (birthday ? !context.explicitBirthday && !context.statedBirthday : value.length <= 24 && /^[\p{L}\p{N}][\p{L}\p{N} ·'’\-]{0,23}$/u.test(value) && !/生日|生辰/.test(value))) {
        dates[birthday ? 'birthday' : value] = date;
      }
    }
    return '';
  });
  return { text: text.trim(), dates: dates, mentioned: mentioned };
}

function saveImportantDates(char, context, changes) {
  var current = charList.find(function(item) { return item.id === char.id; });
  if (!current || resolveCharAccount(current).uid !== context.uid) return;
  var accounts = current.importantDates || {};
  var stored = accounts[context.uid] || {};
  var dates = Object.assign({}, stored.dates), mentioned = Object.assign({}, stored.mentioned);
  var changed = false;
  Object.entries(changes.dates).forEach(function(pair) {
    if (dates[pair[0]] === pair[1] || (!Object.prototype.hasOwnProperty(dates, pair[0]) && Object.keys(dates).length >= 60 && pair[0] !== 'birthday')) return;
    dates[pair[0]] = pair[1];
    changed = true;
  });
  Object.entries(changes.mentioned).forEach(function(pair) {
    if (mentioned[pair[0]] === pair[1]) return;
    mentioned[pair[0]] = pair[1];
    changed = true;
  });
  if (!changed) return;
  current.importantDates = Object.assign({}, accounts, { [context.uid]: { dates: dates, mentioned: mentioned } });
  saveCharList();
}

function calWhenText(c) {
  var d = parseYmd(c.date);
  return deskDateText(d) + (c.time ? ' ' + c.time : '');
}
function calTextForAI(c) {
  return '[你帮{{user}}在小手机日历里记下了' + c.kind + '：' + c.date + (c.time ? ' ' + c.time : '') + ' ' + c.title + ']';
}

// 聊天里的卡片：🔔 简然帮你记下了提醒 / 11月2日 08:00 起床
function renderCalCard(m, list, empty) {
  list = list || getActiveMsgListEl();
  if (empty) empty.style.display = 'none';
  var c = m.cal, char = charList[openingChatCharIdx] || {};
  var card = document.createElement('div');
  card.className = 'cr-cal-card';
  var head = document.createElement('div');
  head.className = 'cr-cal-head';
  head.textContent = (CAL_ICON[c.kind] || '🗓') + ' ' + (char.charAlias || char.charName || 'TA') + ' 帮你记下了' + c.kind;
  var body = document.createElement('div');
  body.className = 'cr-cal-body';
  body.textContent = calWhenText(c) + '  ' + c.title;
  card.appendChild(head);
  card.appendChild(body);
  card._msg = m;
  card._extras = [];
  list.appendChild(card);
  list.scrollTop = list.scrollHeight;
  return card;
}
