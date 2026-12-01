// ---------------------------------------------------------------- interface
function buildDistricts(W) {
  const cf = cathedralFrame(), cl = cloisterFrame();
  const at = (fr, x, y, z) => { const p = fr.pt(x, y, z); return [p.x, p.y, p.z]; };
  const a = W.spireEndAngle + 1.25;
  const mid = (fr, x, z) => [fr.wx(x, z), fr.wz(x, z)];
  return [
    { id: 'bridge', name: 'The Pale Causeway', sub: 'where the pilgrim road begins', theme: 'bridge', pos: SPAWN.pos, yaw: 0, pitch: SPAWN.pitch, mark: [0, 330] },
    { id: 'gate', name: 'The Vigil Gate', sub: 'it was opened from within', theme: 'gate', pos: [1.6, 0.02, 136], yaw: 0.08, pitch: 0.2, mark: [0, 108] },
    { id: 'ward', name: 'The Sootmarket Ward', sub: 'the town inside the walls', theme: 'ward', pos: [3.5, 0.03, 78], yaw: 0.2, pitch: 0.04, mark: [0, 52] },
    { id: 'graveyard', name: "The Keepers' Rest", sub: 'someone still tends one light', theme: 'ward', pos: [49, 0.05, 32.5], yaw: -0.82, pitch: -0.02, mark: [58, 10] },
    { id: 'cathedral', name: 'Cathedral of the Last Flame', sub: 'raised to face the dying sun', theme: 'cathedral', pos: at(cf, 0, 0.06, 9), yaw: SITE.cathedral.yaw, pitch: 0.3, mark: mid(cf, 0, -42) },
    { id: 'cloister', name: 'Cloister of the Quiet Keepers', sub: 'the garden turned to stone', theme: 'cloister', pos: at(cl, 12.6, 0.06, 12.4), yaw: SITE.cathedral.yaw + 0.82, pitch: 0.02, mark: mid(cl, 0, 0) },
    { id: 'cistern', name: 'The Drowned Cistern', sub: 'the aqueduct still weeps into it', theme: 'cistern', pos: [-101, -10.1, -48.2], yaw: 0.34, pitch: 0.0, mark: [SITE.cistern.x, SITE.cistern.z] },
    { id: 'aqueduct', name: 'The Weeping Aqueduct', sub: 'water carried across the sky', theme: 'cloister', pos: [-101, 16.26, -126], yaw: PI / 2, pitch: -0.03, mark: [-150, -126] },
    { id: 'keep', name: 'The Great Keep', sub: 'seat of the Unlit King', theme: 'keep', pos: [11, 0.05, -91], yaw: 0.1, pitch: 0.36, mark: [8, -142] },
    { id: 'throne', name: 'Hall of the Empty Seat', sub: 'he left his crown upon the cushion', theme: 'keep', pos: [8, 22.06, -121.5], yaw: 0, pitch: 0.12, mark: [8, -150] },
    { id: 'balcony', name: 'The West Gallery', sub: 'one knight stayed to watch the sun', theme: 'keep', pos: [-17.5, 22.06, -110.4], yaw: 1.35, pitch: -0.12, mark: [-24, -112] },
    { id: 'spire', name: "Vael's Needle", sub: 'the beacon at the roof of the world', theme: 'spire', pos: [SITE.spire.x + Math.cos(a) * 4.9, SITE.spire.top + 0.06, SITE.spire.z + Math.sin(a) * 4.9], yaw: Math.atan2(Math.cos(a), Math.sin(a)), pitch: 0.02, mark: [SITE.spire.x, SITE.spire.z], summit: true },
  ];
}

