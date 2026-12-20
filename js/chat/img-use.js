// 眠花糖机 — 图片用文字图还是生图（设置 → 生图 API →「在哪里用生图」）：聊天里角色发的照片、动态配图、查手机的相册、剧情配图
// 生图 API 没填好时一律先用文字图片（剧情就不配图）；生出来的图压小一点再存（gpt-image 返回的是很大的 dataURL）

var IMG_USE_DEFAULT = { chat: 'text', feed: 'text', album: 'text', drama: 'off' };
function imgGenReady() {
  var c = imgCfg && imgCfg[imgCfg.provider];
  return !!(c && c.key && (imgCfg.provider !== 'openai' || c.url));
}
// scope：chat / feed / album / drama → 'text' | 'gen' | 'off'
function imgUse(scope) {
  var v = Object.assign({}, IMG_USE_DEFAULT, (imgCfg && imgCfg.use) || {})[scope];
  if (v === 'gen' && !imgGenReady()) return scope === 'drama' ? 'off' : 'text';
  return v;
}
// 照着一段画面描述生一张图，返回能直接用的 src（dataURL 压到 768 像素以内）
function photoPrompt(desc, look) {
  var scene = String(desc || '').trim();
  var face = String(look || '').trim();
  var prompt = scene;
  if (face) {
    var single = imgCfg.provider === 'novelai' ? 'single scene' : '单张照片，单一画面，避免拼贴和分镜。';
    prompt = [single, scene, face].filter(Boolean).join('\n');
  }
  return prompt;
}
function genImageFromDesc(desc, look) {
  return drawPhoto(photoPrompt(desc, look));
}
function drawPhoto(prompt, cfg) {
  return imageGenerate(prompt, cfg).then(function(src) {
    if (!/^data:/.test(src)) return src;
    return new Promise(function(resolve) { compressImage(src, 768, resolve); });
  });
}
// 一个一个排队生，不同时发好几个请求
var imgGenQueue = Promise.resolve();
function queueImageGen(desc, look) {
  var p = imgGenQueue.then(function() { return genImageFromDesc(desc, look); });
  imgGenQueue = p.catch(function() {});
  return p;
}

// ---------- 聊天：角色发的照片 <照片>画面</照片> ----------
// 回复里的照片拆成单独一条：先是文字图片（m.textImg），生图模式下画好了再换成真图片（m.imgSrc）
var PHOTO_TAG_RE = /<照片>([\s\S]*?)<\/照片>/g;
function photoSplitParts(parts) {
  var n = 0;
  var out = [];
  parts.forEach(function(p) {
    if (typeof p !== 'string' || p.indexOf('<照片>') < 0) { out.push(p); return; }
    var last = 0, m;
    PHOTO_TAG_RE.lastIndex = 0;
    while ((m = PHOTO_TAG_RE.exec(p))) {
      var before = p.slice(last, m.index).trim();
      if (before) out.push(before);
      var drawing = splitDrawing(m[1]);
      var desc = drawing.desc.replace(/\s+/g, ' ').trim();
      if (desc && n < 3) { out.push({ content: '[照片] ' + desc, textImg: desc, faceWho:drawing.who, drawTags:drawing.tags, photo: true }); n++; }
      else if (desc) out.push(desc);
      last = PHOTO_TAG_RE.lastIndex;
    }
    var rest = p.slice(last).trim();
    if (rest) out.push(rest);
  });
  return out;
}
// 记录里还没画的照片（生图模式）：画好换上，正在看这个对话就重画列表
function genPendingPhotos(hist, msgs, char) {
  var look = selectedLook(char);
  msgs.forEach(function(m) {
    if (!m.textImg || m.imgSrc || m._genning) return;
    m._genning = m.photoPending = true;
    m._photoStage='排队生图中…'; updatePhotoStatus(m);
    queueRoomPhoto(m, hist, look).then(function(src) {
      if (!hist.includes(m) || m.recalled) return;
      m.imgSrc = src;
      saveHistories();
      if (appChatRoom.classList.contains('active') && getActiveHistory(openingChatCharIdx) === hist) {
        renderRoomLists(openingChatCharIdx);
        var l = getActiveMsgListEl();
        if (l) setTimeout(function() { l.scrollTop = l.scrollHeight; }, 0);
      }
    }).catch(function(err) {
      m.photoError=err.code==='NO_DRAW_TAGS'?err.message:'生图失败，点下方查看'; m.photoReason=String(err.message || err).slice(0,240);
    }).then(function() { delete m._genning; delete m.photoPending; delete m._photoStage; saveHistories(); updatePhotoStatus(m); });
  });
}

