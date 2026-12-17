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
        if (prior && prior.role === m.role && prior.text === text && prior.depth === m.promptDepth) return prior;
        return { role:m.role, text:text, depth:m.promptDepth };
      });
    }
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
function ppRoundView(list, totalEl, rounds, current) {
  var picker = ppNode('select','pt-field');
  picker.setAttribute('aria-label','选择对话轮次');
  rounds.forEach(function(r,i) {
    picker.add(new Option((i ? '前 ' + i + ' 轮' : '最近') + '  ·  ' + new Date(r.time).toLocaleTimeString('zh-CN',{hour12:false}) + '  ·  ' + r.kind,i));
  });
  picker.add(new Option('按当前设置重新预览','now'));
  var tabs = ppNode('div','pt-tabs'), search = ppNode('input','pt-field'), stage = ppNode('div','pt-stage');
  var mode = 0, assembled = false, depthOnly = false;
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
    var row=rounds[picker.selectedIndex], key=search.value.trim().toLowerCase();
    stage.replaceChildren(); stage.scrollTop=0;
    Array.from(tabs.children).forEach(function(b,i){b.setAttribute('aria-pressed',String(i===mode));});
    var match=function(t){return !key||t.toLowerCase().includes(key);};
    var tokens=Object.values(row.counts.estimatedText||{}).reduce(function(a,b){return a+b;},0);
    totalEl.textContent='本页最近三轮 · 刷新清空' + (tokens ? ' · 约 '+tokens.toLocaleString()+' Token' : '');
    if(row.clipped) note('超长请求已截取部分文字。');
    if(row.attempts>1) note('本轮共 '+row.attempts+' 次请求，展示最后一次。');
    if(mode===2){
      note(row.steps.join('\n'));
      if(row.raw!=null && match(row.raw)) entry('模型返回正文 · 处理前',row.raw,'',false,key);
      if(!row.visible) note(row.failed ? '请求未完成' : '尚无最终消息');
      (row.visible||[]).forEach(function(t,i){if(match(t)) entry('消息 '+(i+1),t,'pt-ai',true,key);});
      return;
    }
    if(mode===1){
      var d=row.data;
      if(d){
        note(d.enabled ? '检索用语 · '+(d.query||'无，按最近记忆选取') : '记忆读取已关闭');
        var mem=row.sent.filter(function(m){return m.role==='system'&&m.text.includes('<记忆>');});
        note('检索选中 '+d.picks.length+' 条 · 下方核对请求中的原文');
        d.picks.forEach(function(t){
          if(match(t.text)) entry((mem.some(function(m){return m.text.includes(t.text);})?'找到原文':'未核实')+' · '+t.why,t.text,'pt-memory',false,key);
        });
      } else note('本轮没有单独的检索记录。');
      var hits=0;
      row.sent.forEach(function(m,i){
        if(m.role!=='system') return;
        var re=/<(记忆|角色资料|世界书|系统世界书|旧事回查|记忆总结|情绪回忆)>\n([\s\S]*?)\n<\/\1>/g, part;
        while((part=re.exec(m.text))){
          var t=part[2].split('【记下新记忆】')[0].trim();
          if(!t||!match(t)) continue;
          hits++;
          entry('#'+(i+1)+' · '+part[1],t,'pt-memory',false,key);
        }
      });
      if(!hits) note('所列资料没有匹配项。聊天原文请到「提示词顺序」查。');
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
    var bar=ppNode('div','pt-switch');
    bar.append(button(assembled?'组装顺序 ⇄':'发送顺序 ⇄',function(){assembled=!assembled;draw();}));
    bar.append(ppNode('span','',items.length.toLocaleString()+' 段'));
    if(depth.length) bar.append(button(depthOnly?'看全部':'只看深度 '+depth.length,function(){depthOnly=!depthOnly;draw();}));
    stage.append(bar);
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
      if(only) feed.append(ppNode('div','pt-note','忽略日期标题，匹配至少 12 字的相同整段。重复发言也可能相同。'));
      var ids=[];
      items.forEach(function(m,i){if(depthOnly&&depth.length&&m.depth==null&&!(m.role==='system'&&depth.some(function(a){return a.text&&m.text.includes(a.text); })))return;
        if(match(m.text)&&(!only||counts.get(bodyKey(m))>1)) ids.push(i);});
      if(!ids.length) feed.append(ppNode('div','pt-note','没有找到匹配的文字'));
      var start=0;
      function batch(){
        var end=Math.min(start+70,ids.length);
        for(;start<end;start++){
          var i=ids[start],m=items[i], t=m.text;
          var name=({user:'你',assistant:'TA',tool:'工具'})[m.role]||ppName({role:m.role},t);
          var ds=m.depth!=null?[m]:!assembled&&m.role==='system'?depth.filter(function(a){return a.role==='system'&&a.text&&t.includes(a.text);}):[];
          if(ds.length){
            name+=' · '+ds.map(function(a){
              var label=ppHeads(a.text).slice(-1)[0]||'条目';
              return label+' 深度 '+a.depth;
            }).join('、');
            if(m.depth==null&&ds.some(function(a){return a.text!==t;})) name+='（合并）';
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
  picker.onchange=function(){depthOnly=false;if(picker.value==='now') current();else draw();};
  search.oninput=draw;
  draw();
}


function renderPromptPreview(idx, char, drama, current) {
  var list = document.getElementById('promptPreviewList'), totalEl = document.getElementById('promptPreviewTotal'), msgs;
  list.replaceChildren();
  list.classList.remove("pt-list");
  list.parentElement.classList.add('pp-overview');
  list.scrollTop = 0;
  totalEl.textContent = '';
  var historySource = drama ? getDramaHistory(idx) : getChatHistory(idx);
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
}
document.getElementById('promptPreviewClose').addEventListener('click', function() { document.getElementById('promptPreviewOverlay').classList.remove('open'); });
closeOnBackdrop(document.getElementById('promptPreviewOverlay'));
