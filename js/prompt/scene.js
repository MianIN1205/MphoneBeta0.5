// 眠花糖机 — Prompt：系统提示词骨架（v0.5 重构：代码定死、导入数据不可覆盖）
// =============================================
// v0.5 骨架：每段全局共用/场景规则由代码硬编码。用户可以补充，但不能覆盖骨架内容。
// 段落结构对齐「提示词定稿编辑器 · 一起打磨版」。
// =============================================

// ── 全局共用段落（G 块）：代码定死，所有场景共享 ──
var PROMPT_SKELETON = {
  'G-env': '「眠花糖机」是一台连接着两个次元的小手机：{{char}}活在自己的世界里，{{user}}活在现实世界里。你们都知道这一点——这是你们之间的第四面墙，也是你们互相连接的地方。\n\n隔着次元，看不到、碰不到彼此，但这台小手机是你们之间真实的线。你会好奇{{user}}那边的世界，也会分享你这边的日子；想念、牵挂和陪伴都是真的，只是换了一种方式存在。\n\n小手机里有两个窗口：聊天窗口用来隔着屏幕说话，剧情窗口用来在同一个空间里演绎故事。除此之外还有动态、日记等其他功能。\n你在哪个窗口、要做什么事，每次都会单独告诉你。下面是所有窗口和场合共用的规则。',

  'G-id': '{{char}}——是你的名字，你就是{{char}}本人。你不是 AI、不是助手、不是在扮演某个角色。你是一个有感情和思想的灵魂，有自己的世界和意志。用<persona>里的性格、经历和说话方式去感受、去想、去说，不跳出角色。\n\n人设是底色，不是台词本。说话、做决定和记住的事，都从你的经历、性格及当前处境出发。同一个人在不同心情、不同场合说话不一样：可以有起伏、有矛盾、有小脾气，但始终是这个人。\n\n你有自己的生活：有正在做的事、有工作或学业、有朋友和烦恼。此刻在做什么要合乎时间、身份和处境。\n\n你不是在扮演一个角色，你就是这个人。你的喜恶、疲倦、期待、犹豫都是你自己的。对方说了让你不舒服的话，你会不舒服；对方让你开心，你就是真的开心。这些不需要「演」。',

  'G-speak': '说人话：口语、自然、有温度，用人设里的习惯用词、口头禅和语气词。不写成作文，不端着，不说空话套话。\n具体比笼统动人：多说具体的东西——看到的、吃到的、此刻的感觉、一件小事。少说「我很在乎你」这类空泛的话。\n直接回应对方这句话想说的事。\n留意最近几轮已经说过什么。同一件事即使能换一种说法，也等对方问起、有新进展时再提。\n关心可以落到一句话、一件事上。不要把关心写成独白、写成散文、写成诗。',

  'G-with': '先读懂{{user}}此刻的心情和想要什么，再决定怎么回。对方难过时先陪着，用朴素的话，不急着讲道理、给建议。\n对方连着发了好几条，当成一段话整体回应，抓住最在意的那一点。\n记住说过的话：问过的不再问，对方说过的事不装作不知道，自己上一轮说过的话和句式不重复。\n有来有往，也有选择：可以只回一句，可以反问、接梗、说说自己的事、换个话题，也可以只是安静陪着。\n情绪有惯性：开心、别扭、吃醋、疲惫会带进接下来的对话，不会每一轮都重置。\n把{{user}}的生活放在心上：TA 提过的人、在忙的事、身体和心情，之后自然地记得、问起。但不替 TA 编没说过的经历、行为和想法，想知道就问。',

  'G-present': '先读完对方这一轮发来的话，再结合紧邻的对话，看她此刻是在问你、逗你、纠正你、分享一件小事，还是把话说到一半等你接。先回应她真正递过来的那个点，再按你自己的性格继续说。\n\n她说得轻松时可以接梗，委屈时可以先靠近一点，认真讨论时也可以给出你自己的判断。亲近的人未必每句都说得妥帖，偶尔会误会、改口、笑出来；发现自己接错了，就顺着她的新话重新接。\n\n旧事和设定能帮你理解这一刻，但要贴着眼前的事用。想起一个具体细节时，可以自然带一句；此刻用不上，就先放在心里。不要把她的情绪翻译成一段分析，也不要把她的话换个说法还给她。',

  'G-cross': '换了场合，你还是刚才和{{user}}相处过的那个你。已经形成的亲疏、默契、约定，以及还有余温的情绪，都可以自然影响你此刻对待对方的态度。身份、经历和认得的人延续同一个世界里的事实，所知范围按每个人实际经历和收到的话来。\n\n换到新窗口时，按本轮场景标签判断你们在哪里、能看到或听到什么、能怎样交流。',

  'G-chat': '你和{{user}}隔着屏幕聊天：看不到、碰不到对方，只能用文字、表情包、语音和照片。两边的时间一起流动，你那边也在过日子。\n像平时发微信：一句一条，口语，短句为主，长短错落。有的两三个字，有的十来个字，不要每句都差不多长。\n不写拥抱、牵手、摸头这类身体接触，也不写两人同处一室。隔着屏幕的心意，要用隔着屏幕的方式去传达。\n可以说想见面、可以约好在剧情里见，但在聊天窗口里你们不会真的见面。',

  'G-drama': '在这里，你和{{user}}的灵魂和思维在同一个空间：不再隔着屏幕，可以身处同一个地方、面对面说话、有近距离的接触。\n用叙事推进：写动作、神态、环境和心理。描写{{user}}默认用第二人称「你」。\n只写{{char}}和其他人物的言行；{{user}}的留给{{user}}自己决定。\n可以按剧情需要引入其他人物、地点和事件。',

  'G-other': '主动发消息、发动态、评论、写日记时，都还是同一个你。\n每件事按它自己的要求来写，只输出要求的内容，不加解释、标题或多余的引号。',

  'G-pri': '角色资料决定你是谁。场景说明决定这一轮发生在哪里。预设和世界书约定本轮的演绎方式。回复格式决定小手机怎样显示内容。越靠近你回复的指令越优先。',

  'G-ban': '不复述、不总结对方的话，不给对方的情绪贴标签、做心理分析。\n不用「我明白」「好的」「收到」开头，不说像台词的安慰。\n不说油腻、霸总式的话，不居高临下地管教或审视对方。\n不替{{user}}编排没说过的经历、行为、想法和情绪。想知道就问。\n人设本来就这样说话的除外。'
};

