// 眠花糖机 — 拼发给 AI 的内容：按回合裁剪、回复格式、{{char}} / {{user}}、token 估算、聊天剧情互通、现实感知、buildMsgs、消息转成给 AI 的文字

// 按回合切分记录：一个回合 = 用户的一条或多条消息 + 之后角色的回复（开头若是角色消息，归入第一回合）
function splitRounds(hist) {
  var rounds = [], cur = null;
  hist.forEach(function(m) {
    if (m.role === 'user' && (!cur || cur.hasReply)) {
      cur = []; cur.hasReply = false; rounds.push(cur);
    } else if (!cur) {
      cur = []; cur.hasReply = false; rounds.push(cur);
    }
    if (m.role !== 'user') cur.hasReply = true;
    cur.push(m);
  });
  return rounds;
}

// 角色名下面那行小字：角色在聊天回复里写 <签名>…</签名> 就更新，没写过时用默认的
var CHAT_SUB_DEFAULT = '嗯嗯你说我在听';
function paintChatSubTitle(char) {
  if (char && char.isGroup && typeof groupMembers === 'function') { document.getElementById('chatRoomSubTitle').textContent = groupMembers(char).map(function(member) { return groupNick(char, member); }).join('、'); return; }
  document.getElementById('chatRoomSubTitle').textContent = (char && char.headStatus) || CHAT_SUB_DEFAULT;
}

function defaultChatActionText(count) {
  return '动描写在气泡外，每处只写一小句。顺着上文的场景和你正在做的事，挑一个符合你性格和当下情绪的细节，写动作、神态、心理、感官或周围环境。' +
      '让动描补充对白里没说出的反应或生活细节，保持动作连贯。避免反复写拿手机、看消息、滑屏、打字，也别换个说法重复刚写过的动作。' +
      (count ? '' : '没有值得补充的细节时，直接说话就好，不必每轮都写动描。');
}

function chatActionInstruction(config, group) {
  var instruction = typeof config.actionInstruction === 'string' ? config.actionInstruction.trim().slice(0, 500) : '';
  var count = Math.max(0, Math.min(10, parseInt(config.actionCount, 10) || 0));
  var content = instruction ? '动描内容按这项要求写：' + instruction + '\n' : group
    ? '想写动作、神态时，用简短的小字表达。'
    : defaultChatActionText(count);
  return content + '无论对白使用哪种语言、是否开启翻译，动描中的文字一律直接写简体中文，不附外语原文或译文。每处动描用一对半角星号包起来，段内不要再写半角星号。' +
    '提到{{user}}时用第二人称「你」，不要写成她、他，也不要直呼名字。' +
    (group ? '放在对应说话人的同一行。' : '正文使用你说出口的话，剧情篇幅与推进规则只用于剧情。') +
    (count ? '这一轮一共写 ' + count + ' 处动描，配合本轮的话自然放在前后。' : '');
}

// 聊天回复的格式要求：语言 / 翻译 / 回复条数 / 状态栏（发消息和主动消息使用，动态不用）
// 【回复格式 · 私聊】气泡、动作、状态栏、附件及小手机要解析的标签。
function chatFormatRules(char, importantDates) {
  if (char && char.isGroup && typeof groupFormatRules === 'function') return groupFormatRules(char);   // 群聊（js/chat/group.js）
  var c = Object.assign({}, DEFAULT_CHAT_CFG, char.chatCfg || {});
  var look = Object.assign({}, DEFAULT_LOOK, char.look || {});
  var rules = [], interactions = [];
  // 线上聊天的说话方式（系统提示里关于动作、心理描写的要求只用在剧情空间）
  // 用户要的是日常微信 / 短信那种：口语、短句为主，长短错落。分气泡交给小手机，一句太长（超过 30 字）才会再拆，
  // 所以提示词里把稍长的句子停在十来个字，免得切完又变得一样长。
  var wechat = '现在是线上聊天：像平时发微信一样说话，口语、随意，像真的在和对方聊天。' +
    '短句为主，长短错落：有的就两三个字，有的十来个字，不要每句都差不多长，也不要排比。' +
    '每句话照常写标点。想另发一条消息时，在两条消息之间写 |||。一个气泡可以有几句连着说的话；' +
    '先决定本轮想发几条，再按这个边界写。不要在一句话中间换行。' +
    '比如：在呢。刚下班，路上堵了好一会儿。吃饭没？';
  if (c.actionOn) {
    rules.push(wechat + chatActionInstruction(c, false));
  } else {
    rules.push(wechat + '只写你发出去的聊天内容，不写动作、神态、心理和环境描写，也不要用 *星号* 或括号写旁白。' +
      '系统提示词和预设里关于篇幅、描写、推进剧情的要求只适用于剧情空间，这里不用照做。');
  }
  if (c.voiceDesc) {
    rules.push('你的声音是：' + c.voiceDesc + '。说出口的句子顺着这个声音来，不要在话里解释自己的声音。');
  }
  rules.push(dialogueTranslationRule(true));
  rules.push('发出之前先判断这句话在当下有什么用：是在问事情、分享感受，还是起了个头想继续说。先接住本轮最要紧的一点。只有够明确的线索才轻轻试探；有下文就留个话口。把分析留在准备阶段，直接用口语接话。旧事只有贴合当下才顺手带一句，已经说过的事实也不用再讲一遍。');
  var share = c.shareStyle === 'quiet' ? '多顺着眼前的话聊，少主动转到自己的日常。' :
    c.shareStyle === 'open' ? '有自然的机会时，可以更主动分享一件自己想告诉对方的小事。' :
    '要不要主动分享自己的日常，按你平时的性格、你心里和对方的亲疏，以及现在的聊天气氛来决定。';
  rules.push(share + '对方正在讲自己的事时，先接住对方。分享要符合你当下的生活和心情，说到能自然停下来就停。');
  rules.push('简短的一句也可以。需要展开时可从 ' + c.replyMin + ' 句左右起，整轮说出口的内容最多 ' + c.replyMax +
    ' 句，文字和语音合计。发出前先删掉重复、复述和无关分析。一个气泡可以连着说几句，想换一条时用 |||。动作和功能标签不计入句数。整段可复制的长内容使用长文本或文件。');
  // 帮忙记提醒 / 闹钟 / 日程（见 js/chat/calendar.js）
  if (typeof CAL_RULE === 'string') rules.push(CAL_RULE);
  if (importantDates) {
    rules.push(importantDateRule(importantDates));
    var dateFocus = importantDateFocus(importantDates);
    if (dateFocus) rules.push(dateFocus);
  }
  if (c.recallOn) {
    interactions.push('你也可以像微信一样撤回自己刚发的消息：偶尔说漏嘴、发错或者害羞的时候，把那一条单独写成 <撤回>这条消息的内容</撤回>，' +
               '它会先发出去，过两秒变成「撤回了一条消息」，对方不一定看得到。仅在情节确实需要时偶尔用，最多撤回一条，并至少留一条正常回复。');
  }
  interactions.push('有时候想说一句语音，或者想给对方看一张眼前的照片，才写。平时就用文字聊，不要每轮都用，一轮里语音和照片加起来最多两三条，多数回合一条都不要。' +
    '语音不用〔译〕，外语或粤语写 <语音>原话<译文>简中译文</译文></语音>，简中写 <语音>说出口的那句话</语音>，它会变成一条语音条，对方点气泡能看到这句话。你有这个选择，不要说自己发不了，也不要写「（语音）」「[语音]」「发了条语音」来代替。' +
    '照片单独一行写 <照片>用一两句话描述画面</照片>。');
  if (typeof imgUse === 'function' && imgUse('chat') === 'gen') {
    interactions.push(naiPhotoRule(char,'chat') || '照片标签里的文字直接用于生图。写清主体、动作、背景和取景，和刚说的话一致。自拍写清正面或侧面、景别与环境，除非明确要求，使用单幅画面。');
  }
  // 星星瓶：偶尔悄悄叠一颗星星（js/desk/starjar.js），一天最多一颗
  if (typeof starRuleFor === 'function') { var starRule = starRuleFor(char); if (starRule) interactions.push(starRule); }
  if (c.patOn) {
    interactions.push('你也可以像微信一样拍一拍用户：想拍的时候在全部消息最后另起一行写 <拍一拍/>（偶尔用，不要每次都拍）。用户拍你时，记录里会出现「（用户拍了拍你…）」。');
  }
  interactions.push('想玩的时候可以夹在聊天里：单独一行写 <骰子/>、<猜拳/> 或 <硬币/>，小手机会随机出结果。硬币只有 YES 和 NO。按自己的性子来，不是每次都玩。不要自己写掷出几点，也不要写自己出了石头、剪刀、布，或自己写 YES 还是 NO。');
  // 待关心、补人设、防复读（js/char/life.js）
  if (typeof lifeFormatRules === 'function') lifeFormatRules(char).forEach(function(r) { rules.push(r); });
  // 帮{{user}}记现实里的东西（js/chat/assets.js）
  if (typeof assetRuleFor === 'function') { var assetRule = assetRuleFor(char); if (assetRule) interactions.push(assetRule); }
  // 名字下面那行小字：状态变了才写，跟着这次回复一起带回来
  // 个性签名（资料卡上那句，「此刻」卡片第一行）：还没有就写一个，之后很少换
  if (!char.builtinAssistant) rules.push('你可以自己决定是否给自己起网名。空着也可以。想起网名、用户请你改，或确实有理由换时，在回复末尾另起一行写 <网名>最多七个字符</网名>。中文、英文、符号均可。已有网名平时保持不变。');
  rules.push(char.charBio ? '你的个性签名（资料卡上那句话，像微信的个性签名）现在是「' + char.charBio + '」；心境有比较大的变化时才换（很少），换的时候在全部消息最后另起一行写 <个性签名>不超过 30 个字</个性签名>。'
    : '你还没有个性签名（资料卡上那句话，像微信的个性签名）：这次在全部消息最后另起一行写一个 <个性签名>不超过 30 个字，像你本人会写的</个性签名>。');
  rules.push('如果你此刻的状态有变化（在做什么、心情），在全部消息最后另起一行写 <签名>不超过 12 个字</签名>，' +
             '它会显示在聊天界面你名字的下面，像微信状态一样（比如「在赶地铁」「有点困了」）。现在显示的是「' +
             (char.headStatus || CHAT_SUB_DEFAULT) + '」，没变就不用写。');
  if (!(typeof readerOpenWith === 'function' && readerOpenWith(char))) statusRulesFor(char, false).forEach(function(r) { rules.push(r); });   // 在书里一起看时先不要状态栏
  // v0.5 情绪标签写入规则
  if (typeof emoWriteRule === 'function' && !char.builtinAssistant) rules.push(emoWriteRule());
  // 拆成两段：说话方式（第一条，微信风格 + 动描）和标签功能（剩余的格式标签、行为规则）
  var style = rules[0] || '';
  var tags = rules.slice(1);
  var parts = [];
  if (style) parts.push('【回复格式 · 说话方式】\n' + style);
  if (tags.length) parts.push('【回复格式 · 标签和功能】\n' + tags.join('\n'));
  var interactionText = [
    '接住眼前的话题后，如果自然合适，可以主动选一项现有互动。聊天本身就可以成立，不需要每轮使用，也不要为了用功能换话题。',
    '以下是这轮可以用的聊天互动。按小手机支持的格式发起。需要对方点开或确认的事，可以先提议，等对方操作。',
    interactions.join('\n\n')
  ].join('\n\n');
  var content = [promptBlock('回复格式', parts.join('\n\n')), promptBlock('其他互动', interactionText)].filter(Boolean).join('\n\n');
  return content ? [{ role: 'system', content: content }] : [];
}
var DRAMA_STATUS_FIELDS = [
  ['时间', '沿用剧情里的时间或时段'], ['地点', '当前所在的小场景'],
  ['举动', '从这一轮挑一个能看出你性格或习惯的小动作'],
  ['想要', '此刻想争取、守住或避开的事，贴合这一幕'],
  ['心声', '用你自己的口吻，写一句没有说出口的话'],
  ['关于你', '写下你从对方的话或动作里留意到的一个细节，或它让你产生的反应']
];
var DRAMA_STATUS_SIMPLE = {
  statusFind: '<mztl1>\\s*' + DRAMA_STATUS_FIELDS.map(function(field) {
    return '[ \\t]*' + field[0] + '[:：][ \\t]*([^\\r\\n]+)[ \\t]*\\r?\\n';
  }).join('') + '[ \\t]*<\\/mztl1>',
  statusTpl: '<div style="background:#fff9fb;color:#493c43;border:1px solid #ead8e1;border-radius:12px;padding:10px 12px;display:grid;gap:5px;font-size:12px;line-height:1.5;overflow-wrap:anywhere">' +
    DRAMA_STATUS_FIELDS.map(function(field, index) {
      return '<div style="display:grid;grid-template-columns:3.4em minmax(0,1fr);gap:6px;' +
        (index === 2 ? 'border-top:1px solid #eddee5;padding-top:6px;margin-top:1px;' : '') +
        '"><span style="color:#866470">' + field[0] + '</span><span>$' + (index + 1) + '</span></div>';
    }).join('') + '</div>',
  statusRules: '从角色自己的视角写，贴合人设、关系和这一幕。每项一行，简短填写，避免重述正文和揣测对方没表现出来的心理；开头和结尾标签都要完整。格式如下：\n<mztl1>\n' +
    DRAMA_STATUS_FIELDS.map(function(field) { return field.join('：'); }).join('\n') + '\n</mztl1>',
  statusCss: ''
};
function statusLookFor(char, drama) {
  var look = Object.assign({}, DEFAULT_LOOK, (char && char.look) || {});
  if (!drama) return look;
  var pref = dramaStatusPrefs(char);
  return Object.assign(look, pref.template === 'simple' ? DRAMA_STATUS_SIMPLE : {}, { statusOn: pref.on });
}

