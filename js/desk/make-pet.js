(function () {
  const origin = { tail: [23,21], leftLeg: [12,23], rightLeg: [19,23], leftArm: [9,19], rightArm: [22,19],
    outfit: [0,0], head: [0,0], ears: [0,0], eyes: [0,0], hair: [0,0] };
  const labels = ['尾巴','左腿','右腿','左手','右手','衣服','脸','耳朵','眼睛','头发'];
  const defaults = { species:'human', skin:'#f5c7a8', earColor:'', hairstyle:'crop', hair:'#59435f', eyeStyle:'spark', eyes:'#5468a1', clothes:'overalls', outfit:'#92afe0', mouth:'show', blush:'light', accessory:'none', accessoryColor:'#e999b7', shoes:'#5a5676', motion:'1', layers:{} };
  const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  const png = value => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value || '');
  const coord = value => Math.max(-32, Math.min(32, Number(value) || 0));

  window.dollSprite = function (design) {
    const d = { ...defaults, ...design };
    const skin = hex(d.skin, defaults.skin), hair = hex(d.hair, defaults.hair);
    const iris = hex(d.eyes, defaults.eyes), fabric = hex(d.outfit, defaults.outfit);
    const ear = hex(d.earColor, hair);
    const ink = '#45394e', boot = hex(d.shoes, defaults.shoes), white = '#fff5ed';
    const r = (x,y,w,h,c) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
    const path = (shape,c) => '<path d="'+shape+'" fill="'+c+'"/>';
    function part(key, css, shape, attrs = '') {
      const image = d.layers?.[key], [x,y] = origin[key];
      const art = png(image?.src) ? '<image href="'+image.src+'" x="'+coord(image.x)+'" y="'+coord(image.y)+'" width="32" height="32" style="image-rendering:pixelated"/>' : shape;
      return '<g class="doll-'+key+' '+css+'" style="--pivot:'+x+'px '+y+'px" '+attrs+'>'+art+'</g>';
    }
    const arm = (key, x, side) => {
      const [px,py] = origin[key];
      return part(key, 'pet-arm', r(x,18,4,5,fabric)+r(x,23,4,3,skin), 'data-side="'+side+'" data-px="'+px+'" data-py="'+py+'"');
    };
    const leg = (key,x) => part(key,'pet-leg',r(x,24,5,5,d.clothes === 'overalls' ? fabric : skin)+r(x-1,28,6,3,boot));
    const ears = d.species === 'cat'
      ? r(7,3,2,8,ear)+r(9,1,2,7,ear)+r(11,4,2,5,ear)+r(23,3,2,8,ear)+r(21,1,2,7,ear)+r(19,4,2,5,ear)+r(9,4,2,3,'#eb9fb2')+r(21,4,2,3,'#eb9fb2')
      : d.species === 'bunny' ? r(8,0,5,10,ear)+r(19,0,5,10,ear)+r(9,1,2,6,'#ee9faa')+r(20,1,2,6,'#ee9faa')
      : d.species === 'fox' ? path('M6 11V2H9V4H12V9H20V4H23V2H26V11Z',ear)+r(8,5,2,5,white)+r(22,5,2,5,white)
      : d.species === 'bear' ? r(6,4,6,6,ear)+r(20,4,6,6,ear)+r(8,6,2,2,'#eb9fb2')+r(22,6,2,2,'#eb9fb2')
      : d.species === 'dog' ? r(5,8,4,9,ear)+r(23,8,4,9,ear)
      : '';
    const sideHair = d.hairstyle === 'twintail' ? r(4,9,4,12,hair)+r(24,9,4,12,hair)+r(5,7,3,3,'#eb9fb2')+r(24,7,3,3,'#eb9fb2')
      : d.hairstyle === 'ponytail' ? r(23,4,4,14,hair)+r(21,3,4,3,'#eb9fb2')
      : d.hairstyle === 'bun' ? r(12,0,8,5,hair)+r(18,1,3,3,'#eb9fb2')
      : d.hairstyle === 'wavy' ? r(6,9,3,4,hair)+r(23,9,3,4,hair)+r(5,13,3,4,hair)+r(24,13,3,4,hair)+r(6,17,3,3,hair)+r(23,17,3,3,hair)
      : d.hairstyle === 'spiky' ? r(10,1,3,5,hair)+r(15,0,3,5,hair)+r(20,1,3,5,hair)
      : '';
    const fringe = d.hairstyle === 'none' ? '' : sideHair + (
      path(d.hairstyle === 'long' ? 'M8 6H11V4H22V6H25V19H22V10H18V8H15V10H11V19H8Z'
        : d.hairstyle === 'bob' ? 'M8 6H11V4H22V6H25V15H22V10H11V16H8Z'
        : 'M8 6H11V4H20V5H24V7H25V11H22V9H17V8H15V10H11V12H8Z',hair)+r(12,5,7,1,white));
    const face = path('M10 7H22V9H24V15H22V17H10V15H8V10H10Z',skin)
      + (d.blush === 'none' ? '' : d.blush === 'heavy' ? r(8,13,4,2,'#e88ca0')+r(20,13,4,2,'#e88ca0') : r(9,13,2,1,'#eba2a6')+r(21,13,2,1,'#eba2a6'))
      + (d.species === 'cat' ? r(6,13,3,1,'#c9a0a8')+r(23,13,3,1,'#c9a0a8') : '')
      + (d.mouth === 'hide' ? '' : d.mouth === 'cat' ? r(13,15,1,1,ink)+r(14,16,1,1,ink)+r(15,15,2,1,ink)+r(17,16,1,1,ink)+r(18,15,1,1,ink)
        : d.mouth === 'open' ? r(14,15,4,2,'#a8506b')+r(15,16,2,1,'#eb9fb2') : r(15,15,2,1,ink));
    const eye = x => d.eyeStyle === 'dead' ? r(x,11,3,1,iris)+r(x,12,1,1,iris)
      : d.eyeStyle === 'smile' ? r(x,11,3,1,iris)+r(x,12,1,1,iris)+r(x+2,12,1,1,iris)
      : d.eyeStyle === 'sleepy' ? r(x,12,3,1,iris)+r(x+1,13,1,1,iris)
      : d.eyeStyle === 'heart' ? r(x,11,1,1,'#e56b8c')+r(x+2,11,1,1,'#e56b8c')+r(x,12,3,1,'#e56b8c')+r(x+1,13,1,1,'#e56b8c')
      : d.eyeStyle === 'star' ? r(x+1,10,1,5,'#d98a1f')+r(x-1,12,5,1,'#d98a1f')+r(x+1,12,1,1,'#f6c453')
      : r(x,11,2,d.eyeStyle === 'dot' ? 2 : 3,iris)+r(x+1,11,1,1,white);    const outfit = path(d.clothes === 'dress' ? 'M11 17H21V20H22V23H24V26H8V23H10V20H11Z'
      : 'M11 17H21V19H22V25H10V19H11Z',fabric)
      + (d.clothes === 'overalls' ? r(12,17,2,4,boot)+r(18,17,2,4,boot)+r(14,22,4,2,white)
        : d.clothes === 'hoodie' ? r(13,17,6,2,white)+r(14,21,4,2,white)
        : d.clothes === 'sailor' ? r(11,17,10,3,white)+r(14,20,4,3,'#c94f6d')+r(15,23,2,2,'#c94f6d')
        : d.clothes === 'pajama' ? r(15,17,2,8,white)+r(12,20,1,1,white)+r(19,22,1,1,white)
        : d.clothes === 'sweater' ? r(11,19,10,1,white)+r(11,22,10,1,white)
        : d.clothes === 'suit' ? r(13,17,6,6,white)+r(15,19,2,5,'#c94f6d')
        : r(11,23,10,1,white));
    const decor = hex(d.accessoryColor, defaults.accessoryColor);
    const accessory = d.accessory === 'bow' ? r(20,5,3,3,decor)+r(24,5,3,3,decor)+r(23,6,1,1,white)
      : d.accessory === 'flower' ? r(22,4,3,5,decor)+r(21,5,5,3,decor)+r(23,6,1,1,white)
      : d.accessory === 'star' ? r(24,3,1,5,decor)+r(22,5,5,1,decor)+r(23,8,1,1,decor)+r(25,8,1,1,decor)
      : d.accessory === 'heart' ? r(22,4,2,2,decor)+r(25,4,2,2,decor)+r(22,6,5,2,decor)+r(23,8,3,1,decor)+r(24,9,1,1,decor)
      : d.accessory === 'glasses' ? r(10,10,5,1,decor)+r(17,10,5,1,decor)+r(10,10,1,4,decor)+r(14,10,1,4,decor)+r(17,10,1,4,decor)+r(21,10,1,4,decor)+r(11,13,3,1,decor)+r(18,13,3,1,decor)+r(15,11,2,1,decor)
      : d.accessory === 'halo' ? r(11,1,10,1,decor)+r(10,2,2,1,decor)+r(20,2,2,1,decor)
      : d.accessory === 'ribbon' ? r(7,6,18,2,decor)+r(7,8,2,5,decor)+r(23,8,2,5,decor)
      : '';
    return '<svg class="pet-svg doll-sprite" viewBox="0 0 32 32" aria-hidden="true" shape-rendering="crispEdges">'
      +part('tail','pet-tail',d.species === 'cat' ? path('M21 24H25V20H27V16H30V15H31V21H29V25H25V27H21Z',ear)+r(29,15,2,2,white) : d.species === 'bunny' ? r(23,22,4,4,white) : d.species === 'fox' ? path('M21 23H25V19H29V16H31V24H27V26H21Z',ear)+r(29,16,2,3,white) : d.species === 'bear' ? r(23,23,4,4,ear) : d.species === 'dog' ? path('M21 24H25V20H28V17H30V24H26V26H21Z',ear) : '', 'data-px="23" data-py="21"')
      +leg('leftLeg',10)+leg('rightLeg',17)
      +'<g class="pet-top">'+arm('leftArm',6,-1)+arm('rightArm',22,1)+part('outfit','',outfit)
      +'<g class="doll-head-rig">'+part('head','',face)+part('eyes','pet-eyes',eye(12)+eye(18),'data-cy="12"')+part('hair','',fringe)+part('ears','',ears)+accessory+'</g></g></svg>';
  };

  const q = id => document.getElementById(id);
  const app = q('appMakePet'), form = q('dollForm'), preview = q('dollPreview');
  const library = q('dollLibrary'), libraryList = q('dollLibraryList'), partSelect = q('dollPart'), upload = q('dollUpload');
  const name = q('dollName'), offsetX = q('dollX'), offsetY = q('dollY');
  let draft, selected, uploadToken = 0;
  Object.keys(origin).forEach((key, i) => partSelect.add(new Option(labels[i], key)));

  function draw() {
    preview.style.setProperty('--doll-motion', Math.min(1.35, Math.max(.65, Number(draft.motion) || 1)));
    preview.innerHTML = dollSprite(draft);
  }
  function showPart() {
    const layer = draft.layers[partSelect.value];
    offsetX.value = layer?.x || 0;
    offsetY.value = layer?.y || 0;
    [offsetX, offsetY, q('dollRemove')].forEach(control => { control.disabled = !layer; });
  }
  function load(id) {
    uploadToken++;
    const pet = petCfg.pets.find(p => p.kind === 'doll' && p.id === id);
    selected = pet?.id || '';
    q('dollDelete').disabled = !pet;
    draft = { ...defaults, ...pet?.doll, layers: structuredClone(pet?.doll?.layers || {}) };
    name.value = pet?.name || '';
    Array.from(form.elements).forEach(control => {
      if (Object.hasOwn(defaults, control.name)) control.value = draft[control.name];
    });
    if (!draft.earColor) form.elements.earColor.value = draft.hair;
    libraryList.replaceChildren();
    const saved = petCfg.pets.filter(p => p.kind === 'doll');
    if (!saved.length) {
      const empty = document.createElement('p');
      empty.textContent = '还没有保存的小人';
      libraryList.append(empty);
    }
    saved.forEach(p => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'doll-library-item';
      if (p.id === selected) button.setAttribute('aria-current', 'true');
      const avatar = document.createElement('span');
      avatar.className = 'doll-library-avatar';
      avatar.innerHTML = dollSprite(p.doll).replace('viewBox="0 0 32 32"', 'viewBox="5 0 22 20"');
      const label = document.createElement('span');
      label.textContent = p.name || '未命名';
      button.append(avatar, label);
      button.onclick = () => chooseDoll(p.id);
      libraryList.append(button);
    });
    const character = q('dollCharacter');
    character.replaceChildren(new Option('不绑定', ''));
    charList.filter(c => c && !c.isGroup && !petCfg.pets.some(p => p.kind === 'doll' && p.id !== selected
      && String(p.charId || '') === String(c.id))).forEach(c => {
      character.add(new Option(c.charAlias || c.charName || '未命名', c.id));
    });
    character.value = String(pet?.charId || '');

    showPart();
    draw();
  }
  const tabs = Array.from(q('dollTabs').querySelectorAll('[role=tab]'));
  function selectTab(tab) {
    tabs.forEach(button => {
      const active = button === tab;
      button.setAttribute('aria-selected', active);
      button.tabIndex = active ? 0 : -1;
      q(button.getAttribute('aria-controls')).hidden = !active;
    });
    app.querySelector('.doll-scroll').scrollTop = 0;
  }
  tabs.forEach((tab, index) => {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = event => {
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    };
  });

  q('dockMakePet').onclick = () => { load(selected); app.classList.add('active'); };
  q('backMakePet').onclick = () => { uploadToken++; app.classList.remove('active'); library.open = false; };
  function chooseDoll(id) {
    load(id);
    library.open = false;
    selectTab(tabs[0]);
    library.querySelector('summary').focus();
  }
  q('dollNew').onclick = () => chooseDoll('');
  q('dollRandom').onclick = () => {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const color = list => pick(list);
    Object.assign(draft, {
      species: pick(['human', 'cat', 'bunny', 'fox', 'bear', 'dog']),
      skin: color(['#ffe0c7', '#f5c7a8', '#e8b48f', '#c98d64', '#fff0e6']),
      hairstyle: pick(['crop', 'bob', 'long', 'twintail', 'ponytail', 'bun', 'wavy', 'spiky']),
      hair: color(['#2e2a33', '#59435f', '#8a5a44', '#c9a0b8', '#5f87b8', '#e8c9a0', '#7a9e7e']),
      eyeStyle: pick(['spark', 'dot', 'smile', 'dead', 'sleepy', 'heart', 'star']),
      eyes: color(['#5468a1', '#3a2e3f', '#7a9e7e', '#b87333', '#e07f9c']),
      mouth: pick(['show', 'cat', 'open']),
      blush: pick(['light', 'heavy', 'none']),
      clothes: pick(['overalls', 'hoodie', 'dress', 'sailor', 'pajama', 'sweater', 'suit']),
      outfit: color(['#92afe0', '#e8a9c0', '#a8c8a0', '#f3d9a4', '#b8a9d9', '#5a5676']),
      accessory: pick(['none', 'bow', 'flower', 'star', 'heart', 'glasses', 'halo', 'ribbon']),
      accessoryColor: color(['#e999b7', '#f6d98b', '#8fb6dd', '#c94f6d']),
      shoes: color(['#5a5676', '#45394e', '#c94f6d', '#8a5a44', '#ffffff']),
      earColor: color(['#2e2a33', '#59435f', '#e8a9c0', '#ffffff', '#d98a4a'])
    });
    Array.from(form.elements).forEach(control => {
      if (Object.hasOwn(defaults, control.name)) control.value = draft[control.name];
    });
    draw();
  };
  app.addEventListener('click', event => {
    if (library.open && !library.contains(event.target)) library.open = false;
  });
  app.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !library.open) return;
    library.open = false;
    library.querySelector('summary').focus();
  });
  form.oninput = event => {
    if (!Object.hasOwn(defaults, event.target.name)) return;
    draft[event.target.name] = event.target.value;
    draw();
  };
  app.addEventListener('click', event => {
    if (library.open && !library.contains(event.target)) library.open = false;
  });
  app.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !library.open) return;
    library.open = false;
    library.querySelector('summary').focus();
  });
  form.oninput = event => {
    if (!Object.hasOwn(defaults, event.target.name)) return;
    draft[event.target.name] = event.target.value;
    draw();
  };
  q('dollActions').onchange = event => { preview.dataset.action = event.target.value; };
  partSelect.onchange = showPart;
  function movePart() {
    const layer = draft.layers[partSelect.value];
    if (!layer) return;
    layer.x = coord(offsetX.value);
    layer.y = coord(offsetY.value);
    draw();
  }
  offsetX.oninput = offsetY.oninput = movePart;
  q('dollRemove').onclick = () => { uploadToken++; delete draft.layers[partSelect.value]; showPart(); draw(); };
  upload.onchange = async () => {
    const file = upload.files[0], key = partSelect.value, token = ++uploadToken;
    upload.value = '';
    if (!file) return;
    if (file.type !== 'image/png' || file.size > 4 * 1024 * 1024) {
      showToast('请选择 4 MB 以内的透明 PNG。','error');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const scale = Math.min(1,32 / Math.max(bitmap.width,bitmap.height));
      const w = Math.max(1,Math.round(bitmap.width * scale)), h = Math.max(1,Math.round(bitmap.height * scale));
      ctx.drawImage(bitmap,Math.floor((32-w)/2),Math.floor((32-h)/2),w,h);
      bitmap.close();
      if (token !== uploadToken) return;
      draft.layers[key] = { src:canvas.toDataURL(), x:0, y:0 };
      showPart();
      draw();
    } catch (_) {
      if (token === uploadToken) showToast('这张 PNG 读不出来，请换一张。','error');
    }
  };
  function save() {
    const title = name.value.trim();
    if (!title) { selectTab(tabs[0]); name.focus(); showToast('先给小人起个名字。','error'); return; }
    const pet = petCfg.pets.find(p => p.id === selected);
    const entry = { ...pet, id:pet?.id || 'doll-'+(crypto.randomUUID?.() || Date.now().toString(36)), name:title, charId:q('dollCharacter').value, kind:'doll', doll:draft, out:!!pet?.out };
    if (pet) Object.assign(pet, entry);
    else petCfg.pets.push(entry);
    savePetCfg();
    petSyncAll();
    load(entry.id);
    showToast('小人已保存。');
  }
  form.onsubmit = event => { event.preventDefault(); save(); };
  q('dollDelete').onclick = () => {
    const pet = petCfg.pets.find(p => p.kind === 'doll' && p.id === selected);
    if (!pet) return;
    openConfirm('删除「' + pet.name + '」吗？', () => {
      const index = petCfg.pets.indexOf(pet);
      if (index === -1) return;
      petCfg.pets.splice(index, 1);
      savePetCfg();
      petSyncAll();
      load('');
      selectTab(tabs[0]);
      showToast('小人已删除。');
    });
  };
})();