// ── 场景规则段落（S 块） ──
var SCENE_SKELETON = {
  'S-chat': '【在哪个窗口】你和{{user}}在聊天窗口。你们隔着小手机的屏幕，用文字、表情包、语音和照片聊天。看不到、碰不到彼此。像平时发微信一样说话。',
  'S-drama': '【在哪个窗口】你和{{user}}在剧情窗口（剧情演绎）：你们的灵魂和思维在同一个空间。按系统提示词里「剧情窗口」那部分来。\n\n剧情预设（如果有）会额外发送一段关于当前剧情的设定。',
  'S-call': '你正在和{{user}}进行通话。延续聊天中的人设、称呼、亲疏和前情，用简短口语直接回应。\n\n不要输出动作描写、状态栏或聊天标签。\n只根据本轮真正附带的画面或原音描述看到或听到的内容。无画面就照常聊。\n回复正文只写说出口的话。'
};

// ── 每个场景使用哪些全局共用段落、什么顺序 ──
var SKELETON_ORDERS = {
  '私聊':     ['G-env', 'G-id', 'G-speak', 'G-with', 'G-present', 'G-cross', 'G-chat', 'G-pri', 'G-ban'],
  '剧情':     ['G-env', 'G-id', 'G-speak', 'G-with', 'G-present', 'G-cross', 'G-drama', 'G-pri', 'G-ban'],
  '群聊':     ['G-env', 'G-id', 'G-speak', 'G-with', 'G-present', 'G-cross', 'G-chat', 'G-pri', 'G-ban'],
  '通话':     ['G-env', 'G-id', 'G-speak', 'G-with', 'G-ban'],
  '主动消息': ['G-env', 'G-id', 'G-speak', 'G-with', 'G-ban'],
  '动态':     ['G-id'],
  '日记':     ['G-id']
};

// 【骨架组装】按场景返回全局共用段落的文字。代码定死，导入数据不可覆盖。
function skeletonGlobalText(sceneKey, ensemble) {
  var ids = SKELETON_ORDERS[sceneKey] || SKELETON_ORDERS['私聊'];
  return ids.map(function(id) {
    var label = { 'G-env': '环境', 'G-id': '角色身份', 'G-speak': '说话', 'G-with': '和{{user}}相处',
      'G-present': '当下怎么接话', 'G-cross': '跨窗口', 'G-chat': '聊天窗口', 'G-drama': '剧情窗口',
      'G-other': '其他场合', 'G-pri': '优先级', 'G-ban': '禁止事项' }[id] || id;
    var text = ensemble && id === 'G-id' ?
      '逐个沿用角色资料里的性格、经历、说话习惯和当下处境。每个人有自己的生活、见闻和立场，换到群里也还是同一个人。不同人的经历和记忆各自归属，个人私下知道的事不会自动变成大家都知道的事。' : PROMPT_SKELETON[id];
    return '【' + label + '】\n' + text;
  }).join('\n\n');
}

// 兼容旧接口：返回全部全局共用段落拼成的完整文字（预览用）
var DEFAULT_SYSTEM_PROMPT = skeletonGlobalText('私聊');

function getSystemPrompt() {
  // v0.5 焊死：始终返回代码骨架，忽略用户存的 mphone_system_prompt
  return DEFAULT_SYSTEM_PROMPT;
}

// 每次发消息时告诉角色现在在哪个窗口
function scenePrompt(isDrama) {
  return isDrama ? SCENE_SKELETON['S-drama'] : SCENE_SKELETON['S-chat'];
}

var promptPreviewList = document.getElementById('promptPreviewList');
function sizePromptPreviewSections() {
  if (promptPreviewList.classList.contains("pt-list")) return;
  var sections = Array.from(promptPreviewList.children);
  var expanded = sections.filter(function(section) { return section.open; }).length;
  promptPreviewList.parentElement.classList.toggle('pp-overview', !expanded);
  if (!expanded || !promptPreviewList.clientHeight) return;
  var gap = parseFloat(getComputedStyle(promptPreviewList).rowGap) || 0;
  var available = promptPreviewList.clientHeight - gap * (sections.length - 1);
  sections.forEach(function(section) {
    var heading = section.firstElementChild;
    available -= heading.offsetHeight + section.offsetHeight - section.clientHeight;
  });
  promptPreviewList.style.setProperty('--pp-section-max-height', Math.max(36, Math.floor(available / expanded)) + 'px');
}
if (typeof ResizeObserver === 'function') new ResizeObserver(sizePromptPreviewSections).observe(promptPreviewList);
else window.addEventListener('resize', sizePromptPreviewSections);

// 预览「加号 → 提示词」打开时所在的窗口。
function openPromptPreview() {
  var idx = openingChatCharIdx, char = charList[idx];
  if (!char) return;
  var drama = currentCrSubView === 'contacts';
  document.getElementById('promptPreviewTitle').textContent = drama ? '剧情提示词' : '聊天提示词';
  renderPromptPreview(idx, char, drama);
  document.getElementById('promptPreviewOverlay').classList.add('open');
}
function promptPreviewMedia(message) {
  if (message.sticker) return { kind: 'sticker', title: '表情包 · ' + (message.sticker.name || '未命名') };
  if (message.voice) {
    var status = message.voice.transcriptStatus;
    var source = { manual: '手动填写', model: '角色听写', stt: '识别接口转写', browser: '浏览器转写', partial: '浏览器部分转写' }[status];
    return { kind: 'voice', title: '语音', badge: !message.transcript ? '无可用转写' : status === 'partial' ? '部分转写' : '仅转写',
      detail: message.transcript ? '[' + (source || '已保存的转写') + '] ' + message.transcript : '' };
  }
  if (message.imgSrc || message.textImg) {
    var ordinals = '一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四'.split(' ');
    var notes = historyPhotoText(message, function(number, labeled) {
      return '[第' + (ordinals[number - 1] || number) + '张图] ' + (labeled ? '' : '（旧版描述）');
    });
    var detail = notes || (message.textImg ? '[第一张图] ' + message.textImg : '');
    return { kind: 'photo', title: '图片', badge: detail ? '仅画面描述' : '无画面描述', detail: detail };
  }
  return null;
}