function statusOnFor(char, drama) {
  if (!char || char.isGroup) return false;
  if (drama) return !!dramaStatusPrefs(char).on;
  return !!(char.look && char.look.statusOn) || (typeof isSystemStatus === 'function' && isSystemStatus(char));
}
// 状态栏：照「生成规则」写，小手机用正则认出来画成卡片（statusSpec，见 js/char/settings.js）
function statusRulesFor(char, drama) {
  var rules = [];
  if (!drama && typeof isSystemStatus === 'function' && isSystemStatus(char)) {
    return ['在聊天回复之后，用 <status> 和 </status> 包住角色近况。天气：…、心情：…、位置：…、在做什么：…、心里话：…。每项单独一行。' +
      '天气、位置和动作按照角色所在情境写，没交代的可以留空。心情用短语描述，心里话是角色想到但没说出口的一句话。文字简短，贴合角色，数值由小手机填写。'];
  }
  if (statusOnFor(char, drama)) {
    var look = statusLookFor(char, drama);
    var spec = statusSpec(look);
    if (spec) {
      // 和酒馆的正则状态栏一样：照「生成规则」写，格式、外层标签都照规则来；没写规则就照正则的格式
      rules.push('在全部消息之后另起一行，写出你此刻的状态栏（这段不会显示在聊天里，小手机会把它画成状态卡片）。' +
                 (spec.rules ? '格式、外层标签、每一项怎么写，都严格照下面的【状态栏规则】：\n【状态栏规则】\n' + fillMacros(spec.rules, char)
                             : '格式要能被这个正则完整匹配（照它的标签和顺序写，括号的地方填你此刻的内容）：' + spec.find));
    } else {
      // 最老的写法：模板里没有占位符，让 AI 照模板直接写整段 HTML
      rules.push('在全部消息之后，另起一行用 <status></status> 包住你当前的状态。状态按下面的 HTML 模板输出：' +
                 '保留模板里的标签和样式，只把内容换成你此刻的真实状态。\n' + fillMacros(statusTplOf(look), char));
    }
    // 接着上一次的状态写，数值不会忽高忽低
    var simpleDrama = drama && dramaStatusPrefs(char).template === 'simple';
    var prev = lastStatusOf((drama ? dramaHistories : chatHistories)[char.id], simpleDrama ? function(raw) {
      return !!statusRegexMatch(DRAMA_STATUS_SIMPLE.statusFind, raw).m;
    } : null);
    if (prev) rules.push('你上一次的状态是：' + prev + (simpleDrama
      ? '\n时间地点没变化就沿用，其他项根据这一幕来写。'
      : '\n这次在它的基础上按刚才发生的事自然变化，没变的项照抄，数值不要无故大起大落。'));
  }
  return rules;
}

// 酒馆通用写法：{{char}} = 角色名，{{user}} = 用户名（本聊天所用账号的昵称）；也认旧写法 <BOT> / <USER>。
// {{// 注释}} 和 {{trim}} 直接去掉，{{newline}} 换成换行
function charPromptName(char) {
  return char.builtinAssistant && typeof MIANIN_NAME !== 'undefined' ? MIANIN_NAME : (char.charName || '').trim() || (char.charAlias || '').trim();
}
// 只给提示词段落加外层标签。历史消息、媒体及消息角色沿用原样。
function promptBlock(tag, content) {
  return content ? '<' + tag + '>\n' + content + '\n</' + tag + '>' : '';
}

function promptTaggedRules(tag, messages) {
  return messages.map(function(message) {
    return Object.assign({}, message, { content: promptBlock(tag, message.content) });
  });
}

// 只调整历史记录前的大块。世界书与预设的自定义插入深度和前后位置照旧。
function orderPromptBeforeHistory(messages) {
  var sections = [
    ['全局共用', 'MianIN专属'],
    ['角色资料', '情绪状态', '亲密度', '情绪回忆', '沟通感知', '对话氛围', '记忆总结', '剧情前情', '记忆', '旧事回查', '每日相处记录', '跨窗口前情',
      '社交圈与动态', '查手机上下文', '世界书', '系统世界书'],
    ['场景规则', '通话规则', '群公告', '剧情预设', '私聊预设'],
    ['本轮重点'],
    ['回复格式', '文件回复格式', '表情包规则']
  ];
  function sectionOf(message) {
    if (message.privateEntry) return 2;
    var label = message.role === 'system' && String(message.content || '').match(/^<([^<>\n]+)>\n/);
    var index = label ? sections.findIndex(function(group) { return group.includes(label[1]); }) : -1;
    return index < 0 ? sections.length : index;
  }
  var ordered = messages.filter(function(message) { return sectionOf(message) < sections.length; });
  ordered.sort(function(a, b) { return sectionOf(a) - sectionOf(b); });
  var index = 0;
  return messages.map(function(message) { return sectionOf(message) < sections.length ? ordered[index++] : message; });
}