function districtAt(p) {
  const near = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r;
  if (near(SITE.spire.x, SITE.spire.z, 19) && p.y > 15) return 'spire';
  if (p.y > 190) return 'spire';
  const C = SITE.cistern;
  if (p.y < -3 && Math.abs(p.x - C.x) < C.hx + 10 && p.z > -118 && p.z < -22 && Math.abs(p.z - C.z) < 50) {
    const cf = cathedralFrame().local(p);
    if (!(Math.abs(cf.x) < 9 && cf.z < -68)) return 'cistern';
  }
  if (p.y > 13 && Math.abs(p.z + 126) < 8 && p.x < -78) return 'aqueduct';
  if (p.x > -29 && p.x < 40 && p.z < -108 && p.z > -172) {
    if (p.y > 20 && (p.x < -22 || p.z > -114)) return 'balcony';
    if (p.x > KEEP.x0 && p.x < KEEP.x1 && p.z < KEEP.z1 + 2) return p.y > 20 ? 'throne' : 'keep';
  }
  if (p.x > -30 && p.x < 46 && p.z < -92 && p.z > -176) return 'keep';
  const cl = cloisterFrame().local(p);
  if (Math.abs(cl.x) < 21 && Math.abs(cl.z) < 21 && p.y > -6) return 'cloister';
  const ca = cathedralFrame().local(p);
  if (p.x > 36 && p.x < 80 && p.z > -10 && p.z < 34.5) return 'graveyard';
  if (Math.abs(ca.x) < 25 && ca.z < 12.5 && ca.z > -94) return 'cathedral';
  if (p.z > 121) return p.z < 175 ? 'gate' : 'bridge';
  if (p.z > 93 && Math.abs(p.x) < 28) return 'gate';
  if (p.z > -14 && p.x > -90 && p.x < 110) return 'ward';
  if (p.z < -60) return 'keep';
  return 'ward';
}

// the map is drawn from the same numbers the fortress is built from
function drawBaseMap(W, scale) {
  const x0 = -215, x1 = 175, z0 = -250, z1 = 556;
  const c = el('canvas');
  c.width = Math.round((x1 - x0) * scale); c.height = Math.round((z1 - z0) * scale);
  const g = c.getContext('2d');
  const X = (x) => (x - x0) * scale, Z = (z) => (z - z0) * scale;
  const poly = (pts, fill, stroke, lw = 1) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
  const rect = (x, z, w, d, yaw, fill, stroke, lw = 1) => { const f = new Frame(x, 0, z, yaw); poly([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([lx, lz]) => [f.wx(lx, lz), f.wz(lx, lz)]), fill, stroke, lw); };
  poly(SITE.plateau, '#241d16', 'rgba(201,164,99,0.55)', 1.4 * scale);
  rect(0, 326, 14, 392, 0, '#2e261c', 'rgba(201,164,99,0.5)', scale);
  rect(0, 535.5, 24, 27, 0, '#2e261c', 'rgba(201,164,99,0.5)', scale);
  rect(0, 124, 7.2, 12, 0, '#4a3826');
  for (const z of BRIDGE_PIERS.slice(1, -1)) for (const s of [-1, 1]) poly([[s * 7, z - 3.2], [s * 10.4, z], [s * 7, z + 3.2]], '#2e261c', 'rgba(201,164,99,0.4)', scale * 0.6);
  g.lineCap = 'round';
  for (const [ax, az, bx, bz, hw] of W.pavingSegs) { g.strokeStyle = '#3d3326'; g.lineWidth = hw * 2 * scale; g.beginPath(); g.moveTo(X(ax), Z(az)); g.lineTo(X(bx), Z(bz)); g.stroke(); }
  g.lineCap = 'butt';
  for (const [ax, az, bx, bz, t] of W.minimap.walls) { g.strokeStyle = '#8c7550'; g.lineWidth = Math.max(1, t * scale * 0.9); g.beginPath(); g.moveTo(X(ax), Z(az)); g.lineTo(X(bx), Z(bz)); g.stroke(); }
  for (const b of W.minimap.buildings) {
    if (b.kind === 'cathedral') {
      rect(b.x, b.z, b.w, b.d, b.yaw, '#4b3d2a', '#b59660', 1.2 * scale);
      const f = cathedralFrame();
      for (let k = 1; k <= 11; k++) for (const s of [-1, 1]) { g.fillStyle = '#b59660'; g.beginPath(); g.arc(X(f.wx(s * 8.4, -7 * k)), Z(f.wz(s * 8.4, -7 * k)), 0.8 * scale, 0, TAU); g.fill(); }
      g.strokeStyle = '#e08a3c'; g.lineWidth = scale; g.beginPath(); g.arc(X(f.wx(0, -84)), Z(f.wz(0, -84)), 4 * scale, 0, TAU); g.stroke();
    } else if (b.kind === 'cloister') {
      rect(b.x, b.z, b.w, b.d, b.yaw, '#3a3022', '#a78b59', scale);
      rect(b.x, b.z, b.w - 9, b.d - 9, b.yaw, '#25231a', '#8c7550', scale * 0.7);
    } else if (b.kind === 'keep') {
      rect(b.x, b.z, b.w, b.d, b.yaw, '#52432e', '#c3a367', 1.6 * scale);
    } else rect(b.x, b.z, b.w, b.d, b.yaw, b.ruin > 0.5 ? '#2f271d' : '#473a29', b.ruin > 0.5 ? '#6f5c3f' : '#9d8255', scale * 0.7);
  }
  for (const [x, z, r] of W.minimap.towers) { g.fillStyle = '#54442f'; g.strokeStyle = '#b59660'; g.lineWidth = scale * 0.8; g.beginPath(); g.arc(X(x), Z(z), r * scale, 0, TAU); g.fill(); g.stroke(); }
  g.setLineDash([3 * scale, 2.4 * scale]);
  for (const w of W.minimap.water) rect(w.x, w.z, w.w, w.d, w.yaw, 'rgba(60,104,122,0.28)', '#6d97a5', scale * 0.8);
  g.setLineDash([]);
  g.fillStyle = '#7d6c4c';
  for (const [x, z] of W.minimap.graves) g.fillRect(X(x) - 0.4 * scale, Z(z) - 0.6 * scale, 0.8 * scale, 1.2 * scale);
  g.fillStyle = '#4d6b77'; g.beginPath(); g.arc(X(-0.5), Z(52), 1.8 * scale, 0, TAU); g.fill();
  return { canvas: c, X, Z, scale };
}