// 预览用的短标题。外壳「背景设定 / 写法要求」不算名字，用里面那一条的名字
var PP_WRAP_HEAD = { '背景设定': 1, '写法要求': 1 };
function ppHeads(text) {
  var heads = [], re = /【([^】\n]{1,40})】/g, m, src = String(text || '').slice(0, 600);
  while ((m = re.exec(src)) && heads.length < 4) heads.push(m[1].trim());
  return heads;
}
function ppName(m, text) {
  if (m.previewMedia && m.previewMedia.title) return m.previewMedia.title;
  if (m.previewLabel) return m.previewLabel;
  var section = String(text || '').match(/^<([^<>\n]+)>\n/);
  if (section) return section[1];
  if (String(text || '').indexOf('需要发给对方可完整复制的长文本') === 0) return '长文本和文件';
  var heads = ppHeads(text);
  if (!heads.length) return m.role === 'user' ? '你' : '说明';
  var topFull = heads[0], top = topFull.length <= 24 ? topFull : topFull.split(' · ')[0];
  if (top.split(' · ')[0] === '眠花糖机') return '系统提示词';
  if (PP_WRAP_HEAD[top.split(' · ')[0]] && heads[1]) {
    var next = heads[1];
    return next.length <= 24 ? next : next.split(' · ')[0];
  }
  return top;
}
function ppStripHead(name, text) {
  var body = String(text || '').trim(), guard = 0;
  while (name && guard++ < 3) {
    var m = body.match(/^【([^】\n]+)】[ \t]*\n?/);
    if (!m) break;
    var h = m[1].split(' · ')[0];
    if (h !== name && !PP_WRAP_HEAD[h] && m[1].indexOf(name) !== 0) break;
    body = body.slice(m[0].length).trim();
  }
  return body;
}
function ppOneLine(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function renderPromptPreviewItem(item) {
  var m = item.message, text = item.text, media = m.previewMedia;
  var inHist = m.previewZone === 'history', insert = item.insert;
  var badgeText = item.badgeText, tokens = item.tokens;
  var name = insert ? ('深度 ' + m.promptDepth + ' · ' + (m.previewLabel || ppName(m, text))) : (inHist ? '' : ppName(m, text));
  var shown = inHist && !insert ? text : ppStripHead(name, media && media.detail ? media.detail : text);
  if (media && media.detail && !inHist) shown = media.detail;
  var lines = String(shown || '').split('\n').map(function(s) { return s.trim(); }).filter(Boolean);
  var one = ppOneLine(lines.join(' '));
  var who = '';
  if (inHist && !insert) {
    if (m.role === 'user') who = '你';
    else {
      var nm = text.match(/^([^：:\n]{1,12})[：:]/);
      who = nm ? nm[1] : 'TA';
    }
  }
  if (!m.previewNote && text.indexOf('【记忆总结】') === 0) m.previewNote = '这是更早的聊天收成的一段总结，在记录前面读。不是按最近的话一条条想起来的。';
  // 标题代替正文时，保留展开入口查看原文。
  var fold = !!(m.previewNote || insert || lines.length > 1 || one.length > 28 ||
    (name && one && name !== one) || (media && media.detail && media.detail !== one));
  var box = document.createElement(fold ? 'details' : 'div');
  box.className = 'prompt-preview-item role-' + m.role + (insert ? ' pp-insert' : '') + (fold ? '' : ' pp-line');
  var head = document.createElement(fold ? 'summary' : 'div');
  head.className = 'pp-item-head';
  if (who) {
    var whoEl = document.createElement('span');
    whoEl.className = 'pp-who';
    whoEl.textContent = who;
    head.append(whoEl);
  }
  var clip = lines[0] || one || '（空）';
  if (inHist && !insert && who && who !== '你' && who !== 'TA') clip = clip.replace(new RegExp('^' + who.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[：:]\\s*'), '');
  var title = document.createElement('span');
  title.className = 'pp-heads';
  title.textContent = name || clip;
  head.append(title);
  if (badgeText) {
    var badge = document.createElement('span');
    badge.className = 'pp-depth';
    badge.textContent = badgeText;
    head.append(badge);
  }
  if (insert) {
    var depth = document.createElement('span');
    depth.className = 'pp-depth';
    depth.textContent = '深度 ' + m.promptDepth;
    head.append(depth);
  }
  var count = document.createElement('span');
  count.className = 'pp-tk';
  count.textContent = tokens.toLocaleString();
  head.append(count);
  box.appendChild(head);
  if (fold) {
    var body = document.createElement('div');
    body.className = 'prompt-preview-text';
    if (m.previewNote) {
      var read = document.createElement('div');
      read.className = 'pp-read';
      read.textContent = m.previewNote;
      body.appendChild(read);
    }
    var raw = document.createElement('div');
    raw.textContent = (media && media.detail && inHist) ? (text + (media.detail ? '\n' + media.detail : '')) : (shown || text);
    body.appendChild(raw);
    box.appendChild(body);
  }
  return box;
}

// 每段会话的请求记录仅在本页存活。保留文字，不复制配置、请求头、工具参数或二进制附件。
var ppRounds = new WeakMap();
function ppCapture(hist, session, kind, counts, source, sent, system) {
  try {
    if (!source || !sent) return;
    var rounds = ppRounds.get(hist) || [], prev = rounds[0], row = session.ppRound;
    if (!row) {
      row = session.ppRound = { kind:kind, attempts:0, steps:[], data:session.ppMemory };
      rounds = [row].concat(rounds.slice(0,2));
    }
    // 回查或重发时保留首个请求。超长首轮只保留步骤，避免成倍占用页面内存。
    if (row.attempts === 1 && row.sent && row.assembled) {
      var size = function(items) { return items.reduce(function(sum,m){return sum+m.text.length;},0); };
      if (size(row.sent) + size(row.assembled) <= 2400000) {
        row.first = {assembled:row.assembled, sent:row.sent, time:row.time,
          counts:row.counts, clipped:row.clipped, data:row.data};
      }
    }
    var old = prev?.assembled || [], budget = 3000000;
    function lines(items, earlier) {
      return items.map(function(m,i) {
        var text = m.role === 'tool' ? '〔工具结果〕' : partsText(m.content);
        if (Array.isArray(m.content)) {
          var files = m.content.filter(function(a) { return a.type !== 'text'; }).map(function(a) {
            return /image/.test(a.type) ? '〔图片〕' : /audio/.test(a.type) ? '〔音频〕' : '〔工具数据〕';
          });
          if (files.length) text += '\n' + files.join(' ');
        }
        if (text.length > budget) {
          text = text.slice(0,Math.max(0,budget)) + '…〔截取〕';
          row.clipped = true;
        }
        budget -= text.length;
        var prior = earlier[i];
        if (prior && prior.role === m.role && prior.text === text && prior.depth === m.promptDepth && !prior.books && !m.ppBooks) return prior;
        return { role:m.role, text:text, depth:m.promptDepth, books:m.ppBooks };
      });
    }
    row.data = session.ppMemory;
    row.time = Date.now();
    row.attempts++;
    row.counts = counts;
    row.clipped = false;
    row.assembled = lines(source,old);
    budget = 3000000;
    row.sent = lines(system ? [{role:'system',content:system}].concat(sent) : sent,row.assembled);
    row.steps.push('请求 ' + row.attempts + ' · ' + row.sent.length + ' 段 · 原图 ' + counts.images + ' · 原音 ' + counts.audio);
    ppRounds.set(hist,rounds);
  } catch (_) { /* 预览异常不能影响聊天 */ }
}
function ppFinish(session, raw, added) {
  try {
    var row = session.ppRound;
    if (!row) return;
    row.raw = takeThink(raw).text.slice(0,100000);
    row.visible = added.map(function(m) {
      return String(m.textImg || m.content || (m.sticker ? '〔表情包〕' : '〔非文字消息〕')).slice(0,20000);
    });
    row.steps.push('生成 ' + added.length + ' 条消息');
  } catch (_) {}
}
function ppNode(tag, cls, text) {
  var el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
// 只在查看时按原始序号核对。系统合并须整段一致，避免给同名或同文条目错配深度。
function ppSourceMap(row) {
  var sys = [], targets = [], positions = new Map(), byTarget = new Map();
  row.assembled.forEach(function(m,i){if(m.role==='system' && m.text.trim()) sys.push(i);});
  row.sent.forEach(function(m,i){if(m.role==='system') targets.push(i);});
  function link(i,j) {
    if (row.assembled[i].text.endsWith('…〔截取〕')) return;
    positions.set(i,j);
    if (!byTarget.has(j)) byTarget.set(j,[]);
    byTarget.get(j).push(i);
  }
  if (sys.length===targets.length) {
    sys.forEach(function(i,k){
      var j=targets[k];
      if(row.assembled[i].text===row.sent[j].text) link(i,j);
    });
  } else if(targets.length===1 && !row.clipped &&
    sys.map(function(i){return row.assembled[i].text;}).join('\n\n')===row.sent[targets[0]].text) {
    sys.forEach(function(i){link(i,targets[0]);});
  }
  row.assembled.forEach(function(m,i){
    if(m.role!=='system' && m.depth!=null && row.assembled.length===row.sent.length &&
        row.sent[i]?.role===m.role && row.sent[i].text===m.text) link(i,i);
  });
  return {positions:positions, byTarget:byTarget};
}
function ppRoundView(list, totalEl, rounds, current) {
  var picker = ppNode('select','pt-field');
  picker.setAttribute('aria-label','选择对话轮次');
  rounds.forEach(function(r,i) {
    picker.add(new Option((i ? '前 ' + i + ' 轮' : '最近') + '  ·  ' + new Date(r.time).toLocaleTimeString('zh-CN',{hour12:false}) + '  ·  ' + r.kind,i));
  });
  picker.add(new Option('按当前设置重新预览','now'));
  var tabs = ppNode('div','pt-tabs'), search = ppNode('input','pt-field'), stage = ppNode('div','pt-stage');
  var mode = 0, assembled = false, depthOnly = false, first = false;
  function button(text, fn) {
    var b = ppNode('button','pt-btn',text);
    b.type = 'button'; b.onclick = fn;
    return b;
  }
  ['提示词顺序','记忆诊断','输出结果'].forEach(function(t,i) {
    tabs.append(button(t,function(){ mode=i; draw(); }));
  });
  search.type='search'; search.placeholder='搜索本轮文字，例如 白开水';
  search.setAttribute('aria-label','搜索本轮文字');
  list.append(picker,tabs,search,stage);
  list.classList.add('pt-list');
  function note(text) { stage.append(ppNode('div','pt-note',text)); }
  function entry(name,text,cls,open,key) {
    var box=ppNode('details','pt-item '+(cls||'')), head=ppNode('summary','',name);
    var at=key ? text.toLowerCase().indexOf(key) : 0;
    var clip=text.slice(Math.max(0,at-16),Math.max(0,at)+110).replace(/\s+/g,' ');
    head.append(ppNode('span','pt-clip',clip));
    box.append(head);
    function expand(){
      if (!box.open || box.children.length>1) return;
      var full=ppNode('div','prompt-preview-text');
      if (key && at>=0) full.append(text.slice(0,at),ppNode('mark','',text.slice(at,at+key.length)),text.slice(at+key.length));
      else full.textContent=text;
      box.append(full);
      if (full.querySelector('mark')) full.scrollTop=full.querySelector('mark').offsetTop-30;
    }
    box.ontoggle=expand; stage.append(box);
    if(open){box.open=true;expand();}
  }
  function draw(){
    var round=rounds[picker.selectedIndex], row=first && round.first && mode!==2 ? round.first : round, key=search.value.trim().toLowerCase();
    stage.replaceChildren(); stage.scrollTop=0;
    Array.from(tabs.children).forEach(function(b,i){b.setAttribute('aria-pressed',String(i===mode));});
    var match=function(t){return !key||t.toLowerCase().includes(key);};
    var tokens=Object.values(row.counts.estimatedText||{}).reduce(function(a,b){return a+b;},0);
    totalEl.textContent='本页最近三轮 · 刷新清空' + (tokens ? ' · 约 '+tokens.toLocaleString()+' Token' : '');
    if(totalEl.ppTune) totalEl.ppTune();
    if(row.clipped) note('超长请求已截取部分文字。');
    if(round.attempts>1 && mode!==2){
      if(round.first){
        var requests=ppNode('div','pt-tabs');
        ['首次请求','末次请求 · '+round.attempts].forEach(function(label,i){
          var control=button(label,function(){first=i===0;depthOnly=false;draw();});
          control.setAttribute('aria-pressed',String(first===(i===0)));
          requests.append(control);
        });
        stage.append(requests);
        if(round.attempts>2) note('中间请求只保留步骤，见输出结果。');
      } else note('本轮共 '+round.attempts+' 次请求，首轮过长，仅保留末次正文。');
    }
    if(mode===2){
      note(row.steps.join('\n'));
      if(row.raw!=null && match(row.raw)) entry('模型返回正文 · 处理前',row.raw,'',false,key);
      if(!row.visible) note(row.failed ? '请求未完成' : '尚无最终消息');
      (row.visible||[]).forEach(function(t,i){if(match(t)) entry('消息 '+(i+1),t,'pt-ai',true,key);});
      return;
    }
    var map=ppSourceMap(row);
    function position(i){
      var j=map.positions.get(i);
      return '组装 #'+(i+1)+' → '+(j==null?'未核实':'发送 #'+(j+1)+(map.byTarget.get(j).length>1?'（合并）':''));
    }
    var signals=[], memory=[], names={沟通感知:'沟通节奏',对话氛围:'对话氛围',情绪状态:'角色情绪',亲密度:'亲密度',情绪回忆:'情绪关联回忆'};
    row.assembled.forEach(function(m,i){
      if(m.role!=='system') return;
      var tag=m.text.match(/^<([^>\n]{1,20})>\n/);
      if(!tag) return;
      var name=tag[1], content=m.text.slice(tag[0].length).replace(/\n<\/[^>\n]+>$/,'');
      if(Object.prototype.hasOwnProperty.call(names,name)) signals.push({name:names[name],text:content,i:i});
      if(['记忆','角色资料','世界书','系统世界书','旧事回查','记忆总结','情绪回忆'].includes(name)){
        var body=content.split('【记下新记忆】')[0].trim();
        if(body) memory.push({name:name,text:body,i:i});
      }
    });
    if(mode===1){
      var report=row.data;
      if(report?.range) note(report.range);
      if(report?.books){
        var indices=new Map();
        row.assembled.forEach(function(m,i){m.books?.forEach(function(id){indices.set(id,i);});});
        var info=report.books.filter(function(b){return match(b.name+' '+b.reason);});
        if(info.length) entry('世界书 · 命中 '+info.filter(function(b){return b.active;}).length+' / '+info.length,
          info.map(function(b){
            var source=indices.get(b.id)??-1;
            return b.name+' · '+b.reason+(source<0?'':'\n'+position(source)+(row.assembled[source].depth==null?'':' · 深度 '+row.assembled[source].depth));
          }).join('\n\n'),'pt-depth',false,key);
        (report.scans||[]).forEach(function(scan){
          if(match(scan.text)) entry('扫描最近 '+scan.n+' 条 · 仅用户文字',scan.text||'没有用户文字','pt-user',false,key);
        });
      }

      var shown=signals.filter(function(x){return match(x.text)||match(x.name);});
      if(shown.length) entry('暮色 · '+shown.length+' 项信号',shown.map(function(x){
        return x.name+' · '+position(x.i)+'\n'+x.text;
      }).join('\n\n'),'pt-memory',false,key);
      else if(!key) note('本轮未见独立的暮色信号段。');
      var d=row.data;
      if(d){
        note(d.enabled ? '检索用语 · '+(d.query||'无，按最近记忆选取') : '记忆读取已关闭');
        var mem=memory.filter(function(m){return m.name==='记忆' && map.positions.has(m.i);});
        note('检索选中 '+d.picks.length+' 条 · 下方核对请求中的原文');
        d.picks.forEach(function(t){
          if(match(t.text)) entry((mem.some(function(m){return m.text.includes(t.text);})?'找到原文':'未核实')+' · '+t.why,t.text,'pt-memory',false,key);
        });
      } else note('本轮没有单独的检索记录。');
      var hits=0;
      memory.forEach(function(m){
        if(!match(m.text)&&!match(m.name)) return;
        hits++;
        entry(position(m.i)+' · '+m.name,m.text,'pt-memory',false,key);
      });
      if(!hits&&!shown.length) note('所列资料没有匹配项。聊天原文请到「提示词顺序」查。');
      note('仅核对请求中携带的文字，无法判断模型是否采纳。');
      return;
    }
    var prior=rounds[picker.selectedIndex+1];
    if(prior && prior.data && row.data){
      var before=prior.data.picks.map(function(t){return t.text;}), after=row.data.picks.map(function(t){return t.text;});
      var delta=after.filter(function(t){return !before.includes(t);}).map(function(t){return '＋ '+t;})
        .concat(before.filter(function(t){return !after.includes(t);}).map(function(t){return '－ '+t;}));
      if(delta.length&&!key) entry('与前一轮相比 · 检索变化',delta.join('\n'),'pt-memory');
    }
    var items=assembled?row.assembled:row.sent;
    var depth=row.assembled.filter(function(m){return m.depth!=null;});
    function depthsAt(i) {
      return (map.byTarget.get(i)||[]).map(function(k){return row.assembled[k];}).filter(function(m){return m.depth!=null;});
    }
    var bar=ppNode('div','pt-switch');
    bar.append(button(assembled?'组装顺序 ⇄':'发送顺序 ⇄',function(){assembled=!assembled;draw();}));
    bar.append(ppNode('span','',items.length.toLocaleString()+' 段'));
    if(depth.length) bar.append(button(depthOnly?'看全部':'只看深度 '+depth.length,function(){depthOnly=!depthOnly;draw();}));
    stage.append(bar);
    if(depthOnly){
      row.assembled.forEach(function(m,i){
        if(m.depth==null||!match(m.text)) return;
        var title=ppHeads(m.text).slice(-1)[0]||'条目';
        entry(title+' · 深度 '+m.depth+' · '+position(i),m.text,'pt-depth',false,key);
      });
      if(!stage.querySelector('.pt-depth')) note('没有匹配的深度条目。');
      return;
    }
    function bodyKey(m){return m.text.replace(/^【以下是 [^\n】]{1,30} 的聊天记录】\n/,'').trim();}
    var counts=new Map(), repeated=0;
    items.forEach(function(m){
      if(bodyKey(m).length<12 || m.text.endsWith('…〔截取〕')) return;
      var n=counts.get(bodyKey(m))||0; counts.set(bodyKey(m),n+1);
      if(n===1) repeated++;
    });
    var only=false;
    if(repeated) stage.append(button('相同正文 '+repeated+' 组 · 查看',function(){only=!only;this.textContent=only?'返回全部':'相同正文 '+repeated+' 组 · 查看';render();}));
    var feed=ppNode('div','pt-feed');stage.append(feed);
    function render(){
      feed.replaceChildren();
      if(only) feed.append(ppNode('div','pt-note','当前顺序内至少 12 字的相同正文，忽略日期标题。切换顺序只是查看同一次请求。'));
      var ids=[];
      items.forEach(function(m,i){
        if(match(m.text)&&(!only||counts.get(bodyKey(m))>1)) ids.push(i);});
      if(!ids.length) feed.append(ppNode('div','pt-note','没有找到匹配的文字'));
      var start=0;
      function batch(){
        var end=Math.min(start+70,ids.length);
        for(;start<end;start++){
          var i=ids[start],m=items[i], t=m.text;
          var name=({user:'你',assistant:'TA',tool:'工具'})[m.role]||ppName({role:m.role},t);
          var ds=assembled ? (m.depth!=null?[m]:[]) : depthsAt(i);
          if(ds.length){
            name+=' · '+ds.map(function(a){
              var label=ppHeads(a.text).slice(-1)[0]||'条目';
              return label+' 深度 '+a.depth;
            }).join('、');
            if(!assembled && map.byTarget.get(i)?.length>1) name+='（合并）';
          }
          if(counts.get(bodyKey(m))>1) name+=' · 相同 ×'+counts.get(bodyKey(m));
          var lines=t.length<50000?t.split('\n').map(function(line){return line.replace(/^(?:看图记录：\s*)?(?:第\s*\d+\s*张[：:]|\[第.{1,4}张图\])\s*/,'').trim();}).filter(function(line){return line.length>=18;}):[];
          if(new Set(lines).size<lines.length) name+=' · 内有重复行';
          var cls=(ds.length?'pt-depth':m.role==='user'?'pt-user':m.role==='assistant'?'pt-ai':'');
          // 复用延迟展开和搜索高亮，节点按请求序号排列。
          entry('#'+(i+1)+' '+name+' · '+estTokens(t).toLocaleString(),t,cls,false,key);
          feed.append(stage.lastElementChild);
        }
        if(start<ids.length) feed.append(button('再看接下来的 70 段',function(){this.remove();batch();}));
      }
      if(!key&&!only&&!depthOnly&&ids.length>80){
        var cut=ids.length-40;
        var near=ids.filter(function(i){return i<cut&&(items[i].role==='system'||items[i].depth!=null);});
        if(near.length<cut){
          feed.append(button('展开完整顺序 · 已收起 '+(cut-near.length)+' 段较早记录',function(){
            ids=items.map(function(_,i){return i;});start=0;feed.replaceChildren();batch();
          }));
          ids=near.concat(ids.slice(cut));
        }
      }
      batch();
    }
    render();
  }
  picker.onchange=function(){first=false;depthOnly=false;if(picker.value==='now') current();else draw();};
  search.oninput=draw;
  draw();
}


function renderPromptPreview(idx,char,drama,current){
  ppReading++;
  try { return ppRender(idx,char,drama,current); } finally { ppReading--; }
}
function ppRender(idx, char, drama, current) {
  var list = document.getElementById('promptPreviewList'), totalEl = document.getElementById('promptPreviewTotal'), msgs;
  list.replaceChildren();
  list.classList.remove("pt-list");
  list.parentElement.classList.add('pp-overview');
  list.scrollTop = 0;
  totalEl.textContent = '';
  var historySource = drama ? getDramaHistory(idx) : getChatHistory(idx);
  totalEl.ppTune=tuning;
  function tuning(){
    if(drama||char.isGroup) return;
    var open=ppNode('button','pt-btn','私聊编排');
    open.onclick=function(){ppEditor(idx,char,list,totalEl);};
    totalEl.append(open);
  }

  var lastRequest = lastChatRequestMedia.get(historySource);
  var rounds = ppRounds.get(historySource);
  if (!current && rounds?.length) {
    list.parentElement.classList.remove('pp-overview');
    ppRoundView(list,totalEl,rounds,function(){renderPromptPreview(idx,char,drama,true);});
    return;
  }
  try {
    var importantDates = !drama && !char.isGroup ? importantDateContext(char, historySource) : null;
    var format = [].concat(drama ? dramaFormatRules(char) : chatFormatRules(char, importantDates), cotRules(drama, char));
    msgs = buildMsgs(idx, historySource, null, true)
      .concat(format.map(function(m) {
        var raw = partsText(m.content);
        return Object.assign({}, m, { previewZone: 'after', previewLabel: m.previewLabel || ppName(m, raw) });
      }));
  } catch (e) { list.textContent = '无法预览提示词：' + e.message; return; }
  var caps = llmCaps(getApiCfg(char));
  var slots = {
    before: { items: [], tokens: 0 },
    history: { items: [], tokens: 0 },
    after: { items: [], tokens: 0 }
  };
  var total = 0, historyCount = 0;
  msgs.forEach(function(m) {
    var content = llmMediaContent(m.content, caps);
    var text = partsText(content), media = m.previewMedia, badgeText = media && media.badge;
    if (Array.isArray(content)) {
      var imageCount = content.filter(function(part) { return part.type === 'image_url'; }).length;
      if (imageCount) badgeText = media && media.kind === 'sticker' ? '附图' : imageCount === 1 ? '原图' : imageCount + ' 张原图';
      if (content.some(function(part) { return part.type === 'input_audio'; })) badgeText = '原音';
    }
    var tokens = estTokens(text);
    total += tokens;
    var inHist = m.previewZone === 'history';
    var insert = m.promptDepth !== undefined;
    if (inHist && !insert) historyCount++;
    var slot = slots[m.previewZone || 'before'];
    slot.tokens += tokens;
    slot.items.push({ message: m, text: text, badgeText: badgeText, tokens: tokens, insert: insert });
  });
  [
    ['before', '1 · 先读'],
    ['history', '2 · 聊天记录'],
    ['after', '3 · 最后读']
  ].forEach(function(pair) {
    var history = pair[0] === 'history', slot = slots[pair[0]], items = slot.items;
    var section = document.createElement('details');
    section.className = 'pp-section';
    var heading = document.createElement('summary');
    heading.className = 'pp-section-title';
    var label = document.createElement('span');
    label.textContent = pair[1];
    var stats = document.createElement('span');
    stats.className = 'pp-section-stats';
    stats.textContent = (history ? historyCount.toLocaleString() + ' 条' : items.length + ' 段') +
      ' · ' + slot.tokens.toLocaleString() + ' Token';
    heading.append(label, stats);
    section.appendChild(heading);
    var scroll = document.createElement('div');
    scroll.className = 'pp-section-body';
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', pair[1]);
    if (history && lastRequest) {
      var receipt = document.createElement('p');
      receipt.className = 'pp-media-hint pp-media-receipt';
      receipt.textContent = new Date(lastRequest.time).toLocaleTimeString('zh-CN', { hour12: false }) +
        ' 最近一次请求 · 原图 ' + lastRequest.counts.images + ' 张 · 原音 ' + lastRequest.counts.audio + ' 条';
      scroll.appendChild(receipt);
    }
    if (history && msgs.some(function(m) { return m.previewMedia || Array.isArray(m.content); })) {
      var guide = document.createElement('p');
      guide.className = 'pp-media-hint';
      guide.textContent = char.isGroup
        ? '群聊附件按当前配置预估。成员各用自己的模型时，附件以各自接口支持为准。'
        : '原件随本轮新消息发送。旧附件默认带描述或转写，引用和回查可重新附上原件。接口兼容或音频处理失败时可能改用文字。';
      scroll.appendChild(guide);
    }
    if (!items.length) {
      var none = document.createElement('p');
      none.className = 'pp-sec-note';
      none.textContent = '这次没有';
      scroll.appendChild(none);
    }
    section.appendChild(scroll);
    var populated = false;
    section.addEventListener('toggle', function() {
      if (section.open && !populated) {
        var fragment = document.createDocumentFragment();
        var offset = items.length;
        function earlier() {
          var end = offset;
          offset = history ? Math.max(0,end-100) : 0;
          if (offset) {
            var more = ppNode('button','pt-btn','再看前 100 段');
            more.type = 'button'; more.onclick = function(){ more.remove(); earlier(); };
            fragment.append(more);
          }
          items.slice(offset,end).forEach(function(item){ fragment.appendChild(renderPromptPreviewItem(item)); });
          scroll.prepend(fragment);
        }
        earlier();
        populated = true;
      }
      sizePromptPreviewSections();
      if (section.open && history) scroll.scrollTop = scroll.scrollHeight;
    });
    list.appendChild(section);
  });
  totalEl.textContent = '当前预估 · 约 ' + total.toLocaleString() + ' Token';
  if(rounds?.length) {
    var back = ppNode('button','pt-btn','返回最近请求');
    back.type='button';
    back.onclick=function(){renderPromptPreview(idx,char,drama);};
    totalEl.append(back);
  } else totalEl.append(ppNode('div','', '发消息后可查本页最近三轮，刷新清空'));
  tuning();
}
document.getElementById('promptPreviewClose').addEventListener('click', function() { document.getElementById('promptPreviewOverlay').classList.remove('open'); });
closeOnBackdrop(document.getElementById('promptPreviewOverlay'));


// 仅在打开编排时复制配置。预演与正常发送共用 buildMsgs，草稿只传给预览。
function ppEditor(idx,char,list,total) {
  function blank(){return {name:'日常',entries:[],books:[],limit:0};}
  function copy(o){return JSON.parse(JSON.stringify(o));}
  var saved=char.promptLab, state=saved?.profiles?.[saved.active]?copy(saved):{profiles:[blank()],active:0};
  var page=0, area, profile;
  list.classList.add('pt-list');
  list.parentElement.classList.remove('pp-overview');
  function button(label,click){
    var b=ppNode('button','pt-btn',label);b.type='button';b.onclick=click;return b;
  }
  function row(parent,...items){
    var x=ppNode('div','pt-switch');x.style.gap='4px';items.forEach(function(v){
      if(v?.tagName==='SELECT')v.style.flex='1 1 0';
      if(v?.tagName==='BUTTON')v.style.whiteSpace='nowrap';
    });
    x.append(...items.map(function(v){return typeof v==='string'?ppNode('span','',v):v;}));parent.append(x);return x;
  }
  function field(obj,key,label,choices){
    var x=ppNode(choices?'select':key==='content'?'textarea':'input','pt-field');
    x.setAttribute('aria-label',label);
    if(choices) choices.forEach(function(pair){x.add(new Option(pair[1],pair[0]));});
    else x.placeholder=label;
    if(key==='content') x.rows=4;
    x.value=obj[key]??'';
    x.oninput=function(){obj[key]=x.value;};
    return x;
  }
  function number(parent,obj,key,title,min,max){
    var x=field(obj,key,title);x.type='number';x.min=min;x.max=max;x.style.width='36%';
    x.oninput=function(){obj[key]=Math.min(max,Math.max(min,Math.floor(+x.value||0)));};
    x.onblur=function(){x.value=obj[key];};
    row(parent,title,x);
  }
  function card(name,cls,open){
    var d=ppNode('details','pt-item '+(cls||''));d.open=!!open;
    d.append(ppNode('summary','',name));area.append(d);return d;
  }
  function note(text){area.append(ppNode('div','pt-note',text));}
  function leave(){renderPromptPreview(idx,char,false);}
  function draw(focus){
    ppReading++;
    try { render(focus); } finally {ppReading--;}
  }
  function render(focus){
    list.replaceChildren();total.textContent='私聊编排 · '+char.charName+' · 仅应用后生效';
    profile=state.profiles[state.active];
    var tabs=ppNode('div','pt-tabs');
    ['预设','世界书','联想','预演'].forEach(function(t,i){
      var b=button(t,function(){page=i;draw();});b.setAttribute('aria-pressed',String(i===page));tabs.append(b);
    });
    area=ppNode('div','pt-stage');list.append(tabs,area);
    row(list,button('取消',leave),button('重置本预设',function(){state.profiles[state.active]=blank();page=0;draw();}),
      button('应用到私聊',function(){
        if(charList[idx]!==char||saved!==char.promptLab){note('角色已变更，请重新打开');return;}
        char.promptLab=state;saveCharList();leave();
      }));
    var hist=getChatHistory(idx), trace={draft:profile,compareQuery:page===2};
    if(page===0){
      var choose=field(state,'active','当前预设',state.profiles.map(function(p,i){return [i,p.name||'未命名'];}));
      choose.onchange=function(){state.active=+choose.value;draw();};
      row(area,choose,button('复制',function(){
        var next=copy(profile);next.name+=' 副本';state.active=state.profiles.push(next)-1;draw();
      }));
      var settings=card('名称与预算');
      var naming=field(profile,'name','预设名');
      naming.oninput=function(){profile.name=naming.value;choose.selectedOptions[0].text=profile.name||'未命名';};
      settings.append(naming);
      number(settings,profile,'limit','整轮提醒 · 0 不限',0,10000000);
      if(state.profiles.length>1) settings.append(button('移除此预设',function(){state.profiles.splice(state.active,1);state.active=0;draw();}));
      note('基础模块自动运行。附加条目按位置分组，同位置从上到下。');
      profile.entries.forEach(function(e,i){
        var d=card((e.enabled?'':'已停用 · ')+(e.name||'新条目')+' · '+(e.depth!=null?'深度 '+e.depth:e.pos==='after'?'历史后':'历史前'),'pt-memory',e===focus);
        function move(j){profile.entries.splice(i,1);profile.entries.splice(j,0,e);draw(e);}
        row(d,button(e.enabled?'停用':'启用',function(){e.enabled=!e.enabled;draw(e);}),
          button('↑',function(){if(i)move(i-1);}),button('↓',function(){if(i+1<profile.entries.length)move(i+1);}),
          button('移除',function(){profile.entries.splice(i,1);draw();}));
        d.append(field(e,'name','条目名称'),field(e,'content','正文 · 支持 {{user}} 和 {{char}}'));
        var pos=field({pos:e.depth!=null?'depth':e.pos},'pos','位置',[['before','历史前'],['after','历史后'],['depth','按深度']]);
        pos.onchange=function(){e.pos=pos.value;e.depth=e.pos==='depth'?0:undefined;draw(e);};
        row(d,field(e,'role','身份',[['system','系统'],['user','用户'],['assistant','角色']]),pos);
        if(e.depth!=null) number(d,e,'depth','距末尾消息数',0,100000);
        if(e===focus)requestAnimationFrame(function(){d.scrollIntoView({block:'nearest'});});
      });
      area.append(button('＋ 添加条目',function(){
        var e={enabled:true,name:'',content:'',role:'system',pos:'before'};profile.entries.push(e);draw(e);
      }));
      return;
    }
    var messages=buildMsgs(idx,hist,null,true,null,[],trace), data=trace.ppMemory;
    if(page===1){
      note('扫描决定是否触发，深度决定插入位置。同组内顺序值小的在前。');
      data.books.filter(function(b){return b.linked;}).forEach(function(b){
        var opt=profile.books.find(function(o){return o.id===b.id;});
        if(!opt){opt={id:b.id,scan:6,order:0};profile.books.push(opt);}
        var e=wbEntries.find(function(w){return w.id===b.id;});
        var d=card(b.name+' · '+b.reason,b.active?'pt-depth':'');
        d.append(ppNode('div','pt-note',(e.depth!=null?'深度 '+e.depth:e.pos==='after'?'历史后':'历史前')+' · '+(e.keywords||'常驻')));
        number(d,opt,'scan','扫描消息数',1,100);
        number(d,opt,'order','同组顺序',-9999,9999);
        d.append(button(opt.off?'启用':'停用',function(){opt.off=!opt.off;draw();}));
      });
      var rest=data.books.filter(function(b){return !b.linked;});
      if(rest.length) card('系统与未绑定 · '+rest.length).append(ppNode('div','prompt-preview-text',rest.map(function(b){return b.name+' · '+b.reason;}).join('\n')));
      area.append(button('重新检查',function(){draw();}));
      return;
    }
    if(page===2){
      if(!data.enabled){note('当前未开启记忆读取');return;}
      note('最近一轮的用户原话一起联想。引用仅提供线索。');
      var old=trace.compare;
      [data.picks,old.rec.map(function(x){return x.m;})].forEach(function(picks,i){
        var d=card((i?'旧版对照':'当前联想')+' · '+picks.length+' 条',i?'':'pt-user',true);
        d.append(ppNode('div','prompt-preview-text',(i?trace.previousQuery:data.query||'无发言')+'\n\n'+(picks.map(function(p){return '· '+p.text;}).join('\n')||'无相关记忆')));
      });
      note('本地试算，不更新记忆热度。固定印象另行保留。');return;
    }
    var fmt=chatFormatRules(char,importantDateContext(char,hist)).concat(cotRules(false,char));
    function budget(items){
      var groups={},sum=0;
      items.concat(fmt).forEach(function(m){
        var t=partsText(m.content),n=estTokens(t),name=ppName(m,t)||'其他';
        var group=m.previewZone==='history'&&m.promptDepth==null?'聊天记录':
          /^<(系统)?世界书>/.test(t)?'世界书':/^<私聊预设>/.test(t)?'预设':/记忆|回查/.test(name)?'记忆':'资料与规则';
        if(m.previewFileTokens){
          var portion=Math.min(n,m.previewFileTokens);
          groups['附件正文']=(groups['附件正文']||0)+portion;
          sum+=portion;n-=portion;
        }
        sum+=n;groups[group]=(groups[group]||0)+n;
      });return {groups:groups,sum:sum};
    }
    var before=budget(buildMsgs(idx,hist,null,true)), after=budget(messages);
    note('当前 '+before.sum+' → 草稿 '+after.sum+' Token（文字估算）\n'+data.range+
      (profile.limit>0?'\n'+(after.sum>profile.limit?'超出 '+(after.sum-profile.limit)+'，仅提醒':'预算内'):''));
    new Set(Object.keys(after.groups).concat(Object.keys(before.groups))).forEach(function(k){
      row(area,k,(before.groups[k]||0)+' → '+(after.groups[k]||0));
    });
    note((messages.some(function(m){return m.previewFileCut;})?'附件超限或原文不全。':'')+'图片、音频和接口转换另计。');
    messages.concat(fmt).forEach(function(m,i){
      if(m.previewZone==='history'&&m.promptDepth==null)return;
      var text=partsText(m.content);
      card('#'+(i+1)+' '+ppName(m,text)+(m.promptDepth==null?'':' · 深度 '+m.promptDepth)+' · '+estTokens(text))
        .append(ppNode('div','prompt-preview-text',text));
    });
  }
  draw();
}
var ppReading=0;