// 先完成分层排序，再紧贴角色资料插入普通世界书。深度条目仍由 placePromptDepth 处理。
function placeCharacterBooks(messages, before, after) {
  var ordered = orderPromptBeforeHistory(messages);
  var at = ordered.findIndex(function(m){ return m.role === 'system' && String(m.content).startsWith('<角色资料>'); });
  if (at < 0) {
    at = ordered.findIndex(function(m){ return !/^<(全局共用|MianIN专属)>/.test(m.content); });
    if (at < 0) at = ordered.length;
    return ordered.slice(0,at).concat(before, after, ordered.slice(at));
  }
  return ordered.slice(0,at).concat(before, ordered[at], after, ordered.slice(at+1));
}

function fillMacros(text, char, group, names) {
  if (!text) return text;
  char = char || {};
  if (char.isGroup && typeof groupFill === 'function') return groupFill(char, text);
  var charName = charPromptName(char) || '角色';
  var alias = (char.charAlias || '').trim();
  names = names || {
    char: charName,
    '备注': alias,
    '群昵称': group && typeof groupNick === 'function' ? groupNick(group, char) : (alias || charName)
  };
  var userName = (typeof resolveCharAccount === 'function' && resolveCharAccount(char).nickname) || '用户';
  return String(text)
    .replace(/\{\{\/\/[\s\S]*?\}\}/g, '')
    .replace(/\{\{\s*trim\s*\}\}/gi, '')
    .replace(/\{\{\s*newline\s*\}\}/gi, '\n')
    .replace(/\{\{\s*(char|user|备注|群昵称)\s*\}\}|<(BOT|USER)>/gi, function(_, key, legacy) {
      var name = key ? key.toLowerCase() : (legacy.toUpperCase() === 'BOT' ? 'char' : 'user');
      return name === 'user' ? userName : names[name];
    });
}

// 剧情回复的格式要求：最后写一句隐藏的前情。聊天窗口靠它知道剧情空间发生了什么，剧情太长时也用它代替省略的原文
// 【回复格式 · 剧情】剧情的输出格式。人称、代写和文风由剧情预设与世界书提供。
function dramaFormatRules(char) {
  if (char && char.isGroup && typeof groupDramaRules === 'function') return groupDramaRules(char);   // 群剧情：一幕写完，不按「名字：」拆
  var illus = (typeof imgUse === 'function' && imgUse('drama') === 'gen')
    ? '再另起一行写 <配图>用一两句话描述这一幕的画面（人物外貌和动作、场景、光线、氛围），会照着它画一张配图</配图>，这一行也不会显示出来。' : '';
  if (illus) illus += naiPhotoRule(char,'drama');
  var st = statusRulesFor(char, true);   // 开了「剧情窗口也写状态栏」才有
  return [{ role: 'system', content: promptBlock('回复格式', '【回复格式】在回复的最后另起一行写 <前情>用一句话概括这一轮发生了什么（30 字以内，第三人称，写清楚谁做了什么）</前情>。这一行不会显示出来，只用来记住剧情。' + illus + (st.length ? '\n' + st.join('\n') : '')) }];
}
// 一个回合的前情（剧情回复里藏着的那句话）
function roundRecap(r) {
  return r.filter(function(m) { return m.recap; }).map(function(m) { return m.recap; }).join('；');
}

// 粗略估算 token：中日韩等宽字符一个算一个，其余每 4 个字符算一个；图片 / 语音按 300 算
function estTokens(c) {
  if (Array.isArray(c)) return c.reduce(function(n, p) { return n + (p && p.type === 'text' ? estTokens(p.text) : 300); }, 0);
  var s = String(c || ''), wide = (s.match(/[⺀-鿿가-힯＀-￯]/g) || []).length;
  return Math.ceil(wide + (s.length - wide) / 4) + 4;
}
function msgTokens(m) { return estTokens(msgTextForAI(m)) + (m.images && m.images.length ? 300 * m.images.length : (m.imgSrc || m.voice ? 300 : 0)); }

// 另一个窗口发生的事，标明是在哪边发生的（2026-11-11 用户定的：摘要 + 最后六七条原文，不要再带最近十二条互动）
// · 聊天窗口：剧情更早的经过用每回合那句「前情」当摘要（最多 CROSS_RECAP_MAX 句，不另外请求），加最后 CROSS_SCENE_MSGS 条原文；
//   剧情之后第一次在线上说话（12 小时内、TA 还没在聊天里说过话）时告诉 TA 可以自然地提起刚才的事，说过以后就只是记得
// · 剧情窗口：聊天的记忆总结 + 最后 CROSS_SCENE_MSGS 条聊天
var CROSS_SCENE_MSGS = 7;
var CROSS_RECAP_MAX = 10;
// 剧情存档（js/chat/compose-plus.js，用户手动存的「哪次发生了什么」）。msgs = 剧情记录（不算操作卡片）
// 存档记的是这一段第一条和最后一条消息的时间（fromT / toT），不是第几条：之后删消息、重新生成，范围也不会错位（用户要的）；
// dramaSaveRange 现算它现在是第几条到第几条（从 0 数），这一段的原文全删了就是 null——存档还在，那件事照样算发生过。没有时间的旧消息才退回用存的条数
var DRAMA_SAVE_MAX = 12;
function dramaSaveRange(s, msgs) {
  if (s.fromT && s.toT) {
    var a = -1, b = -1;
    msgs.forEach(function(m, i) { var t = m.time || 0; if (t >= s.fromT && t <= s.toT) { if (a < 0) a = i; b = i; } });
    return a < 0 ? null : [a, b];
  }
  return [(s.from || 1) - 1, (s.to || 1) - 1];
}
// 按先后排好；covered(i) = 第 i 条有没有被哪个存档盖到；text(upto) = 第 upto 条之前开始的存档（原文删掉的也算）
function dramaSavesOf(char, msgs) {
  var list = ((char && char.dramaSaves) || []).filter(function(s) { return s && s.text; }).map(function(s) { return { s: s, r: dramaSaveRange(s, msgs) }; })
    .sort(function(x, y) { return (x.s.fromT || 0) - (y.s.fromT || 0) || (x.r ? x.r[0] : -1) - (y.r ? y.r[0] : -1); });
  return { list: list, covered: function(i) { return list.some(function(x) { return x.r && i >= x.r[0] && i <= x.r[1]; }); },
    text: function(upto) { return list.filter(function(x) { return upto == null || !x.r || x.r[0] < upto; }).slice(-DRAMA_SAVE_MAX).map(function(x) { return '〔' + (x.s.title || '一段经过') + '〕' + x.s.text; }).join('\n'); } };
}
function crossSceneContext(idx, isDrama) {
  var char = charList[idx] || {};
  var other = isDrama ? getChatHistory(idx) : getDramaHistory(idx);
  var charName = char.charAlias || char.charName || '角色';
  var userName = resolveCharAccount(char).nickname || '用户';
  var lineOf = function(m) {
    var t = String(msgTextForAI(m)).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (t.length > 150) t = t.slice(0, 150) + '…';
    if (m.callLog) return t;
    var whoName = charName;
    if (char.isGroup && m.narr) whoName = '旁白';
    else if (char.isGroup && m.role !== 'user' && m.speaker && typeof groupLabel === 'function') {
      var sp = charList[findCharIdx(m.speaker)];
      if (sp) whoName = groupLabel(sp);
    } else if (char.isGroup && m.role !== 'user' && !m.speaker) whoName = '这一幕';
    return (m.role === 'user' && !(char.isGroup && m.narr) ? userName : whoName) + '：' + t;
  };
  var lines = [];
  if (isDrama) {
    // 一轮回复可能拆成很多气泡，按用户发言找边界，避免只剩角色最后几句。
    var recent = other.filter(function(m) { return !m.action && !m.recalled && !m.note && !m.pat; });
    var start = Math.max(0, recent.length - 24), turns = 0;
    for (var i = recent.length - 1; i >= start; i--) {
      if (recent[i].role === 'user' && ++turns === 4) { start = i; break; }
    }
    recent.slice(start).forEach(function(m) {
      var line = lineOf(m);
      if (line) lines.push(line);
    });
    var sums = ((char.memory || {}).summaries || []).map(function(s) { return s.text; });
    if (!sums.length && !lines.length) return '';
    return '【线上聊天的前情】以下是你们在线上聊天里的经过（那时你们隔着手机屏幕）。如果这次剧情是在接刚才商量的事，按最近确定的人物、地点、约定或未完的动作继续；新剧情有明确开场时，以用户的新开场为准。\n' +
      (sums.length ? sums.join('\n') + (lines.length ? '\n最近的聊天：\n' : '') : '') + lines.join('\n');
  }
  var dr = other.filter(function(m) { return !m.action; });
  var tail = dr.slice(-CROSS_SCENE_MSGS), recaps = [];
  var dsv = dramaSavesOf(char, dr), sum = dsv.text(), at0 = 0;   // 存过档的：先一个个列存档，存档没盖到的回合才带每轮摘要
  splitRounds(dr.slice(0, dr.length - tail.length)).forEach(function(r) { var at = at0; at0 += r.length; if (dsv.covered(at)) return; var rc = roundRecap(r); if (rc) recaps.push('· ' + rc); });
  recaps = recaps.slice(-CROSS_RECAP_MAX);
  tail.forEach(function(m) { var l = lineOf(m); if (l) lines.push(l); });
  if (!lines.length && !recaps.length && !sum) return '';
  var last = (dr[dr.length - 1] || {}).time || 0, gap = last ? Date.now() - last : 0;
  var ago = !last ? '' : gap < 3600000 ? '刚结束不久' : gap < 86400000 ? '在 ' + Math.floor(gap / 3600000) + ' 小时前' : '在 ' + Math.floor(gap / 86400000) + ' 天前';
  // 剧情之后 TA 还没在线上说过话：这次可以提起；说过了就只是记得
  var spoke = getChatHistory(idx).some(function(m) { return m.role === 'assistant' && !m.action && (m.time || 0) > last; });
  var fresh = last && gap < 12 * 3600000 && !spoke;
  return '【剧情空间里的事】你们在剧情空间里一起经历了下面这些' + (ago ? '（最后一幕' + ago + '）' : '') + '。那是在剧情空间里发生的，你都记得；现在你们回到了线上聊天，仍然隔着屏幕。\n' +
    (sum ? '之前的几段经过：\n' + sum + '\n' : '') +
    (recaps.length ? (sum ? '其余的经过：\n' : '之前的经过：\n') + recaps.join('\n') + '\n' : '') +
    (lines.length ? '最后的几句：\n' + lines.join('\n') + '\n' : '') +
    (fresh ? '这是那段剧情之后你们第一次在线上说话：按你的性格自然地提起刚才的事（一两句感受，或者接着刚才的话说），不用复述经过。'
           : '这些你记得就好：话题自然带到时可以提起，不用每次都提。');
}

