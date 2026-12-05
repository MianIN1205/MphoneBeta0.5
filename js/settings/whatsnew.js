// 眠花糖机 — 更新提示（用户要的），还有给小梦的「用户还没用过的玩法」；更新提示：第一次打开时一段整体介绍，之后每次更新弹一个小窗简单说说更新了什么，样子和备份提醒一样。
// 能关、能「不再弹出更新通知」（设置 → 辅助功能里能再打开、能再看介绍）。只留最近几次的说明，不占地方。
// 进度只记在这台手机的 localStorage：mphoneSeenV（看过哪一版）、mphoneNoteOff（不再弹出）
// 每次推有用户看得到的变化时：在 WN_NOTES 最前面加一条（v 写 bump 之后的版本号，d 写日期「M月D日」），旧的超过 5 条就删掉

var WN_INTRO = [
  '眠花糖机 · Muse 是一台和角色们一起生活的小手机。',
  '· 先去「设置」填好 API，才能和角色聊天',
  '· Chat：和角色私聊、建群；聊天窗口像微信，剧情窗口一起演一段故事；打完字点 ❄️ 请 TA 回复',
  '· 桌面上的书架、花房、星星瓶、慢信、盲盒、桌宠、记忆库……都是和角色有关的小地方',
  '· Prompt 页放世界书、预设和文风',
  '· 不懂的可以问消息列表最上面的 MianIN',
  '· 记得常备份：iPhone 删掉桌面图标会连数据一起清空'
];
var WN_NOTES = [
  { v: 227, d: '12月5日', items: [
    '聊天美化｜文字、语音、图片、表情包、文件、转账、礼物、引用可以分开改。主题色只涂文字气泡。图片、表情包和带 HTML 的消息默认没有气泡底。',
    '拓展栏｜顶上那一排不再铺一整条底，胶囊贴着字，聊天背景从旁边露出来。',
    '群聊｜投票、抽奖、红包各自能改。和私聊用同一套聊天窗样式。',
    '小梦｜开场白和下面四个按钮改成怎么说。生日固定是 4 月 29 日，资料里不能改。'
  ] },
  { v: 226, d: '12月5日', items: [
    '导出｜导出来的数据文件改成 muse- 开头、.json 结尾，在手机上搜 muse- 就能找到。美化 CSS 导出用你填的预设名，文件里带着名字和 CSS。整机备份、角色备份、世界书、状态栏预设、外观、图标预设、群美化都是这个开头。',
    '导入｜还认原来的 css、docx、txt 和旧的 json，不看文件名。有头像的角色卡仍是图片，文件名是 muse-角色名.png。日记仍是 txt，记忆导出仍是 Word。'
  ] },
  { v: 225, d: '12月5日', items: [
    '状态栏｜自己画的状态栏不再垫一层白底，样子由模板自己决定。自带的默认卡片和纯文字线条本还留着原来的底。',
    '状态栏预览｜美化页可以在「当前应用的」和「正在编辑的」之间切换，两边的代码都留着，退出这个设置才回到只剩当前应用的。导入预设，或在已存预设里换一个，都会进正在编辑的，预览跟着换成那一套。对不上最近一条时，按这套样子画出来。',
    '纯文字状态栏｜对不上正则时按文字显示，外面的状态栏标签不再画出来。'
  ] },
  { v: 224, d: '12月5日', items: [
    '聊天｜回复改成短句为主、长短错落。有的两三个字，有的十来个字，不要每句都差不多长。',
    '表情包｜点开发出去的表情包，下面多了「在表情库查找」。会回到聊天，打开表情列表，并高亮这张。',
    '纪念日｜预览背景靠边时收进一点，边上不再空出一圈。符号那一行改成框贴着符号、中间拉条、开关在最右。拉条在正中时，符号也在两个头像正中。'
  ] },
  { v: 223, d: '12月5日', items: [
    '纪念日｜眼睛里的预览背景跟着桌面壁纸，用的是小组件底下那一块。',
    '聊天动描｜写到你时用「你」，不写成她、他，也不直呼名字。自己填的内容要求换不掉这句。',
    '桌面｜胶囊小组件点一下就能改。Prompt 页底部不再被圆角挡住。',
    '动态｜消息标题不再标（NPC）。从角色聊天设置退出时，浏览器不再问要不要保存密码。'
  ] },
];