// ---------- 动态：配的文字图在生图模式下一张张画出来，画好一张换一张 ----------
// 旧照片缺标记时只给明确的本人自拍补文字，不推断参考图授权。
function photoSubject(who,desc,tags) {
  if (['char','me','both','none'].includes(who)) return who;
  const scene=[desc,tags].join(' ');
  if (/无人|没有人|不出镜|不露脸|不是|他人|别人|陌生|用户|对方|合照|双人|no[_ ]humans|without|other person/i.test(scene)) return 'none';
  return /^(?:角色本人|本人|自己的|角色的)?自拍(?:照|像|[，。,\s]|$)|^角色本人出镜|^selfie\b/i.test(scene.trim()) ? 'char':'none';
}
function queueScenePhoto(char,desc,tags,who) {
  const drawing=imgCfg.provider==='novelai' && tags;
  const subject=photoSubject(who,desc,tags);
  const look=char && !char.isGroup && (subject==='char'||subject==='both') ? selectedLook(char) : '';
  const included=typeof drawing==='string' && (drawing.includes(look)||/[一-龥]/.test(look));
  return queueImageGen(typeof drawing==="string" && drawing || desc, included ? '' : look);
}
function feedGenImages(post) {
  if (imgUse('feed') !== 'gen' || !post || !(post.textImgs || []).length) return;
  var who = (typeof charList !== 'undefined' && post.author) ? charList.filter(function(c) { return c && c.id === post.author.id; })[0] : null;
  post.textImgs.slice().forEach(function(t,index) {
    const scene=post.photoScenes?.[index];
    const meta=scene?.desc===t ? scene : null;
    queueScenePhoto(who,t,meta?.tags || post.drawTags?.[t],meta?.who).then(function(src) {
      var i = meta ? post.photoScenes.indexOf(meta) : post.textImgs.indexOf(t);
      if (i < 0 || post.textImgs[i]!==t) return;
      post.textImgs.splice(i, 1);
      post.photoScenes?.splice(i,1);
      post.images = (post.images || []).concat(src);
      saveFeed();
      if (typeof renderFeed === 'function') renderFeed();
    }).catch(function(err) { console.warn('[Mphone] 动态配图没画出来:', err); });
  });
}


