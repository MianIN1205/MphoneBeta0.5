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
  { v: 274, d: "12月27日", items: [
    "消息时间｜延迟显示的回复优先沿用收到正文的时间，跨分钟的连续回复分开显示时间。",
    "主动消息｜到预计时间和切回前台时补查，记录收包时间。网页被系统暂停时仍可能延迟。"
  ] },
  { v: 273, d: "12月22日", items: [
    "私聊动描｜调整默认提示词，鼓励结合当前场景和情绪，减少重复动作。未指定次数时，可以只说话。",
    "角色设置｜线上动作描写的内容要求留空时，可直接查看默认提示词。灰字随每轮次数调整，已有自定义内容不变。"
  ] },
  { v: 272, d: "12月22日", items: [
    "主动消息｜开启保活时，音频播放进度可辅助检查到期消息。后台音频暂停会尝试恢复一次，系统冻结网页时仍可能延迟。",
    "主动消息记录｜可查看近期检查时间、保活状态和到期暂缓原因。",
    "流式回复｜部分兼容接口发出正常结束标记后仍保持连接，现在可及时收尾并显示回复。"
  ] },
  { v: 271, d: "12月22日", items: [
    "本地附件库｜在设置 → 辅助功能 → 存储明细中手动启用，相同图片、表情包和音频共用原件。请先保存完整备份并关闭其他窗口，迁移期间保持页面打开。旧版无法直接读取附件库。",
    "语音与聊天｜首次播放时加载波形，长按菜单的翻译移到最后。"
  ] },
  { v: 270, d: "12月21日", items: [
    "主动消息｜列表显示正在输入，角色设置可查看最近一次生成记录。仅返回状态标记时，5 分钟后最多补试一次，可能额外调用文字 API。",
    "存储明细｜可按会话和附件类型查看用量，估算重复附件大小。优化本地完整备份的内存使用，原有数据保持不变。"
  ] },
  { v: 269, d: "12月21日", items: [
    "回复时间｜按本机最后收到正文的时间记录，减少流式连接延迟结束造成的时间偏差。",
    "后台消息｜切到后台时直接显示已收到的整组回复，并尽快保存。修复部分群聊主动消息漏通知的问题。系统冻结网页时仍可能延迟。"
  ] },
  { v: 268, d: "12月20日", items: [
    "NovelAI｜聊天与剧情同轮转写英文标签，默认不增加文字请求。缺少标签时保留文字图，可在生图详情里手动编辑或优化。",
    "生图详情｜新图记录画面提示词来源。长按进入详情后，可把当前图或选中的旧图添加到外貌参考候选。"
  ] },
  { v: 267, d: "12月20日", items: [
    "联想测试｜在记忆库打开角色，输入一句话查看本地联想结果。不会发送消息或调用模型。",
    "请求体检｜聊天提示词 → 最近请求 → 体检，可核对组装和发送的文字、查看各类内容的用量估算。记忆诊断也会显示因预算舍弃的条数。",
    "生图详情｜点历史缩略图查看该版保存的提示词和参数，展开差异与当前图对照。预览和恢复均不消耗生图额度。"
  ] },
  { v: 266, d: "12月19日", items: [
    "记忆联想｜聊天时可沿具体线索再找回一条相关经历，优先考虑近七天的相关事件。",
    "联想词｜记下新经历或整理旧记忆时，可同时记录口语近义说法。部分常见表达也能匹配旧记忆。",
    "记忆诊断｜在聊天提示词的「记忆诊断」里查看相近表达和联想路径。实际召回效果待真机验证。"
  ] },
  { v: 264, d: "12月19日", items: [
    "翻译｜只显示随原文返回的译文。漏译时长按角色文字消息点「翻译」，会单独请求一次。",
    "私聊分句｜长消息按停顿拆分，常见颜文字跟随上句，双语句数不一致时保留整段。",
    "提示词｜私聊回复说明移到聊天记录前，照片规则分开标注外貌和穿搭。实际模型表现待验证。"
  ] },
  { v: 263, d: "12月18日", items: [
    "角色语言｜动态、评论、通话和日记等跟随角色语言。群聊优先用成员自己的语言，旁白保留简中。",
    "气泡翻译｜私聊和群聊可在原文下直接看简中译文。在聊天设置里切换「外语气泡附加翻译」。",
    "翻译请求｜优先随原文生成译文，分开保存。缺译时点「翻译」会单独请求一次。"
  ] },
  { v: 259, d: "12月17日", items: [
    "聊天＋ → 提示词，查看本页最近三轮的请求顺序、记忆和输出，刷新清空。",
    "可搜索文字、查看世界书深度与重复正文，也可按当前设置重新预览。"
  ] },
  { v: 257, d: "12月16日", items: [
    "私聊过滤单独出现的输入、已读和等待标记，保留正常对话。",
    "主动消息区分双方发言，结合实际间隔理解之前的动作和场景。"
  ] },
  { v: 256, d: "12月16日", items: [
    "设置 → 辅助功能 → 回复显示，私聊和剧情可选自动、流式、非流。只改变显示节奏。",
    "旧文件按需读取，区分附件来源和本轮提问。可引用具体消息回看文件。"
  ] },
  { v: 255, d: "12月16日", items: [
    "修复部分设备生图详情空白、生成图片时报回复失败的问题。",
    "单聊可直接请角色重看之前发的图片。开启识图后，回看原图可能消耗图片额度。",
    "改进旧记录和截图来源提示，当前聊天角色的桌宠收起未读信封。"
  ] },
  { v: 254, d: "12月16日", items: [
    "聊天生图｜生成时显示进度，图片下方可重绘、切换预设并找回旧版。",
    "外貌参考｜角色扩展和我的资料可设置参考图，NovelAI 4.5 启用图片参考可能另收费。",
    "提示词｜支持本地整理画师串、从人设生成三种外貌格式。聊天动描使用简体中文。"
  ] },
  { v: 253, d: "12月15日", items: [
    "历史重生成｜从旧消息重新生成时，如果失败、取消或有新消息到达，会保留原来的聊天记录。",
    "记忆与摘要｜重新生成成功后，撤回被替换回复中可追踪的自动改动，清理受影响的自动摘要，保留手动编辑。"
  ] },
  { v: 252, d: "12月15日", items: [
    "回复版本｜新回复重新生成或切回旧版本时，记忆、补充人设和待关心事项随版本切换。保留手动改过的记忆。",
    "记忆来源｜转发和通话记录不再当成你的原话来更正偏好。共享记忆库遇到同名时，请在连接设置里区分名称。",
    "聊天体验｜改善重复开头、通话后的接话和双语分段。含图转发也能按文字搜索。",
    "相册收藏｜长按收藏整组照片。相册删图只移除所选一张，保留其他图片和收藏文字。",
    "捏崽与指南｜移除捏崽的开发提示，更新小梦对私聊和群聊功能的说明。"
  ] },
  { v: 251, d: "12月15日", items: [
    "聊天记录｜多选转发合成一张卡片，点开查看图文。收藏保留整组图片，长截图按组排列。",
    "消息分段｜改善行内双竖线分段和多段外语回复中原文、译文混排的问题。",
    "通话记录｜挂断后自动保存的通话不再算作你新发的待回复消息。",
    "模型兼容｜保留自定义思维链，按模型名称决定是否附加思考参数，遇到思考参数错误不再自动重发。"
  ] },
  { v: 250, d: "12月13日", items: [
    "记忆库｜角色首页换成双列横卡。进入角色后，可按共同经历、偏好、约定等七个分区筛选，也能在编辑时纠正分类。",
    "记忆细节｜展开卡片可查看回想次数和有相同线索的记忆。编辑时可以区分当时的线索与日后可能触发回忆的联想词。",
    "沟通节奏｜私聊中能区分最近连续发了几条长短消息，以及说话篇幅的变化。"
  ] },
  { v: 249, d: "12月13日", items: [
    "记忆｜预览不再增加热度，旧计数退出排序。角色可根据你的原话更正长期偏好，记忆库可查看更正前的内容。",
    "角色日常｜参考前三天的安排和未完的小事，私聊和群聊按角色时区区分计划和经历。"
  ] },
  { v: 248, d: "12月13日", items: [
    "聊天记录｜切换回复版本保留编辑，重新生成时刷新也能找回原回复。",
    "主动消息｜记住连续主动联系的次数，收到新消息后跳过过期回复。",
    "语音和生图｜重试保留语音转写编号，撤回照片后跳过排队任务。"
  ] },
  { v: 247, d: "12月13日", items: [
    "剧情正则｜在剧情窗口点预设，导入或编写规则，预览后按角色或预设应用。",
    "生图详情｜长按角色照片查看提示词、修改并重绘。生图设置可开启自动优化，每张额外调用一次主 API。",
    "语音与工具｜随原音附上已有转写，减少闲聊时误用内置工具，调整内置世界书条目顺序。"
  ] },
  { v: 246, d: "12月13日", items: [
    "捏崽｜新增狐狐、熊熊、狗狗和多种发型、眼型与服饰，耳朵可单独调色。",
    "慢信｜等待回信时，角色名字按原样显示。"
  ] },
  { v: 243, d: "12月11日", items: [
    "动态翻译｜新生成的外语动态和评论会随正文附带中文译文，旧内容可以手动翻译，译文可收起。",
    "动态接话｜回复熟人 NPC 后，即使角色本人先发言，NPC 也仍可以接这条留言。"
  ] },
  { v: 242, d: "12月8日", items: [
    "美化编辑器｜消息页按部件显示控件。列表可贴边、圆角归零，搜索框和此刻头像也能细调。",
    "素材和预览｜按部件上传本地图或替换成 HTTPS 图片。手机上可把预览缩成可拖动的小窗，边改边看。",
    "AI 辅助｜支持参考图和多轮修改，建议可先预览，再自行加入草稿。"
  ] },
  { v: 241, d: "12月7日", items: [
    "美化编辑器｜桌面第二页新增入口。可预览并编辑 Chat 四页和聊天室的样式、布局与图片素材，按分区保存预设。",
    "AI 美化辅助｜使用 MianIN 配置的模型生成 CSS 建议。预览建议后，可自行加入编辑草稿。",
    "捏崽｜桌面第二页开放捏崽。预览下方可切换基础、外貌、服饰、素材和动作。支持一对一绑定角色、分部位上传透明 PNG，以及保存和删除小人。右上角可按头像和名字挑选已保存的小人。"
  ] },
  { v: 240, d: "12月7日", items: [
    "桌面编辑｜长按进入后可以左右滑动或点圆点翻页。格位改成浅色无描边底板，小组件背后按占用范围显示整块底板。",
    "桌面短屏｜按浏览器内的实际桌面空间收紧行距和图标，分页圆点改为灰紫色。",
    "Chat 搜索｜字号调小，搜索框提示文字、输入文字和图标颜色调淡。",
  ] },
  { v: 239, d: "12月7日", items: [
    "桌面｜两页跟手平移，拖动时能同时看到交接处。盲盒和捏崽移到第二页前两格。手机点击不再闪蓝底。",
    "Chat 搜索｜点放大镜查聊天记录，点结果跳到那条消息，点叉号回到会话列表。搜索框位于「此刻」头像下方。",
    "Chat 美化｜四页可分别美化，放大后能切页并对照原样。支持恢复默认和撤销。MianIN 增加上手示例、交替配色和图片素材说明。",
    "美化预设｜全局、聊天、剧情、Chat 四页共用和各单页分开显示，同名主题可分区保存，导入后载入对应编辑框。",
    "此刻｜头像支持贴合边缘的自定义框，更新光圈画在框外。隐藏聊天后同步隐藏头像。",
    "动态｜默认勾选已开启对话的角色。发布时可选让角色熟人或随机 NPC 评论。"
  ] },
  { v: 238, d: '12月6日', items: [
    "桌面｜新增第二页，盲盒和捏崽居中。捏崽暂未开放。调整边框和全屏的桌面间距，两页切换时对齐。",
    "胶囊｜顶部预留一行标题，默认留空。写上标题才显示，两颗胶囊的位置保持稳定。"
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
