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
  { v: 220, d: '12月5日', items: ['聊天｜微调动描例句，口吻更自然。'] },
  { v: 219, d: '12月5日', items: [
    '聊天截图｜多选消息后点「截图」，长图会带上当前窗口的背景、起止时间和引用。语音显示时长和转写，文件用卡片展示。',
    '聊天动描｜开启动描后，私聊和群聊可以用几个字写小动作、表情或偶尔一点心声，没有贴合当下的反应时可以省略。'
  ] },
  { v: 218, d: '12月4日', items: [
    '桌面｜恢复单页，盲盒放回左下方的原位附近。图标沿用原来的大小，短屏卡片优先缩高度，黑胶仍是圆形。',
    '首屏预览｜打开后优先一起显示桌面图标和小组件。预览内容较大时，先显示位置和文字，图片随后补上。'
  ] },
  { v: 217, d: '12月4日', items: [
    '动态消息｜点动态右上角加号旁边的图标，可以查看回复、点赞和 @ 提及。角色与 NPC 分开提醒。打开列表会消掉互动红点，消息还在，点一条就能跳回原处。',
    '美化与导入｜聊天美化可单独导入和导出 CSS。TXT、DOCX 里的 CSS 或状态栏 HTML 会先填进编辑框，保存后生效。表情包文档读出的链接也可以先预览。',
    '桌面编辑｜侧滑先退出编辑。点小组件的图片或文字可以直接编辑，长按再拖动；黑胶封面的大图底部新增「换图」。'
  ] },
  { v: 216, d: '12月4日', items: [
    '桌面｜新增左侧留白页，打开时仍停在主桌面。主桌面和盲盒页共用放大的网格，缩放后依然对齐，分页圆点换成半透明灰。',
    '生日与纪念日｜角色可以记下资料和聊天里的明确日期，临近时在聊天或主动消息里自然想起，同一个时段提过就不会反复提醒。',
    '角色卡｜角色设置底部集中放置导出、导入等操作。导入会先打开新角色草稿，「生成」和「拉黑」暂未开放。',
    '辅助功能｜休眠移到底部，「更新」标题右侧显示当前版本。'
  ] },
  { v: 215, d: '12月4日', items: [
    '聊天｜私聊会根据本轮可见消息判断沟通节奏和对话氛围。「TA 不知道」的撤回原文不会被用来判断。',
    '状态栏｜默认卡片保留原来的天气、近况和心里话，补上四条短状态条。角色美化里可折叠，也可点预览右下角放大。',
    '导入导出｜改进文件选择和下载兼容性。确认写入本地后才弹出成功提示，能检测到的失败会说明原因。'
  ] },
  { v: 214, d: '12月4日', items: ['外观｜关闭小手机状态栏后，设置、外观等页面的顶栏同步收起留白。','聊天美化｜状态栏预览可以整张看，预设操作集中在旁边，也可以直接导入酒馆正则。'] },
  { v: 213, d: '12月4日', items: ['外观｜系统顶栏选择跟随窗口时，回到桌面会取壁纸顶部的颜色。'] },
  { v: 212, d: '12月4日', items: [
    '桌面｜左右滑动切换两页，盲盒移到第二页，底部程序坞固定。',
    '外观｜新增全局缩放。系统顶栏可以跟随窗口，也可以自定义颜色。',
    '聊天｜提示词预览先显示三段总览，点开可看明细。减少重复应用相同气泡样式时的重绘。'
  ] },
  { v: 211, d: '12月3日', items: ['界面｜数字框和常用文字框稍微压低，保留原来的圆角。'] },
  { v: 210, d: '12月3日', items: [
    '休眠与设置｜辅助功能可暂停 API 和云端连接。启动时的「正在打开」提示稍往上移。',
    '聊天与美化｜收到输出却没有可显示的正文时会提示。提示词预览的三段可以独立折叠。背景和其他聊天美化保存后才应用。',
    '记忆与总结｜自动整理长记忆和日记、补充心情与线索可按角色开启。聊天总结可以折叠查看，点开后编辑全文，并显示估算 Token 数。',
    '语音与备份｜新增聊天模型听写。备份明细展开后铺开，压缩与清除收进明细，导出说明更短。'
  ] },
  { v: 209, d: '12月3日', items: [
    '设置与备份｜存储明细移到圆环旁，压缩和清除收进明细。修复分区导出的卡片和取消按钮重叠。',
    '聊天｜表情包移到请求回复和加号之间。修复提示词预览无法关闭的问题。'
  ] },
  { v: 208, d: '12月3日', items: [
    '设置界面｜主 API 整理当前连接，图片和语音各自折叠。小手机介绍的标题显示版本号。',
    '备份与搬家｜导出、导入、压缩和清除入口集中在一处。下载是首选，轻量备份保留外观和角色美化。',
    '外观｜可单独导入和导出全局外观。',
    '撤回消息｜撤回自己发的消息时，可以选择角色是否能看到原内容。'
  ] },
  { v: 207, d: '12月2日', items: ['修复部分显示 bug｜修复聊天底部偶发露出的角色选择窗，优化 iPhone Safari 弹出键盘时的资料编辑布局。','启动反馈｜打开小手机时，脚本下载和本地数据读取可以同时开始。桌面出现后，点图标会显示「正在打开」，准备好后进入选中的应用。','修改资料｜键盘弹出后，可滚动中间的表单。标题、取消和保存留在框内。','更新提醒｜「拒收TD」退订通知。「知道了」确认本版。「关闭」会在下次打开时再提醒。已进入应用时，通知会等回到桌面再弹。'] },
  { v: 205, d: '12月2日', items: ['侧滑关闭弹窗时走取消或关闭，剧情存档编辑先退回列表。', '停在聊天室切到后台后可触发主动消息，查看聊天不会重算间隔。'] },
  { v: 204, d: '12月2日', items: ['应用、子页与弹窗统一逐层返回。', '语音和视频通话侧滑收起，保留状态栏入口或视频浮窗。'] },
  { v: 203, d: '12月2日', items: ['Chat 内支持按页面层级返回，从角色设置回到对话、聊天列表和桌面。', '「见面」加上 Live2D 页签，模型功能待开发。'] },
  { v: 202, d: '12月2日', items: ['桌面沙漏「见面」开放草稿，包含相机头像叠加与 StackChan 设备页。实体配对暂未开放。'] },
  { v: 201, d: '12月2日', items: ['私聊恢复按分隔符分条，HTML 和表情包去掉外框。', '主 API 整理语音识别和测试入口，新增可选的副识图模型。', '主动消息遇到临时连接问题会补试，报错会标明来源。'] },
  { v: 200, d: '12月2日', items: ['私聊试跑更口语的接话、主动分享和回复长度规则。', '世界书可以随当前模型匹配，拓展栏简化展开和批量关联。'] },
  { v: 199, d: '12月1日', items: ['新增外链分享卡片、网页读取工具和聊天内互动网页。', '日记可以导出长图，备份支持分区导出。', '安卓系统分享入口开始内测。'] },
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
