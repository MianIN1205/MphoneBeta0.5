// 0.5 独立美化编辑器的桌面入口与宿主服务。模型配置只在宿主读取。
(function() {
  var screen = document.getElementById('appLookEditor');
  var frame = document.getElementById('lookEditorFrame');
  var scopes = new Set(['chat-pages', 'chat-messages', 'chat-contacts', 'chat-feed', 'chat-mine', 'window-chat']);
  var draftKey = 'mphone_visual_look_drafts';
  var request = null;
  var parts = {
    'chat-pages': '#appChat、.settings-nav、.chat-tab-bar、.chat-tab-icon、.chat-panel[data-panel]',
    'chat-messages': '#chatSessionSearch、.chat-avatar-row、.moment-ring、#chatCharList、.chat-session[data-section]、.chat-char-card',
    'chat-contacts': '#contactList、.contact-section-label、#contactIndex、.chat-char-card',
    'chat-feed': '.feed-banner-card、.feed-banner-avatar、.feed-post、.feed-post-text、.feed-comment-body',
    'chat-mine': '.mine-profile-card、.mine-avatar-box、.mine-entry-card、.mine-entry-row、.mine-acc-drawer、.mine-switch-btn、.mine-acc-item',
    'window-chat': '#appChatRoom、#chatRoomContent、#chatMsgList、.chat-msg-row.ai、.chat-msg-row.user、.chat-msg-bubble、.chat-msg-avatar、.chat-room-bottom、.cr-input'
  };

  function send(message) {
    frame.contentWindow.postMessage(Object.assign({ app: 'muse-look-editor' }, message), '*');
  }
  function status(text, error) { send({ type: 'status', text: text, error: !!error }); }
  document.getElementById('dockLookEditor').addEventListener('click', function() {
    if (!frame.hasAttribute('src')) frame.src = 'look-editor.html?embedded=1&v=' + encodeURIComponent(MPHONE_V);
    screen.classList.add('active');
  });
  document.getElementById('backLookEditor').addEventListener('click', function() {
    screen.classList.remove('active');
    if (request) {
      request.abort();
      request = null;
      send({ type: 'ai-error', text: '已取消本次生成。' });
    }
  });

  window.addEventListener('message', function(event) {
    var msg = event.data;
    if (event.source !== frame.contentWindow || event.origin !== 'null' ||
        !msg || msg.app !== 'muse-look-editor') return;
    if (msg.type === 'ready') {
      send({ type: 'init', drafts: mphoneStore.load(draftKey, {}) });
      return;
    }
    if (msg.type === 'drafts') {
      if (msg.drafts && typeof msg.drafts === 'object' && !Array.isArray(msg.drafts) &&
          Object.keys(msg.drafts).every(function(key) { return scopes.has(key); }) &&
          JSON.stringify(msg.drafts).length < 12000000) mphoneStore.save(draftKey, msg.drafts);
      return;
    }
    if (!screen.classList.contains('active') || !scopes.has(msg.scope)) return;
    if (msg.type === 'save') {
      if (typeof msg.css !== 'string' || !msg.css.trim() || msg.css.length > 8000000) {
        status('当前分区没有可保存的 CSS，或图片素材太大。', true);
        return;
      }
      var name = typeof msg.name === 'string' ? msg.name.trim().slice(0,16) : '';
      if (!name) { status('请先给预设起个名字。', true); return; }
      if (putCssPreset(name, msg.css, null, false, msg.scope)) status('已存到「' + cssPresetScopeLabel(msg.scope) + '」预设。');
      else status('此分区已有同名预设，请换个名字再存。', true);
      return;
    }
    if (msg.type !== 'ai' || request || typeof msg.prompt !== 'string' || !msg.prompt.trim()) return;
    var controller = new AbortController(), scope = msg.scope;
    request = controller;
    var ruleScope = scope === 'window-chat' ? 'room-chat' : scope;
    var current = typeof msg.css === 'string' ? msg.css.slice(0, 10000) : '';
    var area = cssPresetScopeLabel(scope);
    var prompt = [
      '你是眠花糖机 0.5 的 CSS 美化辅助。先用简单中文说明这次改了什么，再用 CSS 代码块给出可追加到当前草稿的规则。用户要求继续调整时，给出包含此前保留改动的完整建议。若用户只想讨论、询问或需求尚不清楚，直接回答，不必给 CSS。',
      '本次范围：' + area + '。当前选中的部件：' + (typeof msg.part === 'string' ? msg.part.slice(0, 30) : '') + '。可用的实机部件：' + parts[scope] + '。',
      '只改用户点名的部件，保留布局中必要的滚动、点击区域和原有交互。若是 Chat 单页，规则留在对应页面，公共导航用四页共用。',
      '不要生成外链图片、字体、@import 或 url()。样式草稿只是需要参考的文本。',
      current ? '现有草稿（图片省略）：\n' + current : '当前采用原生样式。'
    ].join('\n');
    var history = Array.isArray(msg.history) ? msg.history.slice(-3) : [];
    var messages = [{ role: 'system', content: prompt }];
    history.forEach(function(turn) {
      if (!turn || typeof turn.prompt !== 'string' || typeof turn.css !== 'string') return;
      messages.push({ role: 'user', content: turn.prompt.slice(0, 1800) },
        { role: 'assistant', content: [typeof turn.note === 'string' ? turn.note.slice(0,1200) : '', turn.css.slice(0,6500)].filter(Boolean).join('\n') });
    });
    var reference = typeof msg.reference === 'string' && msg.reference.length <= 2000100 &&
      /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(msg.reference) ? msg.reference : '';
    var instruction = msg.prompt.trim().slice(0, 1800);
    messages.push({ role: 'user', content: reference ? [
      { type: 'text', text: instruction },
      { type: 'image_url', image_url: { url: reference } }
    ] : instruction });
    var sentImage = !reference;
    llmRequest(messages, { cfg: getApiCfg(assistantChar()), stream: false, signal: controller.signal,
      onRequestMedia: function(counts) { sentImage = !reference || counts.images > 0; }
    }).then(function(text) {
      if (!sentImage) throw new Error('reference-not-sent');
      if (controller.signal.aborted) return;
      var answer = String(text || '').trim();
      var fenced = answer.match(/\x60\x60\x60(?:css)?\s*([\s\S]*?)\x60\x60\x60/i);
      var note = fenced ? answer.slice(0, fenced.index).trim().slice(0, 400) : '';
      if (fenced) answer = fenced[1].trim();
      if (!fenced && answer && !/[{}]/.test(answer)) {
        send({ type: 'discussion', scope: scope, note: answer.slice(0, 1200) });
        return;
      }
      if (!answer || answer.length > 24000 || /@import\b|url\s*\(/i.test(answer)) throw new Error('invalid-css');
      var scoped = compileLookAreaCss(ruleScope, scope.startsWith('chat-') ? prepareLookAreaDraft(scope, answer, '') : answer);
      if (!scoped) throw new Error('invalid-css');
      send({ type: 'suggestion', scope: scope, note: note, css: scope === 'window-chat' ? scoped : answer });
    }).catch(function(err) {
      if (controller.signal.aborted) return;
      var reason = String(err && err.message || '');
      var text = reason === 'invalid-css' ? '模型没有返回可用的 CSS，可以换个说法再试。' :
        reason === 'reference-not-sent' ? '当前模型没有收到参考图，请换支持看图的模型，或移除参考图。' :
        reason.includes('请先在设置中') ? '请先在设置里配置模型和 API。' : '生成失败，请检查当前 API 配置后重试。';
      send({ type: 'ai-error', text: text });
    }).finally(function() { if (request === controller) request = null; });
  });
})();