// 好几次更新没看：合成一个，按日期排成时间线（同一天的放一起，新的在上面；用户要的，不一条条弹、也不只弹最后一次）
function wnTimeline(notes) {
  var out = [], last = null;
  notes.forEach(function(n) {
    if (n.d !== last) { if (out.length) out.push(''); out.push('【' + (n.d || '更新') + '】'); last = n.d; }
    n.items.forEach(function(t) { out.push('· ' + t); });
  });
  return out;
}
function wnGet(k) { try { return mphoneLocal.getItem(k); } catch (_) { return null; } }
function wnSet(k, v) { try { if (v === null) mphoneLocal.removeItem(k); else mphoneLocal.setItem(k, v); } catch (_) {} }
function wnSetEnabled(enabled) {
  wnSet('mphoneNoteOff', enabled ? null : '1');
  var toggle = document.getElementById('wnNotesOn');
  if (toggle) toggle.checked = enabled;
}
function wnShow(title, lines, okText, offText, onOff, onRead) {
  var ov = document.createElement('div');
  ov.className = 'mine-acc-overlay open';
  ov.innerHTML = '<div class="mine-acc-modal"><div class="mine-acc-title"></div><div class="stk-hint wn-text"></div>' +
    '<div class="mine-acc-actions"><button class="mine-acc-btn mine-acc-btn-close"></button><button class="mine-acc-btn mine-acc-btn-add"></button></div></div>';
  ov.querySelector('.mine-acc-title').textContent = title;
  var content = ov.querySelector('.wn-text');
  content.textContent = lines.join('\n');
  ov.querySelector('.wn-text').style.cssText = 'white-space:pre-line;font-size:12.5px;color:#776;max-height:50vh;overflow-y:auto;';
  var off = ov.querySelector('.mine-acc-btn-close'), ok = ov.querySelector('.mine-acc-btn-add');
  off.textContent = offText; ok.textContent = okText;
  ok.addEventListener('click', function() { ov.remove(); if (onRead) onRead(); });
  if (onRead) {
    ov.classList.add('wn-update-overlay');
    content.replaceChildren();
    lines.forEach(function(line) {
      if (!line) return;
      var item = document.createElement('div');
      var split = line.indexOf('｜');
      if (split >= 0) {
        var heading = document.createElement('strong');
        heading.textContent = line.slice(0, split).replace(/^· /, '');
        item.append(document.createTextNode('· '), heading, document.createTextNode('  ' + line.slice(split + 1)));
      } else {
        item.textContent = line;
        if (line.startsWith('【')) item.className = 'wn-date';
      }
      content.appendChild(item);
    });
    off.setAttribute('aria-label', '拒收TD，退订更新通知');
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'mine-acc-btn wn-close';
    close.textContent = '关闭';
    close.title = '下次打开时再提醒';
    close.addEventListener('click', function() { ov.remove(); });
    ok.parentElement.appendChild(close);
  }
  off.addEventListener('click', function() { ov.remove(); if (onOff) onOff(); });
  (document.querySelector('.phone') || document.body).appendChild(ov);
}
// 打开时看一次：没看过介绍 → 介绍（带上这次的更新）；看过 → 只说比上次新的那几条
function wnCheck() {
  var cur = parseInt(MPHONE_V, 10), seen = parseInt(wnGet('mphoneSeenV'), 10);
  var fresh = WN_NOTES.filter(function(n) { return !(n.v <= seen); });
  if (seen >= cur) return;
  if (!seen) {
    wnSet('mphoneSeenV', String(cur));
    var lines = WN_INTRO.concat(fresh.length ? ['', '最近更新：'].concat(wnTimeline(fresh)) : []);
    wnShow('欢迎来到眠花糖机', lines, '确认', '拒收', function() { wnSetEnabled(false); });
    return;
  }
  if (!fresh.length || wnGet('mphoneNoteOff')) return;
  if (document.querySelector('.wn-update-overlay.open')) return;
  function markRead() { wnSet('mphoneSeenV', String(cur)); }
  wnShow('眠花糖机更新 · v' + cur, wnTimeline(fresh), '知道了', '拒收TD', function() {
    markRead();
    wnSetEnabled(false);
    showToast('已退订更新通知，设置 → 辅助功能里可以重新开启', 'plain');
  }, markRead);
}
onMphoneReady(function() {
  mphoneBootVisible.then(function() {
    function occupied() {
      return document.querySelector('#backupRemindOverlay.open, .app-screen.active, #settingsScreen.active');
    }
    if (!occupied()) { wnCheck(); return; }
    var observer = new MutationObserver(function() {
      if (occupied()) return;
      observer.disconnect();
      wnCheck();
    });
    observer.observe(document.querySelector('.phone'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
});

// 设置 → 辅助功能：更新后告诉我 / 再看一次介绍
(function() {
  var t = document.getElementById('wnNotesOn'), b = document.getElementById('wnIntroBtn');
  if (t) {
    t.checked = !wnGet('mphoneNoteOff');
    t.addEventListener('change', function() { wnSetEnabled(this.checked); });
  }
  if (b) b.addEventListener('click', function() {
    wnShow('眠花糖机 · v' + MPHONE_V, WN_INTRO.concat(WN_NOTES.length ? ['', '最近更新：'].concat(wnTimeline(WN_NOTES)) : []), '确认', '关闭');
  });
})();

// 给小梦：用户还没用过的玩法（用户问「有什么好玩的」时祂挑几个介绍）
function wnUnusedFeatures() {
  var out = [];
  if (!charList.some(function(c) { return c.isGroup; })) out.push('群聊（消息页右上 + →「新建群聊」，能投票、抽奖、发红包、说悄悄话）');
  if (typeof assetStore !== 'undefined' && !assetStore.cyber.length) out.push('盲盒（桌面「盲盒」，用钱包里的钱抽，也能让 AI 做一套某部番的周边）');
  if (typeof letters !== 'undefined' && !letters.length) out.push('慢信（桌面「慢信」，写给未来的自己或角色，到日子才能拆）');
  if (typeof garden !== 'undefined' && !(garden && garden.species)) out.push('花房（桌面「花房」，养一盆花，还能分享给角色让 TA 悄悄来照顾）');
  if (typeof bookMetas !== 'undefined' && !bookMetas.length) out.push('一起看（书架右上「导入图书」放一本小说，聊天加号第二页「一起看」，边看边聊）');
  if (typeof petCfg !== 'undefined' && !(petCfg.pets || []).length) out.push('桌宠（桌面「桌宠」，捏一只像素小动物，或者用 Q 版的 TA）');
  if (typeof stars !== 'undefined' && !stars.length) out.push('星星瓶（角色每天会折一颗星星写给你，偶尔还有匿名的）');
  if (typeof assetStore !== 'undefined' && !assetStore.real.length) out.push('现实持有（我的 → 资产，记下现实里的东西，聊天时角色也能帮你记）');
  return out;
}