class UI {
  constructor(app) {
    this.app = app;
    this.districts = buildDistricts(app.world);
    this.current = null;
    this.placeTimer = 0; this.toastTimer = 0;
    this.fpsOn = false;
    this.base = drawBaseMap(app.world, 3);
    this.mini = $('#minimap').getContext('2d');
    this.buildCompass();
    this.wire();
    this.frameTimes = [];
    app.game.on((type, d) => {
      if (type === 'message') this.toast(d.text);
      if (type === 'focus') this.prompt(d.it);
      if (type === 'used' && this.app.game.focus) this.prompt(this.app.game.focus.enabled() ? this.app.game.focus : null);
    });
  }
  open(id) {
    if (id === 'photo') { this.app.togglePhoto(true); return; }
    for (const p of ['settings', 'travel', 'walkpanel']) $('#' + p).classList.toggle('hidden', p !== id);
    this.app.panelOpen = !!id;
    if (id && document.pointerLockElement) document.exitPointerLock();
    if (id === 'settings') this.syncSettings();
  }
  closeAll() { this.open(null); }
  wire() {
    const app = this.app;
    $('#m-enter').addEventListener('click', () => app.enter());
    $('#m-film').addEventListener('click', () => app.playFilm());
    $('#m-walks').addEventListener('click', () => $('#walklist').classList.toggle('hidden'));
    $('#m-settings').addEventListener('click', () => { app.audio.start(); this.open('settings'); });
    $('#m-controls').addEventListener('click', () => { this.open('settings'); this.tab('keys'); });
    document.querySelectorAll('[data-tour]').forEach((b) => b.addEventListener('click', () => { this.closeAll(); if (b.dataset.tour === 'film') app.playFilm(); else app.playTour(b.dataset.tour); }));
    document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => this.open(b.dataset.open)));
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => this.closeAll()));
    document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this.tab(b.dataset.tab)));
    $('#tour-end').addEventListener('click', () => app.endTour());
    // world
    const wg = $('#s-weather');
    for (const k of WEATHER_ORDER) wg.append(el('button', { text: WEATHERS[k].label, 'data-weather': k, onclick: () => { app.game.setWeather(k); this.syncSettings(); } }));
    for (const host of ['#s-preset', '#p-preset']) for (const [k, p] of Object.entries(PRESETS)) $(host).append(el('button', { text: p.label, 'data-preset': k, onclick: () => { app.game.setPreset(k); this.syncSettings(); this.syncPhoto(); } }));
    $('#s-hour').addEventListener('input', (e) => { app.game.setHour(+e.target.value); this.syncSettings(true); });
    // graphics
    const qg = $('#s-quality');
    for (const k of Object.keys(QUALITY)) qg.append(el('button', { text: k[0].toUpperCase() + k.slice(1), 'data-quality': k, onclick: () => { app.setQuality(k); this.syncSettings(); } }));
    $('#s-scale').addEventListener('input', (e) => { Q.scale = +e.target.value; app.resize(); this.syncSettings(true); });
    $('#s-fov').addEventListener('input', (e) => { app.player.fov = +e.target.value; this.syncSettings(true); });
    $('#s-sens').addEventListener('input', (e) => { app.player.sensitivity = 0.0021 * +e.target.value; this.syncSettings(true); });
    $('#s-bob').addEventListener('change', (e) => { app.player.headBob = e.target.checked; });
    $('#s-fps').addEventListener('change', (e) => this.showFps(e.target.checked));
    $('#s-reload').addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set('quality', Q.name); location.href = u.toString(); });
    // audio
    for (const k of ['master', 'ambience', 'sfx', 'music']) $('#a-' + k).addEventListener('input', (e) => { app.audio.volumes[k] = +e.target.value; app.audio.applyVolumes(); this.syncSettings(true); });
    $('#a-mute').addEventListener('change', (e) => { app.audio.muted = e.target.checked; app.audio.applyVolumes(); });
    // fast travel
    const list = $('#travellist');
    for (const d of this.districts) list.append(el('button', { 'data-travel': d.id, onclick: () => { this.closeAll(); app.travel(d.id); } }, el('b', { text: d.name, style: 'font-weight:400' }), el('span', { text: d.sub })));
    // photo
    const ph = app.player.photo;
    const bindP = (id, fn) => $(id).addEventListener('input', (e) => { fn(+e.target.value); this.syncPhoto(true); });
    bindP('#p-focus', (v) => { ph.focus = 0.4 * Math.pow(1.065, v); ph.autofocus = false; $('#p-auto').checked = false; });
    bindP('#p-aperture', (v) => { ph.aperture = v; });
    bindP('#p-fov', (v) => { ph.fov = v; });
    bindP('#p-roll', (v) => { ph.roll = v * DEG; });
    bindP('#p-exp', (v) => { app.photoExposure = v; });
    bindP('#p-hour', (v) => { app.game.setHour(v); });
    $('#p-auto').addEventListener('change', (e) => { ph.autofocus = e.target.checked; });
    $('#p-shot').addEventListener('click', () => { app.captureRequested = true; });
    $('#p-exit').addEventListener('click', () => app.togglePhoto(false));
    $('#bigmap').addEventListener('click', () => this.toggleMap(false));
  }
  tab(name) {
    document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    document.querySelectorAll('[data-page]').forEach((p) => p.classList.toggle('hidden', p.dataset.page !== name));
  }
  syncSettings(fromSlider) {
    const g = this.app.game, a = this.app.audio.volumes, p = this.app.player;
    const hh = Math.floor(g.hour), mm = Math.floor((g.hour - hh) * 60);
    if (!fromSlider) {
      $('#s-hour').value = g.hour; $('#s-scale').value = Q.scale; $('#s-fov').value = p.fov; $('#s-sens').value = p.sensitivity / 0.0021;
      for (const k of ['master', 'ambience', 'sfx', 'music']) $('#a-' + k).value = a[k];
      $('#s-bob').checked = p.headBob; $('#s-fps').checked = this.fpsOn;
    }
    $('#o-hour').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    $('#o-scale').textContent = `${(+Q.scale).toFixed(2)}×`; $('#o-fov').textContent = `${Math.round(p.fov)}°`; $('#o-sens').textContent = `${(p.sensitivity / 0.0021).toFixed(2)}×`;
    for (const k of ['master', 'ambience', 'sfx', 'music']) $('#a-' + k).parentElement.querySelector('output').textContent = `${Math.round(a[k] * 100)}%`;
    document.querySelectorAll('[data-weather]').forEach((b) => b.classList.toggle('on', b.dataset.weather === g.weatherName));
    document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('on', b.dataset.preset === g.presetName));
    document.querySelectorAll('[data-quality]').forEach((b) => b.classList.toggle('on', b.dataset.quality === Q.name));
  }
  syncPhoto(fromSlider) {
    const ph = this.app.player.photo, g = this.app.game;
    if (!fromSlider) { $('#p-aperture').value = ph.aperture; $('#p-fov').value = ph.fov; $('#p-roll').value = ph.roll / DEG; $('#p-exp').value = this.app.photoExposure; $('#p-hour').value = g.hour; $('#p-auto').checked = ph.autofocus; }
    $('#p-focus').value = clamp(Math.log(ph.focus / 0.4) / Math.log(1.065), 0, 100);
    const out = (id, txt) => { $(id).parentElement.querySelector('output').textContent = txt; };
    out('#p-focus', `${ph.focus < 10 ? ph.focus.toFixed(1) : Math.round(ph.focus)} m`); out('#p-aperture', ph.aperture.toFixed(2)); out('#p-fov', `${Math.round(ph.fov)}°`);
    out('#p-roll', `${Math.round(ph.roll / DEG)}°`); out('#p-exp', `${this.app.photoExposure >= 0 ? '+' : ''}${this.app.photoExposure.toFixed(1)}`);
    const hh = Math.floor(g.hour); out('#p-hour', `${String(hh).padStart(2, '0')}:${String(Math.floor((g.hour - hh) * 60)).padStart(2, '0')}`);
    document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('on', b.dataset.preset === g.presetName));
  }
  showFps(on) { this.fpsOn = on; $('#fps').classList.toggle('hidden', !on); }
  toast(text, secs = 5.5) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); this.toastTimer = secs; }
  prompt(it) {
    const p = $('#prompt');
    if (!it) { p.classList.remove('show'); return; }
    p.querySelector('.text').textContent = it.prompt();
    p.querySelector('.key').textContent = it.strikeOnly ? 'F' : 'E';
    p.classList.add('show');
  }
  announce(d) {
    const p = $('#place');
    p.querySelector('b').textContent = d.name;
    p.querySelector('span').textContent = d.sub;
    p.classList.add('show');
    this.placeTimer = 4.2;
  }
  caption(title, sub) {
    const c = $('#caption');
    if (!title) { c.classList.remove('show'); return; }
    c.querySelector('b').textContent = title; c.querySelector('span').textContent = sub || '';
    c.classList.add('show');
  }
  buildCompass() {
    const svg = el('svg', { viewBox: '0 0 620 46', preserveAspectRatio: 'xMidYMid meet' });
    const grad = el('linearGradient', { id: 'cfade' }, el('stop', { offset: '0', 'stop-color': '#fff', 'stop-opacity': '0' }), el('stop', { offset: '0.18', 'stop-color': '#fff', 'stop-opacity': '1' }), el('stop', { offset: '0.82', 'stop-color': '#fff', 'stop-opacity': '1' }), el('stop', { offset: '1', 'stop-color': '#fff', 'stop-opacity': '0' }));
    const mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
    mask.setAttribute('id', 'cmask');
    mask.append(el('rect', { x: '0', y: '0', width: '620', height: '46', fill: 'url(#cfade)' }));
    svg.append(el('defs', {}, grad, mask));
    const g = el('g', { mask: 'url(#cmask)' });
    g.append(el('line', { x1: '0', y1: '17', x2: '620', y2: '17', stroke: 'rgba(201,164,99,0.55)', 'stroke-width': '1' }));
    this.ticks = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg];
      const major = deg % 90 === 0;
      const t = el('g', {}, el('line', { x1: '0', y1: major ? '11' : '14', x2: '0', y2: '17', stroke: '#d9c191', 'stroke-width': major ? '1.6' : '1' }));
      if (label) t.append(el('text', { x: '0', y: '9', 'text-anchor': 'middle', fill: major ? '#f4e7c8' : '#bba983', 'font-size': major ? '13' : '9.5', 'font-family': 'Palatino Linotype, Georgia, serif', text: label, style: 'paint-order:stroke;stroke:rgba(0,0,0,.75);stroke-width:3px' }));
      g.append(t); this.ticks.push({ deg, node: t });
    }
    this.marks = this.districts.filter((d) => !['throne', 'balcony', 'graveyard'].includes(d.id)).map((d) => {
      const node = el('g', {}, el('path', { d: 'M 0 13.5 L 3.6 17.5 L 0 21.5 L -3.6 17.5 Z', fill: '#e0872f', stroke: '#1a110a', 'stroke-width': '0.8' }), el('text', { x: '0', y: '33', 'text-anchor': 'middle', fill: '#e7d4ab', 'font-size': '10.5', 'font-family': 'Palatino Linotype, Georgia, serif', style: 'paint-order:stroke;stroke:rgba(0,0,0,.85);stroke-width:3px', text: d.name.replace(/^The /, '') }));
      g.append(node);
      return { d, node, label: node.lastChild };
    });
    svg.append(g, el('path', { d: 'M 310 25 L 305 18.5 L 310 12 L 315 18.5 Z', fill: 'none', stroke: '#f4e7c8', 'stroke-width': '1.2' }));
    $('#compass').append(svg);
  }
  updateCompass(pos, yaw) {
    const bearing = mod(-yaw / DEG, 360);
    const PXD = 620 / 150;
    const place = (node, deg) => { const d = mod(deg - bearing + 180, 360) - 180; const vis = Math.abs(d) < 78; node.style.display = vis ? '' : 'none'; if (vis) node.setAttribute('transform', `translate(${310 + d * PXD},0)`); return d; };
    for (const t of this.ticks) place(t.node, t.deg);
    const shown = [];
    const list = this.marks.map((m) => ({ m, deg: Math.atan2(m.d.mark[0] - pos.x, -(m.d.mark[1] - pos.z)) / DEG, dist: Math.hypot(m.d.mark[0] - pos.x, m.d.mark[1] - pos.z) })).sort((a, b) => a.dist - b.dist);
    for (const { m, deg, dist } of list) {
      const d = place(m.node, deg);
      if (dist < 9) m.node.style.display = 'none';
      const x = 310 + d * PXD;
      const wide = m.label.textContent.length * 5.6;
      // only the nearest of two overlapping names is written
      const clash = shown.some(([a, b]) => x - wide / 2 < b && x + wide / 2 > a);
      m.label.style.display = clash ? 'none' : '';
      if (!clash && Math.abs(d) < 78) shown.push([x - wide / 2, x + wide / 2]);
    }
  }
  drawMini(pos, yaw) {
    const g = this.mini, B = this.base, size = 428;
    const high = pos.y > 100;
    const zoom = high ? 1.05 : 2.15; // screen pixels per metre
    g.save();
    g.clearRect(0, 0, size, size);
    g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, TAU); g.clip();
    g.fillStyle = '#0e0b09'; g.fillRect(0, 0, size, size);
    const s = zoom / B.scale;
    g.translate(size / 2, size / 2);
    g.scale(s, s);
    g.drawImage(B.canvas, -B.X(pos.x), -B.Z(pos.z));
    g.restore();
    const X = (x) => size / 2 + (x - pos.x) * zoom, Z = (z) => size / 2 + (z - pos.z) * zoom;
    g.save();
    g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 3, 0, TAU); g.clip();
    for (const it of this.app.world.interactables) {
      if (Math.abs(it.pos.y - pos.y) > 7 || !it.enabled()) continue;
      const x = X(it.pos.x), z = Z(it.pos.z);
      if (x < 0 || x > size || z < 0 || z > size) continue;
      g.fillStyle = it.light ? (it.light.lit ? 'rgba(232,140,48,.8)' : 'rgba(150,120,90,.7)') : '#f2d27c';
      g.beginPath(); g.arc(x, z, it.light ? 2.6 : 4, 0, TAU); g.fill();
    }
    // the pilgrim and what they can see
    g.translate(size / 2, size / 2); g.rotate(-yaw);
    const cone = g.createRadialGradient(0, 0, 4, 0, 0, 88);
    cone.addColorStop(0, 'rgba(244,226,180,.30)'); cone.addColorStop(1, 'rgba(244,226,180,0)');
    g.fillStyle = cone; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 88, -PI / 2 - 0.62, -PI / 2 + 0.62); g.closePath(); g.fill();
    g.fillStyle = '#fff1cf'; g.strokeStyle = '#2a1a0c'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(0, -15); g.lineTo(9.5, 10); g.lineTo(0, 4.5); g.lineTo(-9.5, 10); g.closePath(); g.stroke(); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(201,164,99,.7)'; g.lineWidth = 2.5; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 6, 0, TAU); g.stroke();
    g.fillStyle = '#f4e7c8'; g.font = '22px Palatino Linotype, Georgia, serif'; g.textAlign = 'center'; g.fillText('N', size / 2, 32);
  }
  toggleMap(force) {
    const host = $('#bigmap');
    const show = force ?? host.classList.contains('hidden');
    host.classList.toggle('hidden', !show);
    if (!show) return;
    const B = this.base, c = host.querySelector('canvas');
    c.width = B.canvas.width; c.height = B.canvas.height;
    const g = c.getContext('2d');
    g.fillStyle = '#0c0a08'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(B.canvas, 0, 0);
    g.font = `${6.6 * B.scale}px Palatino Linotype, Georgia, serif`; g.textAlign = 'center';
    const skip = ['throne', 'balcony'];
    for (const d of this.districts) {
      if (skip.includes(d.id)) continue;
      const x = B.X(d.mark[0]), z = B.Z(d.mark[1]);
      g.lineWidth = 3.4 * B.scale; g.strokeStyle = 'rgba(10,7,5,.85)'; g.strokeText(d.name, x, z); g.fillStyle = '#f0dfb6'; g.fillText(d.name, x, z);
    }
    const p = this.app.player.pos;
    g.save(); g.translate(B.X(p.x), B.Z(p.z)); g.rotate(-this.app.player.yaw); g.scale(B.scale, B.scale);
    g.fillStyle = '#ffdf91'; g.strokeStyle = '#201208'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  // per frame
  update(dt, pos, yaw) {
    if (this.placeTimer > 0 && (this.placeTimer -= dt) <= 0) $('#place').classList.remove('show');
    if (this.toastTimer > 0 && (this.toastTimer -= dt) <= 0) $('#toast').classList.remove('show');
    this.tick = (this.tick || 0) + 1;
    this.updateCompass(pos, yaw);
    if (this.tick % 2 === 0) this.drawMini(pos, yaw);
    const id = districtAt(pos);
    if (id !== this.pendingId) { this.pendingId = id; this.pendingFor = 0; }
    this.pendingFor += dt;
    if (id !== this.current && this.pendingFor > 0.6) {
      this.current = id;
      const d = this.districts.find((x) => x.id === id);
      if (d && this.app.state === 'play') this.announce(d);
    }
    if (this.tick % 10 === 0) {
      const p = this.app.player;
      const mode = p.mode === 'walk' ? `Walking${p.headBob ? '' : ' · steady'}` : `Free flight · ${Math.round(p.flySpeed)} m/s`;
      $('#modeline').innerHTML = `<b>${mode}</b><br>V flight · T travel · G tours · P photo · O settings`;
      if (this.app.game.focus) this.prompt(this.app.game.focus);
    }
  }
  district() { return this.districts.find((x) => x.id === this.current) || this.districts[0]; }
}
