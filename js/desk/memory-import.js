// 旧记忆先生成可编辑草稿，用户确认后才写进当前角色。
(function() {
  var overlay = document.getElementById('memPasteOverlay');
  var source = document.getElementById('memPasteText');
  var results = document.getElementById('memPasteList');
  var split = document.getElementById('memPasteSplit');
  var ai = document.getElementById('memPasteAI');
  var save = document.getElementById('memPasteSave');
  var progress = document.getElementById('memPasteProgress');
  var types = { long: '长期', precious: '珍贵', short: '短期', tl: '时间线' };
  var batch = null;

  function close() {
    if (batch && batch.ctrl) batch.ctrl.abort();
    batch = null;
    overlay.classList.remove('open');
  }

  function sync() {
    save.disabled = !batch || batch.busy || !batch.rows.some(function(row) { return row.selected && row.text.trim(); });
  }

  function paint(rows) {
    batch.rows = rows;
    results.textContent = '';
    rows.forEach(function(row, index) {
      var item = document.createElement('div');
      item.className = 'mem-paste-item';
      var pick = document.createElement('input');
      pick.type = 'checkbox';
      pick.checked = row.selected;
      pick.setAttribute('aria-label', '加入第 ' + (index + 1) + ' 条记忆');
      pick.addEventListener('change', function() { row.selected = pick.checked; sync(); });
      var category = document.createElement('select');
      category.setAttribute('aria-label', '第 ' + (index + 1) + ' 条记忆类型');
      Object.keys(types).forEach(function(key) {
        var opt = document.createElement('option');
        opt.value = key; opt.textContent = types[key];
        category.appendChild(opt);
      });
      category.value = row.type;
      category.addEventListener('change', function() { row.type = category.value; });
      var input = document.createElement('textarea');
      input.value = row.text;
      input.rows = 2;
      input.setAttribute('aria-label', '第 ' + (index + 1) + ' 条记忆正文');
      input.addEventListener('input', function() { row.text = input.value; sync(); });
      item.appendChild(pick);
      item.appendChild(category);
      item.appendChild(input);
      var clues = [row.when, row.emo].concat(row.cues || []).filter(Boolean);
      if (clues.length) {
        var label = document.createElement('small');
        label.textContent = clues.join(' · ');
        item.appendChild(label);
      }
      results.appendChild(item);
    });
    sync();
  }

  function inputText() {
    var text = source.value.trim();
    if (!text) shakeEl(source);
    return text;
  }

  function makeRow(entry) {
    var kind = entry.type;
    if (!Object.prototype.hasOwnProperty.call(types, kind)) kind = 'long';
    var when = String(entry.when || '').trim();
    return {
      text: String(entry.text || '').trim(),
      type: kind,
      when: memParseDate(when) ? when : '',
      emo: memNormEmo(entry.emo),
      cues: memNormCues(entry.cues),
      selected: true
    };
  }

  document.getElementById('memPasteBtn').addEventListener('click', function() {
    var char = memCharById(memLibChar);
    if (!char) return;
    batch = { charId: char.id, rows: [], busy: false };
    source.value = '';
    source.readOnly = false;
    progress.textContent = '';
    ai.disabled = false;
    split.disabled = false;
    ai.textContent = '让模型整理';
    paint([]);
    overlay.classList.add('open');
  });
  document.getElementById('memPasteCancel').addEventListener('click', close);
  closeOnBackdrop(overlay, close);

  function chunksOf(text) {
    var chunks = [], offset = 0;
    while (offset < text.length) {
      var part = memOrganizeChunk(text, offset);
      if (part.text) chunks.push(part.text);
      offset = part.end;
    }
    return chunks;
  }
  source.addEventListener('input', function() {
    if (!batch || batch.busy) return;
    batch.source = '';
    batch.next = 0;
    var count = chunksOf(source.value.trim()).length;
    ai.disabled = false;
    ai.textContent = count > 1 ? '分 ' + count + ' 段整理' : '让模型整理';
    progress.textContent = count > 1 ? '模型最多调用 ' + count + ' 次，可随时取消。' : '';
    paint([]);
  });

  split.addEventListener('click', function() {
    var text = inputText();
    if (!text) return;
    var lines = text.split(/\n+/).map(function(line) { return line.replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, '').trim(); }).filter(Boolean);
    if (lines.length > 80) { showToast('请分批整理，每次最多 80 行', 'plain'); return; }
    batch.source = '';
    batch.next = 0;
    ai.disabled = false;
    ai.textContent = '让模型整理';
    progress.textContent = '';
    paint(lines.map(function(line) { return makeRow({ text: line, type: 'long' }); }));
  });

  ai.addEventListener('click', async function() {
    var text = inputText(), run = batch;
    if (!text || !run || run.busy) return;
    var char = memCharById(run.charId), cfg = getApiCfg(char);
    if (!cfg.url || !cfg.key || !cfg.model) { showToast('请先配置模型，或选「按原文分行」', 'plain'); return; }
    if (run.source !== text) { run.source = text; run.next = 0; paint([]); }
    var chunks = chunksOf(text);
    if (run.next >= chunks.length) return;
    run.ctrl = new AbortController();
    run.busy = true;
    source.readOnly = ai.disabled = split.disabled = save.disabled = true;
    try {
      while (run.next < chunks.length) {
        ai.textContent = '整理中…';
        progress.textContent = '正在整理第 ' + (run.next + 1) + ' / ' + chunks.length + ' 段';
        var result = await memOrganizeText(char, chunks[run.next], run.ctrl.signal);
        if (batch !== run || run.ctrl.signal.aborted) return;
        run.next++;
        paint(run.rows.concat(result.map(makeRow)));
      }
      progress.textContent = '已整理 ' + chunks.length + ' 段 · 得到 ' + run.rows.length + ' 条';
    } catch (err) {
      if (batch === run) progress.textContent = '整理停在第 ' + (run.next + 1) + ' 段：' + err.message;
    } finally {
      if (batch === run) {
        run.busy = false;
        source.readOnly = split.disabled = false;
        ai.disabled = run.next >= chunks.length;
        ai.textContent = ai.disabled ? '已整理' : run.next ? '继续整理' : '让模型整理';
        sync();
      }
    }
  });

  save.addEventListener('click', function() {
    if (!batch || batch.busy) return;
    var char = memCharById(batch.charId);
    if (!char) { close(); return; }
    var chosen = batch.rows.filter(function(row) { return row.selected && row.text.trim(); });
    if (!chosen.length) return;
    var tooLong = chosen.findIndex(function(row) { return row.text.trim().length > memTextMax(row.type); });
    if (tooLong !== -1) { showToast('有记忆太长，请分成几条再加入', 'error'); return; }
    chosen.forEach(function(row) {
      memAdd(char, {
        type: row.type === 'tl' ? 'long' : row.type,
        text: row.text, source: 'user', tl: row.type === 'tl', when: row.when, emo: row.emo, cues: row.cues,
        noMilestone: true, preserveDuplicateTime: true, exactOnly: true, deferSave: true
      });
    });
    saveMemStore();
    close();
    if (memLibChar === char.id) renderMemLib();
    showToast('✓ 已处理 ' + chosen.length + ' 条记忆', 'success');
  });
})();