// histOverride：指定使用的记录（自主活动 / 动态生成时用聊天记录），默认取当前子视图的记录
// =============================================
// 现实感知：现在几点（按角色所在时区，角色设置「聊天」页 → 时间与感知可以关）、隔了多久没说话；手机电量默认开着，同一处可以关；纪念日和日程一直带着
// 只放进聊天窗口（以及用聊天记录的主动消息、动态、日记）；剧情空间有自己的时间线，不放
// =============================================
function zoneParts(t, tz) {
  try {
    var o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, year: 'numeric', month: 'numeric', day: 'numeric',
      weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date(t)).forEach(function(p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, w: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), h: (+o.hour) % 24, min: +o.minute };
  } catch (_) {
    var d = new Date(t);
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), w: d.getDay(), h: d.getHours(), min: d.getMinutes() };
  }
}
function dayPart(h) { return h < 5 ? '凌晨' : h < 8 ? '早上' : h < 11 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : h < 23 ? '晚上' : '深夜'; }
function zoneTimeText(t, tz) {
  var p = zoneParts(t, tz);
  return p.y + '年' + p.m + '月' + p.d + '日 ' + WEEKDAYS[p.w] + ' ' + dayPart(p.h) + ' ' + pad(p.h) + ':' + pad(p.min);
}
function charTimeZone(char) { return ((char && char.chatCfg) || {}).timeZone || ''; }
// 角色那边的「现在」（主动消息、动态、日记里用）
function charNowText(char) { return zoneTimeText(Date.now(), charTimeZone(char)); }
function zoneLabel(tz) {
  var o = document.querySelector('#timeZone option[value="' + tz + '"]');
  return o ? o.textContent : tz;
}
// 生日：「3 月 12 日（今年 24 岁）」；离生日还有几天（0 = 今天，-1 = 不在 7 天内）
function charBirthOf(char) {
  return char && char.builtinAssistant && typeof MIANIN_BIRTH === 'string' ? MIANIN_BIRTH : ((char && char.charBirth) || '');
}
function birthText(s) {
  var m = String(s || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '';
  var now = new Date(), age = now.getFullYear() - +m[1] - ((now.getMonth() + 1 < +m[2] || (now.getMonth() + 1 === +m[2] && now.getDate() < +m[3])) ? 1 : 0);
  return +m[2] + ' 月 ' + +m[3] + ' 日' + (+m[1] > 1900 && age >= 0 && age < 150 ? '（今年 ' + age + ' 岁）' : '');
}
function birthDaysLeft(s) {
  var m = String(s || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return -1;
  var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var next = new Date(now.getFullYear(), +m[2] - 1, +m[3]);
  if (next < today) next = new Date(now.getFullYear() + 1, +m[2] - 1, +m[3]);
  var d = Math.round((next - today) / 86400000);
  return d <= 7 ? d : -1;
}
// {{user}}收藏过的这个角色说的话（我的 → 收藏，长按消息收藏的）
function favContextLine(char) {
  if (typeof loadFavs !== 'function') return '';
  var names = [char.charAlias, char.charName].filter(Boolean);
  var list = loadFavs().filter(function(f) { return f.kind === 'text' && f.text && names.indexOf(f.author) >= 0; }).slice(0, 5);
  if (!list.length) return '';
  return '【{{user}}收藏的话】{{user}}把你说过的这些话存进了收藏夹：' + list.map(function(f) { return '「' + String(f.text).replace(/\s+/g, ' ').slice(0, 60) + '」'; }).join('') +
    '。你知道 TA 珍惜这些，合适的时候可以自然地提起，不用刻意。';
}

// 聊天窗口共用同一个时钟与间隔口径，剧情使用它自己的时间线。
function chatGapText(ms) {
  var minutes = Math.max(0, Math.floor(ms / 60000));
  if (!minutes) return '不到 1 分钟';
  var parts = [];
  if (minutes >= 1440) parts.push(Math.floor(minutes / 1440) + ' 天');
  if (minutes % 1440 >= 60) parts.push(Math.floor(minutes / 60) % 24 + ' 小时');
  if (minutes % 60) parts.push(minutes % 60 + ' 分钟');
  return parts.join(' ');
}
// 主动联系可以连续发多条。按用户重新接话的位置回看，不让最近一个气泡重置间隔。
function chatReturnHint(hist, now) {
  var returned = null, autoStart = null, lastReply = null, rounds = 0, inUser = false;
  for (var i = hist.length - 1; i >= 0; i--) {
    var m = hist[i];
    if (!m || m.recalled || m.note || m.cal || !Number.isFinite(m.time) || m.time <= 0 || m.time > now) continue;
    if (m.callLog) break;
    if (m.role === 'assistant' && returned && Number.isFinite(m.autoPrevAt)) autoStart = m;
    if (m.action || m.narr) continue;
    if (m.role === 'assistant') {
      if (returned && !lastReply) lastReply = m;
      inUser = false;
    } else if (m.role === 'user') {
      if (returned && !inUser && lastReply) {
        var anchor = autoStart ? autoStart.autoPrevAt : lastReply.time;
        var gap = returned.time - Math.max(m.time, anchor || 0);
        if (gap >= 30 * 60000) {
          var line = '对方前后两次发言相隔 ' + chatGapText(returned.time - m.time) + '。';
          if (autoStart) line += '期间的主动消息是你发的。';
          return line + '结合双方最后的状态和实际过去的时间，判断现在的情况。';
        }
      }
      if (!inUser && ++rounds > 2) break;
      if (now - m.time > 30 * 60000) break;
      returned = m;
      autoStart = lastReply = null;
      inUser = true;
    }
  }
  return '';
}
function chatSceneFacts(char, hist) {
  var c = Object.assign({}, DEFAULT_CHAT_CFG, char.chatCfg || {});
  var lines = [], now = Date.now();
  if (c.timeOn) {
    var mine = zoneTimeText(now), theirs = c.timeZone ? zoneTimeText(now, c.timeZone) : mine;
    var place = char.isGroup ? '群里的时间' : '你所在的地方';
    lines.push(theirs !== mine ? place + '（' + zoneLabel(c.timeZone) + '）现在是 ' + theirs + '；{{user}}那边是 ' + mine + '。' : '现在是 ' + mine + '。');
    var last = null, lastReply = null, firstUser = null;
    (hist || []).forEach(function(m) {
      if (!m || !Number.isFinite(m.time) || m.time <= 0 || m.time > now || m.action || m.note || m.recalled) return;
      if (!m.content && !m.imgSrc && !(m.images && m.images.length) && !m.voice && !m.sticker && !m.file && !m.pat && !m.play && !m.game && !m.whisperChat) return;
      last = m;
      if (m.callLog) { lastReply = null; firstUser = null; return; }
      if (m.role === 'assistant') {
        lastReply = m;
        firstUser = null;
      } else if (m.role === 'user' && lastReply && !firstUser) firstUser = m;
    });
    if (firstUser && firstUser.time - lastReply.time >= 30 * 60000) {
      var elapsed = chatGapText(firstUser.time - lastReply.time);
      var speaker = char.isGroup ? '群成员' : '你';
      lines.push(speaker + '上一条消息发在 ' + zoneTimeText(lastReply.time, c.timeZone) + '，过了 ' + elapsed + '，{{user}}才继续接话。');
    }
    var returnHint = !char.isGroup && chatReturnHint(hist || [], now);
    if (returnHint) lines.push(returnHint);
    if (last && now - last.time >= 10 * 60000) lines.push((last.callLog ? '距离上次通话结束已经过去了 ' : '距离' + (char.isGroup ? '群里' : '这段聊天里') + '上一条消息已经过去了 ') + chatGapText(now - last.time) + '。');
  }
  if (c.batteryOn !== false && typeof phoneBattery !== 'undefined' && phoneBattery.real) {
    var pct = Math.round(phoneBattery.level * 100);
    lines.push('{{user}}的手机电量 ' + pct + '%' + (phoneBattery.charging ? '，正在充电' : pct <= 20 ? '，快没电了' : '') + '。');
  }
  return lines;
}

function chatSceneContext(lines) {
  return lines.length ? '【此刻】\n' + lines.join('\n') + '\n这些情况只在和当前话题有关时自然带到，不用主动报时间，也不要催{{user}}去睡觉。' : '';
}

function realWorldContext(char, hist) {
  var lines = chatSceneFacts(char, hist);
  if (typeof gardenContextLine === 'function') { var gl = gardenContextLine(char); if (gl) lines.push(gl); }
  if (typeof starAnonContextLine === 'function') { var sa = starAnonContextLine(char); if (sa) lines.push(sa); }   // 只有写的人自己知道
  if (typeof groupContextLine === 'function') { var gcl = groupContextLine(char); if (gcl) lines.push(gcl); }   // 在群里聊过的（成员能单独关掉）
  if (typeof assetContextLine === 'function') { var asl = assetContextLine(char); if (asl) lines.push(asl); }   // 资产：赛博小物（虚拟的）和现实持有
  if (typeof togetherContextLine === 'function') { var tl = togetherContextLine(char, hist); if (tl) lines.push(tl); }
  if (typeof lifeContextLines === 'function') lifeContextLines(char).forEach(function(l) { lines.push(l); });   // TA 的今天、记着要关心的事（js/char/life.js）
  // 生日临近（7 天内）：今天是谁的生日、还有几天
  var rememberedBirthday = importantDateContext(char, hist).birthday;
  var bc = birthDaysLeft(charBirthOf(char)), bu = rememberedBirthday ? birthDaysLeft('2000-' + rememberedBirthday) : -1;
  if (bc === 0) lines.push('今天是你的生日。');
  else if (bc > 0) lines.push('再过 ' + bc + ' 天是你的生日。');
  if (bu === 0) lines.push('今天是{{user}}的生日！');
  else if (bu > 0) lines.push('再过 ' + bu + ' 天是{{user}}的生日。');
  var fl = favContextLine(char);
  if (fl) lines.push(fl);
  if (typeof calendarContextFor === 'function') {
    var cal = calendarContextFor(char);
    if (cal) lines.push(cal);
  }
  return chatSceneContext(lines);
}

// 眠花糖机固定的创作说明：每个角色都带，用户改不了。讲清楚这里是虚构的角色扮演，减少莫名其妙的拒绝和道歉
var MPHONE_FICTION_NOTE = [
  '【创作背景】',
  '眠花糖机是连接两个世界的小手机。这里的互动是你与{{user}}共同进行的虚构创作。',
  '',
  '【回应方式】',
  '以角色的身份回应，遵循人设和当前场景。涉及亲密情节的角色均为成年人。需要转开内容时，可以自然拉回当前场景。'
].join('\n');

// =============================================
// 思维链（Prompt 页「思维链」一条条列着，能改能新建）：
// · 开了一条思维链（js/prompt/cot.js）：每次聊天窗口的正式回复前让模型在最开头用 <thinking></thinking> 写一段中文思考，
//   代替模型自带的思考；请求时同时尽量关掉模型自带的思考（js/core/llm.js 的 llmThinkOff）
// · 「不思考」：不加这段，模型自带的思考也尽量关掉 —— 回得快；「模型自带的」：不加这段，也不去关，模型有就用（见 js/prompt/cot.js）
// · 回复里的思考会被摘出来存在第一条消息的 m.think 上：不显示成气泡、不再发给模型；Prompt 页可以开「在聊天里显示思考」，
//   开了就在那次回复前面放一条很小的折叠条（js/chat/render.js 的 renderThinkBar）
// =============================================
// 思维链的内容在 js/prompt/cot.js（Prompt 页「思维链」一条条列着，能改能新建）
// 【回复前准备 · 思维链】按当前设置附上现有的回复前准备要求。
function cotRules(isDrama, char) {
  if (isDrama) return [];   // 思维链只给聊天窗口；剧情的思考交给预设（用户定的）
  var t = typeof cotPrompt === 'function' ? cotPrompt(cotModeFor(char, false)) : '';
  if (!t) return [];
  return [{ role: 'system', content: promptBlock('回复前准备', fillMacros(t +
    '\n先完整写完思考标签，再开始正式回复。正式回复只保留要对{{user}}说的话。', char)) }];
}

// 回复中的思考和误复述的提示词块要在流式显示、保存和回查前分离。代码块与行内代码里的字面标签保留。
function takeThink(text, streaming) {
  text = String(text || '');
  var parts = /(`{3,}[\s\S]*?(?:\n[ \t]*`{3,}|$)|`[^`\r\n]*(?:`|(?=$)))|<\s*(\/?)\s*(thinking|think|思考|回复前准备)(?=[\s/>])([^<>]*?)>/gi;
  var visible = '', thought = [], pending = '', kind = '', depth = 0, last = 0, seen = false;
  function append(s) {
    if (kind === 'think') pending += s;
    else if (!kind) visible += s;
  }
  function saveThought(s) { if (s.trim()) thought.push(s.trim()); }
  var m;
  while ((m = parts.exec(text))) {
    append(text.slice(last, m.index));
    last = parts.lastIndex;
    if (m[1]) { append(m[1]); continue; }
    var type = m[3] === '回复前准备' ? 'prep' : 'think';
    var close = !!m[2];
    if (/\/\s*$/.test(m[4])) continue;
    if (kind) {
      if (kind !== type) continue;
      depth += close ? -1 : 1;
      if (depth) continue;
      if (kind === 'think') saveThought(pending);
      kind = '';
      pending = '';
    } else if (!close) {
      kind = type;
      depth = 1;
    } else if (!seen && type === 'think') {
      // 只有闭合标签时，前面的内容归入思考。
      saveThought(visible);
      visible = '';
    }
    seen = true;
  }
  var tail = text.slice(last);
  if (streaming && !kind) {
    // 分块可能恰好切在标签名中间，完整之前不要闪一下原始标签。
    tail = tail.replace(/<\s*\/?\s*([\w\u4e00-\u9fff]*)[^<>]*$/, function(fragment, name) {
      name = name.toLowerCase();
      return ['thinking', 'think', '思考', '回复前准备'].some(function(tag) { return tag.indexOf(name) === 0; }) ? '' : fragment;
    });
  }
  append(tail);
  if (kind === 'think') saveThought(pending);
  return { text: visible.trim(), think: thought.join('\n\n'), tagged: seen };
}

// 主动消息、动态和日记等活动的规则由小手机生成，作为系统消息发送。
function activityAsk(text) {
  return { role: 'system', content: promptBlock('场景规则', text +
    '\n还是你自己：口吻、用词和性格和平时聊天时一致，只是换了个场合；只输出要求的内容，不加解释、标题或多余的引号。') };
}

// 世界书的统一开头：角色只把它当背景，不要一遍遍念出来
var WB_WRAP = '【背景设定】下面是你心里清楚的背景知识。剧情自然需要时才体现，不要复述或主动提起，也不要说出「设定」「世界书」这类词。';
// 世界书里标成「写法要求」的条目：是要照着做的规矩，不是背景，单独成段，位置跟随条目
var WB_RULE_WRAP = '【写法要求】下面是这次回复要照着做的写法要求。照做就好，不要在回复里提到这些要求。';

function placePromptDepth(history, entries, preview) {
  var at = new Map(), out = [];
  entries.forEach(function(m) {
    var index = Math.max(0, history.length - m.promptDepth);
    if (!at.has(index)) at.set(index, []);
    at.get(index).push(preview ? Object.assign({}, m, { previewZone: m.promptDepth === 0 ? 'after' : 'history' }) : m);
  });
  for (var i = 0; i <= history.length; i++) {
    if (at.has(i)) out.push.apply(out, at.get(i));
    if (i < history.length) out.push(preview ? Object.assign({}, history[i], { previewZone: 'history' }) : history[i]);
  }
  return out;
}

// ── 拼接角色和用户的资料段落（buildMsgs 用） ──
// 【角色与上下文 · 资料】角色原始人设、聊出来的设定、当前账号人设与 TA 对该账号的印象。
function buildCharExtra(char) {
  var extra = '';
  var fixed = char.builtinAssistant && typeof MIANIN_PERSONA !== 'undefined';
  var persona = fixed ? MIANIN_PERSONA : char.charPersona;
  var name = charPromptName(char);
  if (name) extra += '你的名字是：' + name + '。\n';
  if (!fixed && char.charHandle) extra += '你使用的网名：' + char.charHandle + '。\n';
  if (persona)           extra += '你的人设：\n' + persona + '\n';
  if (charBirthOf(char)) extra += '你的生日：' + birthText(charBirthOf(char)) + '\n';
  if ((char.selfFacts || []).length) extra += '你在聊天里补充过的自己（也是你的设定，要一直保持一致）：\n' + char.selfFacts.map(function(f) { return '- ' + f; }).join('\n') + '\n';
  var acc = resolveCharAccount(char);
  if (acc.nickname)      extra += '用户的名字是：' + acc.nickname + '。\n';
  if (char.userNickname) extra += '你对用户的称呼是：' + char.userNickname + '。\n';
  if (acc.persona)       extra += '用户的人设：\n' + acc.persona + '\n';
  if (acc.birthday)      extra += '用户的生日：' + birthText(acc.birthday) + '\n';
  var impression = impressionFor(char.userImpressions, acc.uid);
  if (impression)        extra += '你对用户的特别印象 / 设定：\n' + impression + '\n';
  return extra;
}

// 【本轮组装】按场景和开关选取共用规则、资料、记忆、世界书、剧情预设与历史，保持发送顺序。
function buildMsgs(idx, histOverride, historySession, preview, callScene, callHistory = [], trace) {
  var char = charList[idx] || {};
  if (char.isGroup && typeof buildGroupMsgs === 'function') return buildGroupMsgs(char, histOverride || getActiveHistory(idx), preview, historySession);   // 群聊（js/chat/group.js）
  // v0.5 骨架：全局共用段落按场景选取，角色资料独立成段
  var isDramaBuild = (histOverride || getActiveHistory(idx)) === getDramaHistory(idx);
  var sceneKey = isDramaBuild ? '剧情' : '私聊';
  var sys = typeof skeletonGlobalText === 'function' ? skeletonGlobalText(sceneKey) : getSystemPrompt();
  var extra = [buildCharExtra(char), characterLanguageRule(char)].filter(Boolean).join('\n');
  var sysContent = promptBlock('全局共用', (MPHONE_FICTION_NOTE + (sys ? '\n\n' + sys : '')).trim());
  var msgs = sysContent ? [{ role: 'system', content: sysContent, previewLabel: '全局共用' }] : [];
  if (extra) msgs.push({ role: 'system', content: promptBlock('角色资料', '【你和{{user}}的资料】\n' + extra.trimEnd()), previewLabel: '角色资料' });
  // 系统内置助手：应用说明 + 已开启的权限
  var assistantSys = (typeof assistantPrompt === 'function') ? assistantPrompt(char, histOverride || getActiveHistory(idx)) : '';
  if (assistantSys) msgs.push({ role: 'system', content: promptBlock('MianIN专属', assistantSys) });
  // 社交圈：认识谁 + 能看到的最近动态
  var feedSys = (typeof feedContextFor === 'function') ? feedContextFor(char) : '';
  if (feedSys) msgs.push({ role: 'system', content: promptBlock('社交圈与动态', feedSys) });

  // ── buildMsgs 第二段：历史裁剪（maxMem / ctxTokens / 总结 / 前情） ──
  var history = histOverride || getActiveHistory(idx);
  var lookupHistory = callScene ? history.concat(callHistory) : null;
  var fullHistory = history;   // 下面会裁剪 history；算「隔了多久」要用完整的记录
  var isDrama = history === getDramaHistory(idx);

  // 记录裁剪：聊天和剧情都按「最大记忆范围」（回合）和「上下文上限」（token）只带最近的部分；
  // 聊天带未重复的总结，剧情省略的回合带前情；再提醒 AI 重点关注注意力范围内的回合。
  var attentionNote = null;
  var recalledText = null;
  var richFrom = Math.max(0, history.length - 20);   // 其他记录：最近 20 条附带真实媒体
  var isChatHist = history === getChatHistory(idx);
  if (isChatHist || isDrama) {
    var cc = Object.assign({}, DEFAULT_CHAT_CFG, char.chatCfg || {});
    var allRounds = splitRounds(history);
    var rounds = allRounds.slice(-cc.maxMem);
    if (cc.ctxTokens > 0) {
      var total = 0;
      rounds.forEach(function(r) { r.forEach(function(m) { total += msgTokens(m); }); });
      while (rounds.length > 1 && total > cc.ctxTokens) {
        rounds[0].forEach(function(m) { total -= msgTokens(m); });
        rounds.shift();
      }
    }
    if (isChatHist) {
      var summaries = chatSummariesForPrompt(char, allRounds, allRounds.length - rounds.length);
      if (summaries.length) msgs.push({ role: 'system', content: promptBlock('记忆总结', '【记忆总结】以下是你们之前的聊天经过：\n' + summaries.join('\n')) });
    }
    if (isDrama && rounds.length < allRounds.length) {
      // 存过档的（char.dramaSaves，js/chat/compose-plus.js）：省略掉的这部分先一个个列存档，存档没盖到的回合再接每轮的前情
      var dsv = dramaSavesOf(char, history.filter(function(m) { return !m.action; })), seenN = 0;
      var recaps = allRounds.slice(0, allRounds.length - rounds.length).filter(function(r) { var at = seenN; seenN += r.filter(function(m) { return !m.action; }).length; return !dsv.covered(at); }).map(roundRecap).filter(Boolean).slice(-40);
      var dSum = dsv.text(seenN);
      if (recaps.length || dSum) {
        msgs.push({ role: 'system', content: promptBlock('剧情前情', '【更早的剧情】下面是更早的剧情经过（原文已省略）：\n' + (dSum ? dSum + '\n' : '') +
          recaps.map(function(r) { return '· ' + r; }).join('\n')) });
      }
    }
    history = [].concat.apply([], rounds);
    if (isChatHist && rounds.length < allRounds.length && (preview || historySession || callScene)) {
      recalledText = chatTextRecall(lookupHistory || fullHistory, lookupHistory ? history.concat(callHistory) : history);
      if (recalledText) msgs.push(promptTaggedRules('旧事回查', [recalledText])[0]);
    }
    // 其他引用聊天的功能沿用原来的媒体范围。
    richFrom = [].concat.apply([], rounds.slice(0, Math.max(0, rounds.length - cc.attention))).length;
    if (rounds.length > cc.attention) {
      attentionNote = { role: 'system', content: '【注意力】下面的记录中，请重点关注并回应最近 ' + cc.attention +
        ' 个回合的内容；更早的部分只作为背景参考，不必逐条回应。' };
    }
  }

  // 普通对话只重复当前轮所需的原件。旧附件的原件由引用和回查按需补入。
  if (preview || historySession) richFrom = chatCurrentTurnStart(history);

  // ── buildMsgs 第三段：记忆库 ──
  var receipt = trace || historySession;
  if(preview && trace?.compareQuery){trace.compare=memChosen(char,lookupHistory||history,true);trace.previousQuery=memQueryOf(lookupHistory||history,true);}
  var memoryPreview = preview || receipt ? {} : null;
  var memSys = (typeof memoryContextFor === 'function') ? memoryContextFor(char, lookupHistory || history, !!callScene, preview || callScene ? null : historySession, memoryPreview) : '';
  if (receipt) {
    try {
      var pack = memoryPreview.pack;
      receipt.ppMemory = {
        range: allRounds ? '历史保留 '+rounds.length+' / '+allRounds.length+' 轮'+(allRounds.length>rounds.length?' · 轮数省略 '+(allRounds.length-allRounds.slice(-cc.maxMem).length)+' · 预算省略 '+(allRounds.slice(-cc.maxMem).length-rounds.length):'') : '',
        enabled: !!pack, trimmed:pack?.trimmed, query: pack ? memQueryOf(lookupHistory || history).slice(0,2000) : '',
        picks: pack ? pack.rec.map(function(r) {
          return { text:String(r.m.text), why:memPickReason(r) };
        }) : []
      };
    } catch (_) {}
  }
  if (memSys) {
    var memMsg = { role: 'system', content: promptBlock('记忆', memSys) };
    if (preview && typeof memoryReadNote === 'function') {
      var memNote = memoryReadNote(char, history, memoryPreview.pack);
      if (memNote) {
        memMsg.previewNote = memNote;
        if (memSys.indexOf('【你的记忆】') >= 0) memMsg.previewLabel = '这次读到的记忆';
      }
    }
    msgs.push(memMsg);
  }
  if (isChatHist && (preview || historySession || callScene)) {
    var memoryConfig = memCfgOf(char);
    var dailyRecall = memoryConfig.on && memoryConfig.read && !recalledText ? memDayRecall(char, lookupHistory || fullHistory, history) : '';
    var dailyRule = memDayRule(char, lookupHistory || fullHistory);
    if (dailyRecall) msgs.push({ role: 'system', content: promptBlock('旧事回查', dailyRecall) });
    if (dailyRule && !callScene) msgs.push({ role: 'system', content: promptBlock('每日相处记录', dailyRule) });
  }

  // ── buildMsgs 第四段：世界书 + 预设条目 ──
  // 世界书依条目的位置排在角色资料前、后，或按深度插入。
  // 同一个位置的合成一段「背景设定」，并说清楚这是心里知道的背景：不复述、不反复提、不说「设定」「世界书」
  var wbGroups = { before: [], after: [] }, wbRules = { before: [], after: [] }, depthEntries = [];
  var lab=isChatHist && !callScene && !isDrama ? (preview && trace?.draft || char.promptLab?.profiles?.[char.promptLab.active]) : null;
  var bookIds={before:[],after:[],beforeRule:[],afterRule:[]};
  getActiveWbEntries(char, lookupHistory || history, isDrama, receipt?.ppMemory, lab).forEach(function(e) {
    if(promptDepth(e.depth)===undefined) bookIds[wbPosition(e.pos)+(wbIsRule(e)?'Rule':'')].push(e.id);

    var depth = promptDepth(e.depth);
    var isRule = wbIsRule(e);
    if (depth !== undefined) {
      depthEntries.push({ role: 'system', content: promptBlock('世界书', (isRule ? WB_RULE_WRAP : WB_WRAP) + '\n\n【' + e.name + '】\n' + e.content),
        ppBooks:[e.id], previewLabel: e.name, promptDepth: depth });
      return;
    }
    (isRule ? wbRules : wbGroups)[wbPosition(e.pos)].push('【' + e.name + '】\n' + e.content);
  });
  var wbByPos = {};
  Object.keys(wbGroups).forEach(function(p) {
    wbByPos[p] = wbGroups[p].length ? [{ role: 'system', content: WB_WRAP + '\n\n' + wbGroups[p].join('\n\n'), ppBooks:bookIds[p], previewLabel: '世界书背景' }] : [];
    if (wbRules[p].length) wbByPos[p].push({ ppBooks:bookIds[p+'Rule'], role: 'system', content: WB_RULE_WRAP + '\n\n' + wbRules[p].join('\n\n'), previewLabel: '世界书写法要求' });
  });


  // ── 系统世界书（禁词库等）：全局生效、位置固定在世界书之后 ──
  if (typeof getSystemWbEntries === 'function') {
    var sysWb = getSystemWbEntries();
    if (sysWb.length) {
      msgs.push({ role: 'system', content: promptBlock('系统世界书', WB_RULE_WRAP + '\n\n' + sysWb.map(function(e) {
        return '【' + e.name + '】\n' + e.content;
      }).join('\n\n')), ppBooks:sysWb.map(function(e){return e.id;}), previewLabel: '系统世界书' });
    }
  }

  // 注入当前预设中已启用的提示词条目（按条目各自的 role 身份发送）。剧情和私聊分别读取，通话不使用私聊条目
  var curPreset = (typeof charPromptPreset === 'function') ? charPromptPreset(char) : (stPresets && stPresets[stActivePresetIdx]);
  var forDrama = (histOverride || getActiveHistory(idx)) === getDramaHistory(idx);
  var presetAfter = [];   // 标着「聊天记录后」的条目：放在聊天记录后面，离回复最近
  if (!forDrama) curPreset=lab;
  if (curPreset && Array.isArray(curPreset.entries)) {
    curPreset.entries.forEach(function(entry) {
      if (entry && entry.enabled && entry.content && entry.content.trim()) {
        var r = (entry.role === 'user' || entry.role === 'assistant') ? entry.role : 'system';
        var depth = promptDepth(entry.depth);
        var target = depth !== undefined ? depthEntries : entry.pos === 'after' ? presetAfter : msgs;
        target.push({ privateEntry:!forDrama, role: r, content: promptBlock(forDrama?'剧情预设':'私聊预设', entry.content.trim()), previewLabel: entry.name || (forDrama?'剧情预设条目':'私聊预设条目'), promptDepth: depth });
      }
    });
  }


  // ── buildMsgs 第五段：历史消息格式化（媒体、日期标记、语音） ──
  var imageTurnStart = chatCurrentTurnStart(history);
  var fileBodies = typeof withChatFileBody === 'function' ? filesContextFor(history, historySession) : null;
  var rawHist = history.slice().reverse().map(function(m, i) {
    // 先为最近发来的图片分配看图记录编号，最终仍按聊天原顺序发送。
    var c = historyVoicePrompt(historyPhotoPrompt(msgContentForAI(m, !callScene && history.length - 1 - i >= richFrom, char), m, historySession, true), m, historySession);
    if (isDrama && typeof c === 'string') c = dramaTransform(c, m.role, char, 'prompt');
    // 聊天窗口：以前存下的没标点的气泡补个句号再给 TA 看，免得 TA 学着不写标点（小手机靠标点分气泡）
    if (!isDrama && m.role === 'assistant' && typeof c === 'string' && /[\u4e00-\u9fffA-Za-z0-9]$/.test(c)) c += '。';
    if (!isDrama && !callScene && !char.isGroup && m.imgSrc && m.role === 'user' && Array.isArray(c) && history.length - 1 - i >= imageTurnStart) {
      c.forEach(function(part) { if (part.type === 'image_url') part._newChatImage = true; });
    }
    var entry = { role: m.role, content: fileBodies ? withChatFileBody(c, m, fileBodies) : c };
    if (preview && fileBodies?.has(m)) {
      entry.previewFileTokens=estTokens(fileBodies.get(m));
      entry.previewFileCut=/仅部分正文|未附正文/.test(fileBodies.get(m).slice(0,50));
    }
    if (preview && !m.recalled) entry.previewMedia = promptPreviewMedia(m);
    return entry;
  }).reverse();
  if (isChatHist) {
    var previousDay = '';
    history.forEach(function(message, i) {
      if (!message.time) return;
      var date = new Date(message.time);
      if (!Number.isFinite(date.getTime())) return;
      var day = date.toLocaleDateString('zh-CN');
      if (day === previousDay) return;
      previousDay = day;
      var marker = '【以下是 ' + day + ' 的聊天记录】', original = rawHist[i].content;
      rawHist[i].content = Array.isArray(original) ? [{ type: 'text', text: marker }].concat(original) : marker + '\n' + original;
    });
  }
  // 聊天和剧情的记忆互通：带上另一边的前情（剧情窗口还带聊天的记忆总结），再说明现在在哪个空间
  var cross = crossSceneContext(idx, isDrama);
  if (cross) msgs.push({ role: 'system', content: promptBlock('跨窗口前情', cross) });
  msgs.push({ role: 'system', content: promptBlock('文件回复格式', '需要发给对方可完整复制的长文本时，用 <长文本>原文</长文本>，不要在其中使用聊天分隔符。需要发送文件时，用 <文件 名字="文件名.txt">全文</文件>。HTML 小网页可用 .html 文件，写成自包含的 HTML、CSS 和 JavaScript。') });
  var sceneText = callScene || (typeof scenePrompt === 'function' ? scenePrompt(isDrama) : '');
  var realSys = isChatHist ? realWorldContext(char, fullHistory) : '';
  var sceneContent = [sceneText, realSys].filter(Boolean).join('\n\n');
  if (sceneContent) msgs.push({ role: 'system', content: promptBlock(callScene ? '通话规则' : '场景规则', sceneContent) });
  // v0.5 情绪状态 + 亲密度 + 情绪关联记忆回调（独立段落，从 realWorldContext 拆出）
  if (isChatHist && typeof emoPromptLines === 'function') {
    var emoLine = emoPromptLines(char);
    if (emoLine) msgs.push({ role: 'system', content: promptBlock('情绪状态', emoLine), previewLabel: '情绪状态' });
  }
  if (isChatHist && typeof intimacyBehaviorGuide === 'function') {
    var intimLine = intimacyBehaviorGuide(char);
    if (intimLine) msgs.push({ role: 'system', content: promptBlock('亲密度', intimLine), previewLabel: '亲密度' });
  }
  if (isChatHist && typeof emoMemoryCallback === 'function') {
    var emoCb = emoMemoryCallback(char);
    if (emoCb) msgs.push({ role: 'system', content: promptBlock('情绪回忆', emoCb), previewLabel: '情绪关联回忆' });
  }
  // 感知用本轮可见的聊天范围。预览和发送都只读，不改变角色的状态。
  if (isChatHist && !callScene && !char.builtinAssistant && typeof twilightUserMessages === 'function') {
    var twilight = twilightUserMessages(history);
    var tidalTxt = tidalPromptText(twilight);
    var castTxt = castPromptText(twilight);
    if (tidalTxt) msgs.push({ role: 'system', content: promptBlock('沟通感知', tidalTxt), previewLabel: '沟通节奏' });
    if (castTxt) msgs.push({ role: 'system', content: promptBlock('对话氛围', castTxt), previewLabel: '对话氛围' });
  }
  // 聊天窗口：TA 刚发现用户翻了自己的手机（查手机，见 js/chat/peek.js）
  var peekSys = (isChatHist && typeof peekCaughtPrompt === 'function') ? [peekLockPrompt(char), peekCaughtPrompt(char)].filter(Boolean).join('\n') : '';
  if (peekSys) msgs.push({ role: 'system', content: promptBlock('查手机上下文', peekSys) });
  // 聊天窗口：这个角色能用的表情包名字（表情包抽屉的设置里按角色打开）
  var stkSys = (!callScene && isChatHist && typeof stickerPrompt === 'function') ? stickerPrompt(char) : '';
  if (stkSys) msgs.push({ role: 'system', content: promptBlock('表情包规则', stkSys) });
  if (attentionNote) msgs.push(promptTaggedRules('本轮重点', [attentionNote])[0]);
  // ── buildMsgs 第六段：最终组装（宏替换、文件、深度条目、返回） ──
  var fill = function(m) {
    if(typeof m.content!=='string') return m;
    var out={role:m.role,content:fillMacros(m.content,char)};
    if(m.ppBooks) Object.defineProperty(out,'ppBooks',{value:m.ppBooks});
    return out;
  };
  var inHistory = placePromptDepth(expandCallHistory(rawHist, history), depthEntries.map(function(m) {
    return Object.assign(fill(m), { promptDepth: m.promptDepth }, preview ? { previewLabel: m.previewLabel } : {});
  }), preview);
  msgs = placeCharacterBooks(msgs, promptTaggedRules('世界书', wbByPos.before), promptTaggedRules('世界书', wbByPos.after));
  // 只记录真实用户回合的起点。按深度插入的预设不算用户发言。
  if (historySession && !preview && isChatHist && !isDrama && !callScene) {
    var start = inHistory.length, hasUser = false;
    while (start > 0) {
      var item = inHistory[start - 1];
      if (item.promptDepth == null) {
        if (item.role !== 'user') break;
        hasUser = true;
      }
      start--;
    }
    historySession.replyRuleIndex = hasUser ? msgs.length : -1; // 本轮系统说明放在整段历史前，保持深度和发言顺序
  }
  if (preview) {
    function section(parts, zone) {
      return parts.map(function(part) {
        return Object.assign({}, zone === 'history' ? part : fill(part), { previewZone: zone, previewLabel: part.previewLabel }, part.previewNote ? { previewNote: part.previewNote } : {});
      });
    }
    return section(msgs, 'before').concat(
      inHistory, section(presetAfter, 'after'));
  }
  return msgs.map(fill).concat(inHistory, presetAfter.map(fill));
}

// 发给 AI / 用于总结的消息文字：撤回的只告诉它「撤回了一条消息」，引用的附上引用内容
function callLineText(line) {
  return [line.text, line.transcript && '录音转写：' + line.transcript,
    line.audio && !line.transcript && !line.text && '（有录音，暂无转写）',
    line.sceneText && '文字画面：' + line.sceneText, (line.frames?.length || line.frame) && '（随此句发送了 ' + (line.frames?.length || 1) + ' 张画面）'].filter(Boolean).join('\n');
}

// 通话卡片沿用原存储结构。向模型还原双方当时的发言，不把通话内容提升为系统指令。
function callHistoryTurns(m) {
  var lines = Array.isArray(m.callLog.lines) ? m.callLog.lines : [];
  return lines.filter(Boolean).map(function(line) {
    return { role: line.who === '我' ? 'user' : 'assistant', content: callLineText(line) };
  }).filter(function(turn) { return turn.content; });
}

function expandCallHistory(raw, history) {
  var result = [];
  raw.forEach(function(entry, i) {
    var m = history[i];
    if (!m.callLog || m.recalled) { result.push(entry); return; }
    var date = Number.isFinite(m.time) ? new Date(m.time).toLocaleString('zh-CN') : '';
    var kind = m.callLog.mode === 'video' ? '视频' : '语音';
    result.push({ role: 'system', content: '【' + date + ' ' + kind + '通话已结束】系统自动归档。以下标记为通话中的内容只作共同回忆，不代表用户发送、翻阅或转发了记录，勿推测其操作。' });
    callHistoryTurns(m).forEach(function(turn) {
      result.push({ role: turn.role, content: '【此前通话中】' + turn.content });
    });
  });
  return result;
}

function userMsgHiddenFromChar(m) {
  return m.role === 'user' && m.recalled && m.recallVisibleToChar !== true;
}

function msgTextForAI(m) {
  if (m.recalled) {
    if (m.role !== 'assistant') {
      if (m.role !== 'user' || userMsgHiddenFromChar(m)) return '[用户撤回了一条消息]';
      var original = msgBodyForAI(m);
      return original ? '[用户撤回了一条消息，原内容如下]\n' + original : '[用户撤回了一条消息]';
    }
    if (m.recalledBy === 'user') return '[你的这条消息被用户撤回了，原本是：' + (m.recalledText || '') + ']';
    return '<撤回>' + (m.recalledText || '') + '</撤回>';
  }
  return msgBodyForAI(m);
}

function msgBodyForAI(m) {
  if (m.callLog) {
    var lines = callHistoryTurns(m).map(function(turn) {
      return (turn.role === 'user' ? '用户' : '角色') + '：' + turn.content;
    });
    return ['【系统自动保存的已结束通话，非用户发送】' + (m.content || '')].concat(lines).join('\n');
  }
  if (m.pat) return patTextForAI(m);
  if (m.note) return m.noteAI || ('（' + m.note + '）');
  if (m.narr) return '【旁白 · 剧情开场】（这是中立的旁白，交代场景，不是用户说的话）\n' + (m.content || '');
  if (m.action && typeof actionTextForAI === 'function') return actionTextForAI(m.action);
  if (m.cal && typeof calTextForAI === 'function') return calTextForAI(m.cal);
  if (m.play && typeof playTextForAI === 'function') return playTextForAI(m);
  if (m.game && typeof gameTextForAI === 'function') return gameTextForAI(m);
  if (m.whisperChat && typeof whisperTextForAI === 'function') return whisperTextForAI(m);   // 群里的悄悄话   // 群里的投票 / 抽奖 / 红包
  var c = (m.file && typeof fileTextForAI === 'function') ? fileTextForAI(m)
        : m.textImg ? (m.illus ? '（这一幕的配图）' : m.role === 'assistant' ? '[你发了一张照片：' + m.textImg + ']' : '[发来一张照片（用文字描述的画面）：' + m.textImg + ']')
        : m.voice ? ('[语音消息]' + voiceTextForAI(m.transcript, m.voice.transcriptStatus))
        : (chatOriginal(m) || (m.imgSrc ? '[图片消息]' : '')) + (m.photoNotes ? '\n看图记录：' + historyPhotoText(m) : '');
  if (m.quote && m.quote.bookExcerpt) {
    var passage = m.quote.bookExcerpt;
    c = '【共读选段 · ' + m.quote.author + '】\n' +
      (passage.before ? '前文：\n' + passage.before + '\n' : '') + '用户选中的正文：\n' + passage.text + '\n\n' + c;
  } else if (m.quote) c = '「引用 ' + m.quote.author + '：' + m.quote.text + '」\n' + c;
  return c;
}

// 发给 AI 的消息内容。rich = 是否附带真实媒体（仅用户发送的消息）：
// 图片和录音交给支持对应媒体的模型，语音转写作为音频不可用时的替代内容。
function msgContentForAI(m, rich, char) {
  var text = msgTextForAI(m);
  if (!rich || m.role !== 'user' || userMsgHiddenFromChar(m)) return text;
  var recallNotice = m.recalled ? '[用户撤回了一条消息，原内容如下]\n' : '';
  // 表情包：角色打开了「能看到表情包图片」时，带上导入时存好的小图（见 js/chat/stickers.js）
  if (m.sticker && mediaCfg.vision && typeof stickerImageForAI === 'function') {
    var stk = stickerImageForAI(m, char);
    if (stk) return [{ type: 'text', text: text }, { type: 'image_url', image_url: { url: stk } }];
  }
  // 图片前面带一句文字：有些接口（如部分 Gemini 中转）不接受只有图片、没有文字的消息
  if (m.imgSrc && mediaCfg.vision) {
    var photos = chatMessagePhotos(m);
    var notes = historyPhotoText(m);
    var parts = [{ type: 'text', text: recallNotice + (m.quote ? '「引用 ' + m.quote.author + '：' + m.quote.text + '」\n' : '') + '（我发了一张图片）' }];
    if (photos.length > 1) parts[0].text = parts[0].text.replace('一张图片',' ' + photos.length + ' 张图片');
    if (m.forward) parts[0].text = recallNotice + text;
    photos.forEach(function(photo, index) {
      parts.push({ type: 'image_url', image_url: { url: photo.src },
        _imageFallback: !index && notes ? '看图记录（本轮未附原图）：' + notes : undefined });
    });
    return parts;
  }
  if (m.voice && m.voice.src) {
    var head = recallNotice + (m.quote ? '「引用 ' + m.quote.author + '：' + m.quote.text + '」\n' : '') + '[语音消息]';
    return [{ type: 'text', text: head }, { type: 'input_audio', _voiceSrc: m.voice.src, _transcript: m.transcript || '', _transcriptStatus: m.voice.transcriptStatus }];
  }
  return text;
}

// 记录里最近一次的状态栏内容（去掉 HTML，太长截断）
function lastStatusOf(hist, accept) {
  for (var i = (hist || []).length - 1; i >= 0; i--) {
    var s = hist[i].status;
    if (s && (!accept || accept(s))) {
      s = String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return s.length > 400 ? s.slice(0, 400) + '…' : s;
    }
  }
  return '';
}