function naiPhotoRule(char, scope) {
  const rule=photoFormatRule(char,scope);
  if(!rule || imgCfg.provider!=='novelai' || !['chat','drama'].includes(scope)) return rule;
  return rule+' 每张图在本轮内完成英文转写，先写主体与景别，再写细节，不能漏掉【绘图】。格式示例（仅示范标签内部结构，不沿用内容）：桌上的蓝杯子【出镜:无人】【绘图】blue cup, close-up, on table, no humans';
}
function photoFormatRule(char, scope) {
  if (imgUse(scope) !== 'gen') return '';
  if (imgCfg.provider !== 'novelai') {
    if (char?.isGroup) return '';
    if (scope==='album') return '每张照片另填 who 字段，角色本人用 char，用户用 me，双人用 both，其他用 none。';
    return '照片标签里的文字直接用于生图。写清主体、动作、背景和取景，自拍写清正面或侧面，默认单幅画面。描述末尾加【出镜:角色】，出镜值选角色、用户、双人或无人，陌生人和风景用无人。';
  }
  var c = char?.chatCfg || {}, look=selectedLook(char);
  if((scope==='chat'||scope==='drama') && !char?.isGroup && faceReady()){
    const user=resolveCharAccount(char), profile=user.faceRef;
    if(!facePlan(char,'char').words.length)look='';
    return '每个图片标签内依次写中文描述、【出镜:角色】、【绘图】、逗号分隔的英文绘图标签。出镜值只能是角色、用户、双人、无人之一，陌生人和风景用无人。英文只写画面主体、人数、场景、光线、动作、取景与当次服装，不写画师、质量词。' + (c.photoOutfit?'\n【角色默认穿搭】'+JSON.stringify(c.photoOutfit):'') + (look && /[一-龥]/.test(look)?'\n【角色外貌参考，出镜时转英文标签】'+JSON.stringify(look):'') + (facePlan(char,'me').words.length && /[一-龥]/.test(profile?.look||'')?'\n【用户外貌参考，出镜时转英文标签】'+JSON.stringify(profile.look):'');
  }
  const subjectRule=scope==='album'?'每张照片另填 who 字段，角色本人用 char，用户用 me，双人用 both，其他用 none。':'在【绘图】前写【出镜:角色】，出镜值选角色、用户、双人或无人，陌生人和风景用无人。';
  return subjectRule+'仅生成图片时，在同一个图片标签内写中文画面描述，再写【绘图】和英文逗号分隔的 NovelAI 标签。只描述这一张，按人数、构图、外貌、衣服、动作、环境、光线排列，保留左右、颜色和配饰细节。不要写画师、质量词、名字或旧图场景。无人景物写 no humans。' +
    (look || c.photoOutfit ? '仅本人出镜时，原样保留参考里的英文标签，中文要准确转成英文标签，不要给别人。\n【角色外貌参考】' + JSON.stringify(look || '未设') + '\n【默认穿搭，本次指定优先】' + JSON.stringify(c.photoOutfit || '未设') : '');
}
function splitDrawing(value) {
  var who, raw=String(value||'').replace(/【出镜[:：]\s*(角色|用户|双人|无人)】/,(_,key)=>{who=({角色:'char',用户:'me',双人:'both',无人:'none'})[key];return ''}).trim(),marker=/(?:【\s*绘图\s*[:：]?\s*】|\[\s*绘图\s*[:：]?\s*\])\s*[:：]?\s*/.exec(raw),i=marker?.index ?? -1;
  return i < 0 ? {who,desc:raw} : {who,desc:raw.slice(0,i).trim() || raw.slice(i+marker[0].length).trim(), tags:raw.slice(i+marker[0].length).trim()};
}
function photoInput(m,look) {
  if (imgCfg.provider === 'novelai' && m.drawTags) return m.drawTags;
  return photoPrompt(m.textImg, look);
}
function updatePhotoStatus(m) {
  document.querySelectorAll('.chat-msg-row').forEach(function(row) {
    if (row._msg !== m) return;
    var bubble = row.querySelector('.img-bubble');
    if (bubble) photoTools(m,bubble);
  });
}
function photoTools(m,bubble) {
  bubble.querySelector('.photo-tools')?.remove();
  if (!m.textImg || m.role !== 'assistant' || m.recalled || !(m.imgSrc || m._genning || m.photoError || m.photoPending)) return;
  var bar = document.createElement('div');
  bar.className = 'photo-tools';
  bar.setAttribute('aria-live','polite');
  if (m._genning) {
    bar.textContent = m._photoStage || '正在生图…';
    if (m.imgSrc) {
      var desc=document.createElement('div');
      desc.textContent=m.textImg;
      bar.append(desc);
    }
  } else {
    if (m.photoError || m.photoPending) {
      var msg=document.createElement('div');
      msg.textContent=m.photoError || '上次生图中断';
      bar.append(msg);
    }
    var btn=document.createElement('button');
    btn.type='button';
    btn.textContent='重新生图';
    btn.onclick=function(e){
      e.stopPropagation();
      var hist=histOfList(bubble.closest('.chat-msg-row').parentElement.id);
      if(hist.includes(m)) openPhotoInfo(m,hist,charList[openingChatCharIdx]);
    };
    bar.append(btn);
  }
  bubble.append(bar);
}


function selectedLook(char){
  var c=char?.chatCfg||{}, f=c.lookFormats||{}, raw=c.lookPrompt||'';
  if(f.stale||f.mode==='raw')return raw;
  var mode=f.mode && f.mode!=='auto'?f.mode:imgCfg.provider==='novelai'?'tags':'cn';
  return f[mode]||raw||f.cn||f.en||f.tags||'';
}

function faceHost(c){
  try{return new URL(c.url||IMG_DEFAULTS.novelai.url).origin}catch{return ''}
}
function faceReady(){
  return imgCfg.provider==='novelai' && /^nai-diffusion-4-5-/.test(imgCfg.novelai.model);
}
function faceNode(parent,tag,text,cls){
  const n=document.createElement(tag); n.textContent=text||''; if(cls)n.className=cls;
  if(tag==='button')n.type='button';
  parent.append(n); return n;
}
function faceSlider(parent,title,value){
  let row=faceNode(parent,'label','','face-slider');
  faceNode(row,'span',title);
  let input=faceNode(row,'input'),v=faceNode(row,'span');
  input.type='range';input.min=0;input.max=100;input.value=value;
  input.oninput=()=>v.textContent=input.value+'%';input.oninput();return input;
}
async function faceImage(src,send=false){
  if(!src)throw Error('还没有可用的头像');
  let im=new Image();im.crossOrigin='anonymous';im.src=src;
  await im.decode();
  let w=im.naturalWidth,h=im.naturalHeight,ratio=w/h;
  let c=document.createElement('canvas'),s=Math.min(1,1024/Math.max(w,h));
  let dims=send?(ratio>1.2?[1536,1024]:ratio<0.83?[1024,1536]:[1472,1472]):[Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s))];
  [c.width,c.height]=dims;
  let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,...dims);
  s=Math.min(c.width/w,c.height/h);
  ctx.drawImage(im,(c.width-w*s)/2,(c.height-h*s)/2,w*s,h*s);
  return send?c.toDataURL('image/png').split(',')[1]:c.toDataURL('image/jpeg',.92);
}
function mountFace(id,prev,avatar,mine=false){
  let root=document.getElementById(id);
  root.replaceChildren();root.open=false;
  let f=Object.assign({pics:[],index:0,mode:'text'},prev||{});
  f.pics=(f.pics||[]).slice(0,3);
  const cfg=imgCfg.novelai||{}, host=faceHost(cfg);
  if(f.host!==host)f.mode='text';
  let title=faceNode(root,'summary'),body=faceNode(root,'div','','face-body');
  let desc;
  if(mine){desc=faceNode(body,'textarea','','field-input');desc.rows=2;desc.placeholder='我的外貌，例如黑色长发、蓝色发夹';desc.value=f.look||''}
  let rail=faceNode(body,'div','','face-rail'),actions=faceNode(body,'div','','face-actions');
  let file=faceNode(body,'input');file.type='file';file.accept='image/*';file.hidden=true;
  const pick=async src=>{
    try{
      const data=await faceImage(src);
      if(f.pics.length===3){showToast('先移除一张再添加','plain');return}
      f.index=f.pics.push(data)-1;paint();
    }catch{showToast('图片无法读取，请使用本地图片','error')}
  };
  file.onchange=async()=>{let x=file.files[0];if(!x)return;let url=URL.createObjectURL(x);try{await pick(url)}finally{URL.revokeObjectURL(url);file.value=''}};
  faceNode(actions,'button','使用头像').onclick=()=>pick(avatar());
  faceNode(actions,'button','选相册').onclick=()=>{
    let p=creativePanel('选择参考图'),grid=faceNode(p,'div','','face-gallery');
    let all=[...new Set(galleryItems().map(it=>it.src).filter(Boolean))];
    if(!all.length)grid.textContent='相册暂无图片';
    all.forEach(src=>{let b=faceNode(grid,'button'),im=faceNode(b,'img');im.loading='lazy';im.src=src;b.onclick=()=>{p.closest('dialog').close();pick(src)}});
  };
  faceNode(actions,'button','本地上传').onclick=()=>file.click();
  let del=faceNode(actions,'button','移除');del.onclick=()=>{f.pics.splice(f.index,1);f.index=0;if(!f.pics.length)f.mode='text';paint()};
  let modes=faceNode(body,'div','','face-modes');
  const names={text:'仅文字',image:'仅图片',both:'图文结合'};
  for(let key of Object.keys(names)){
    let b=faceNode(modes,'button',names[key]);b.dataset.key=key;
    b.onclick=()=>{if(key!=='text'&&!f.pics.length)return showToast('请先添加参考图','plain');f.mode=key;paint()};
  }
  let hint=faceNode(body,'div','','face-hint');
  let more=faceNode(body,'details');faceNode(more,'summary','高级参考参数');
  let follow=faceNode(more,'input');follow.type='checkbox';follow.checked=!f.custom;
  let label=faceNode(more,'label',' 跟随全局强度');label.prepend(follow);
  let sliders=faceNode(more,'div');
  let strength=faceSlider(sliders,'参考强度',f.strength??cfg.refStrength??90), fidelity=faceSlider(sliders,'还原程度',f.fidelity??cfg.refFidelity??70);
  follow.onchange=()=>sliders.hidden=follow.checked;follow.onchange();
  let style=faceNode(more,'input');style.type='checkbox';style.checked=!!f.style;
  faceNode(more,'label',' 同时参考画风').prepend(style);
  function paint(){
    title.textContent=(mine?'我的外貌':'角色参考图')+' · '+names[f.mode]+(f.pics.length?'  '+f.pics.length+'/3':'');
    rail.replaceChildren();del.hidden=!f.pics.length;
    f.pics.forEach((src,i)=>{
      let b=faceNode(rail,'button');faceNode(b,'img').src=src;
      b.classList.toggle('chosen',f.index===i);b.setAttribute('aria-label','参考图 '+(i+1));b.onclick=()=>{f.index=i;paint()};
    });
    if(f.pics.length<3)faceNode(rail,'button','＋').onclick=()=>file.click();
    for(let b of modes.children)b.classList.toggle('chosen',b.dataset.key===f.mode);
    hint.textContent=(faceReady()?'':'当前接口仅使用文字。')+'NovelAI 4.5 私聊和剧情可用。启用图片后，出镜时会把选中图发送到 '+(host||'生图接口')+'，每张可能额外计费。';
  }
  paint();
  root.readFace=()=>({...f,host,look:desc?.value.trim()||'',custom:!follow.checked,strength:+strength.value,fidelity:+fidelity.value,style:style.checked});
}
function facePlan(char,who,images=true){
  const user=resolveCharAccount(char), cfg=imgCfg.novelai||{}, refs=[],words=[];
  if(!char.isGroup)for(const [kind,f,look] of [['char',char.chatCfg?.faceRef,selectedLook(char)],['me',user.faceRef,user.faceRef?.look]]){
    if(who!==kind && who!=='both')continue;
    let src=f?.pics?.[f.index];
    const on=images&&faceReady()&&src&&f.host===faceHost(cfg)&&f.host&&['image','both'].includes(f.mode);
    if(on)refs.push({src,style:f.style,strength:(f.custom?f.strength:cfg.refStrength??90)/100,fidelity:(f.custom?f.fidelity:cfg.refFidelity??70)/100});
    if((!on||f.mode!=='image')&&look)words.push(look);
  }
  return {refs,words,uid:user.uid};
}
function faceGlobal(c){
  let box=document.getElementById('faceGlobal');
  box.replaceChildren();box.open=false;faceNode(box,'summary','图片参考 · NovelAI 4.5');
  faceNode(box,'div',(/^nai-diffusion-4-5-/.test(c.model)?'支持参考图，中转兼容性需实测。':'当前模型只用文字。')+' 人物图片在角色扩展和我的资料里设置。官方每张参考图每次另收 5 Image Anlas，中转以实际计费为准。','face-hint');
  faceSlider(box,'参考强度',c.refStrength??90).id='refStrength';
  faceSlider(box,'还原程度',c.refFidelity??70).id='refFidelity';
}
function faceRedraw(panel,m,char,info){
  let box=document.createElement('details');box.className='face-panel';
  panel.querySelector('label').before(box);
  let title=faceNode(box,'summary'), body=faceNode(box,'div','','face-body'),row=faceNode(body,'div','','face-modes');
  const boundUid=resolveCharAccount(char).uid;
  let who=info.who||m.faceWho||'none';
  const names={char:'角色',me:'我',both:'双人',none:'无人物'};
  for(let key in names){let b=faceNode(row,'button',names[key]);b.dataset.key=key;b.onclick=()=>{who=key;paint()}}
  let use=faceNode(body,'input');use.type='checkbox';use.checked=info.useRefs!==false;use.disabled=!faceReady();use.onchange=paint;
  faceNode(body,'label',' 使用已启用的参考图').prepend(use);
  let note=faceNode(body,'div','','face-hint');
  function paint(){
    let plan=facePlan(char,who,use.checked);
    title.textContent='本次出镜 · '+names[who]+' · '+plan.refs.length+' 张参考图';
    for(let b of row.children)b.classList.toggle('chosen',b.dataset.key===who);
    note.textContent=(['me','both'].includes(who)?'账号 '+(resolveCharAccount(char).nickname||'我')+'。':'')+'仅切换人物参考，请同步核对画面中的人数与动作。'+(plan.refs.length?'将发送到 '+faceHost(imgCfg.novelai)+'，可能额外计费。':'当前仅使用文字。');
  }
  paint();return ()=>({who,boundUid,useRefs:use.checked});
}
