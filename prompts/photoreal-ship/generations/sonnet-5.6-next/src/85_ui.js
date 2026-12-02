// ---------------------------------------------------------------------------
// The on-screen controls: plain HTML, CSS and inline SVG.
// ---------------------------------------------------------------------------
const ICONS = {
  orbit: '<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(-24 12 12)"/>',
  fly: '<path d="M3 11.5 21 3l-7.5 18-2.6-7.4z"/>',
  walk: '<circle cx="13.5" cy="4.4" r="2"/><path d="M12.4 8 9 10.2 8 14M12.4 8l2.2 3.8 3.4 1.4M12 13.4l2.6 3.2.6 4.6M12 13.4l-1.8 3.8-3 3.6"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.2 15.2 12 10 14.8z"/>',
  photo: '<path d="M4 8h3.4l1.7-2.6h5.8L16.6 8H20a1 1 0 0 1 1 1v9.4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.4" r="3.6"/>',
  sound: '<path d="M4 9.5h3.6L12.8 5v14l-5.2-4.5H4z"/><path d="M15.6 9a4.2 4.2 0 0 1 0 6M18.2 6.6a8 8 0 0 1 0 10.8"/>',
  mute: '<path d="M4 9.5h3.6L12.8 5v14l-5.2-4.5H4z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
  panel: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  bell: '<path d="M6 17h12c-1.6-1.8-1.6-3.6-1.6-6.4a4.4 4.4 0 0 0-8.8 0c0 2.8 0 4.6-1.6 6.4zM10.4 19.6a1.8 1.8 0 0 0 3.2 0M12 3.6v2.6"/>',
  save: '<path d="M12 4v11m0 0 4.4-4.4M12 15l-4.4-4.4M5 20h14"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined) e.append(c);
  return e;
}
const BFT_NAMES = ['Calm', 'Light air', 'Light breeze', 'Gentle breeze', 'Moderate breeze', 'Fresh breeze', 'Strong breeze', 'Near gale', 'Gale', 'Severe gale', 'Storm', 'Violent storm'];
const clockText = tod => { const m = Math.round((((tod % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

class UI {
  constructor(director) { this.director = director; this.ready = false; }
  build() {
    const dir = this.director, controls = dir.controls, live = controls.live, sound = dir.sound;
    const root = document.getElementById('ui');
    root.innerHTML = '';
    const btn = (id, label, fn, cls = '') => h('button', { class: 'btn ' + cls, 'data-id': id, onclick: e => { fn(e); this.sync(); e.currentTarget.blur(); }, html: label });
    const slider = (id, label, min, max, step, value, fn) => {
      const out = h('output', { 'data-id': id + '-out' });
      const input = h('input', { type: 'range', min, max, step, value, 'data-id': id, 'aria-label': label, oninput: e => { fn(+e.target.value); this.sync(input); } });
      return { row: h('label', { class: 'row' }, h('span', { class: 'row-head' }, h('span', { class: 'row-name' }, label), out), input), input, out };
    };
    const toggle = (id, label, fn) => {
      const input = h('input', { type: 'checkbox', 'data-id': id, onchange: e => { fn(e.target.checked); this.sync(); } });
      return { row: h('label', { class: 'toggle' }, input, h('i', {}), h('span', {}, label)), input };
    };

    // header and frame rate
    this.fps = h('span', { class: 'fps', 'data-id': 'fps' }, '— fps');
    this.status = h('span', { class: 'status', 'data-id': 'status' });
    const brand = h('div', { class: 'brand hud' }, h('div', { class: 'brand-name' }, 'STORM PETREL'), h('div', { class: 'brand-sub' }, this.fps, this.status));

    // camera modes
    this.modes = ['orbit', 'fly', 'walk'].map(m => btn('mode-' + m, icon(m) + `<span>${{ orbit: 'Orbit', fly: 'Free fly', walk: 'Walk' }[m]}</span>`, () => { if (live.film.playing) live.stopFilm(); controls.poi = null; controls.setMode(m); }, 'mode'));
    this.hint = h('div', { class: 'hint', 'data-id': 'hint' });
    const camBar = h('div', { class: 'cambar hud' }, h('div', { class: 'seg' }, this.modes), this.hint);

    // places
    this.poiBtns = POIS.map(p => btn('poi-' + p.id, p.name, () => {
      if (live.film.playing) live.stopFilm();
      if (controls.mode === 'walk' && p.walk) { const [zone, x, z] = p.walk; controls.poi = p; controls.placeWalker(zone, x, z); const eye = V3(x, controls.zones[zone].floor(x, z) + EYE, z); controls.setLook(controls.walk, eye, V3().fromArray(p.target)); }
      else controls.flyTo(p.id);
    }, 'poi'));
    const places = h('section', { 'data-tab': 'places' }, h('div', { class: 'grid2' }, this.poiBtns));

    // weather and time
    this.presetBtns = Object.keys(PRESETS).map(id => btn('preset-' + id, PRESETS[id].name, () => { if (live.film.playing) live.stopFilm(); live.setPreset(id); }, 'chip'));
    const wind = slider('wind', 'Wind', 0, 11, 0.1, 5, v => live.setOverride('wind', v));
    const cloud = slider('cloud', 'Cloud', 0, 1, 0.01, 0.4, v => live.setOverride('cloud', v));
    const fog = slider('fog', 'Fog', 0, 1, 0.01, 0, v => live.setOverride('fog', v));
    const rain = slider('rain', 'Rain', 0, 1, 0.01, 0, v => live.setOverride('rain', v));
    const tod = slider('tod', 'Time of day', 0, 23.99, 0.01, 11, v => live.setTime(v));
    const moon = slider('moon', 'Moon phase', 0, 1, 0.01, 0.64, v => { live.moon = v; });
    const times = [['dawn', 'Dawn', 5.95], ['noon', 'Noon', 12.0], ['sunset', 'Sunset', 18.15], ['night', 'Night', 23.2]].map(([id, label, t]) => btn('tod-' + id, label, () => { live.todGoal = t; }, 'chip'));
    const cycle = toggle('cycle', 'Run the clock (day and night, with the ship’s bell)', v => { live.cycle = v; live.lastHalf = Math.floor(live.tod * 2); });
    const sky = h('section', { 'data-tab': 'sky' },
      h('div', { class: 'chips' }, this.presetBtns), wind.row, cloud.row, fog.row, rain.row,
      h('div', { class: 'rule' }), tod.row, h('div', { class: 'chips four' }, times), moon.row, cycle.row);
    Object.assign(this, { wind, cloud, fog, rain, tod, moon, cycle });

    // lights
    this.lightT = [['lantern', 'Deck lanterns and running lights'], ['cabin', 'Cabin lamps and windows'], ['lighthouse', 'Lighthouse']].map(([id, label]) => { const t = toggle('light-' + id, label, v => { live.lights = Object.assign({}, live.lights, { [id]: v }); }); t.id = id; return t; });
    const lights = h('section', { 'data-tab': 'light' }, this.lightT.map(t => t.row), h('p', { class: 'note' }, 'Lamps come up by themselves at dusk, in fog and under storm cloud.'));

    // sound and view
    const soundOn = toggle('sound-on', 'Sound', v => { if (v) { sound.start(); sound.setMuted(false); } else sound.setMuted(true); });
    const vol = slider('volume', 'Volume', 0, 1, 0.01, sound.volume, v => sound.setVolume(v));
    const music = toggle('music', 'Score', v => sound.setMusic(v));
    const bell = btn('bell', icon('bell') + '<span>Strike the bell</span>', () => { sound.start(); live.ring(4); }, 'wide');
    this.qualityBtns = ['performance', 'high', 'ultra'].map(q => btn('quality-' + q, q[0].toUpperCase() + q.slice(1), () => live.setQuality(q), 'chip'));
    this.filmBtn = btn('film', icon('film') + '<span>Play the 60 s film</span>', () => { if (live.film.playing) live.stopFilm(); else { sound.start(); live.playFilm(); } }, 'wide');
    const photo = btn('photo', icon('photo') + '<span>Photo mode (H)</span>', () => this.setPhoto(true), 'wide');
    const save = btn('save-png', icon('save') + '<span>Save a picture (P)</span>', () => this.savePng(), 'wide');
    const view = h('section', { 'data-tab': 'view' }, soundOn.row, vol.row, music.row, bell, h('div', { class: 'rule' }), h('div', { class: 'row-name' }, 'Quality'), h('div', { class: 'chips three' }, this.qualityBtns), this.filmBtn, photo, save);
    Object.assign(this, { soundOn, vol, music });

    this.sections = [places, sky, lights, view];
    this.tabs = [['places', 'Places'], ['sky', 'Weather'], ['light', 'Lights'], ['view', 'View']].map(([id, label]) => btn('tab-' + id, label, () => this.showTab(id), 'tab'));
    this.panel = h('aside', { class: 'panel hud', 'data-id': 'panel' }, h('nav', {}, this.tabs), h('div', { class: 'panel-body' }, this.sections));
    this.panelToggle = btn('panel-toggle', icon('panel'), () => this.panel.classList.toggle('closed'), 'panel-toggle hud');
    this.caption = h('div', { class: 'caption hud', 'data-id': 'caption' });
    this.soundHint = h('div', { class: 'soundhint hud', 'data-id': 'soundhint', html: icon('sound') + '<span>Click anywhere for sound</span>' });
    this.photoHint = h('div', { class: 'photohint', 'data-id': 'photohint' }, 'Photo mode · H to return · P to save');
    root.append(brand, camBar, this.panelToggle, this.panel, this.caption, this.soundHint, this.photoHint);
    if (window.innerWidth < 760) this.panel.classList.add('closed');

    // the first click or key anywhere wakes the sound
    const wake = () => { if (!sound.ctx) sound.start(); this.soundHint.classList.add('gone'); this.sync(); window.removeEventListener('pointerdown', wake, true); window.removeEventListener('keydown', wake, true); };
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('keydown', wake, true);
    window.addEventListener('keydown', e => {
      if (e.code === 'KeyH') this.setPhoto(!this.photo);
      else if (e.code === 'KeyP') this.savePng();
      else if (e.code === 'KeyM') { sound.setMuted(!sound.muted); this.sync(); }
      else if (e.code === 'Escape') { if (this.photo) this.setPhoto(false); else if (live.film.playing) { live.stopFilm(); this.sync(); } }
    });
    controls.on(() => this.sync());
    let acc = 1;
    live.onFrame((lv, dt) => { acc += dt || 1; if (acc > 0.25) { acc = 0; this.sync(); } });
    this.ready = true;
    this.showTab('places');
    this.sync();
  }
  showTab(id) {
    for (const s of this.sections) s.classList.toggle('on', s.dataset.tab === id);
    for (const t of this.tabs) t.classList.toggle('on', t.dataset.id === 'tab-' + id);
    this.panel.classList.remove('closed');
  }
  setPhoto(on) {
    this.photo = on;
    document.body.classList.toggle('photo', on);
    if (on) { this.photoHint.classList.add('show'); clearTimeout(this.photoTimer); this.photoTimer = setTimeout(() => this.photoHint.classList.remove('show'), 2600); }
    else this.photoHint.classList.remove('show');
  }
  savePng() {
    this.director.app.canvas.toBlob(b => {
      if (!b) return;
      const a = h('a', { href: URL.createObjectURL(b), download: 'storm-petrel.png' });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }
  // bring every widget into line with the state it shows (skipping the one being dragged)
  sync(active) {
    if (!this.ready) return;
    const dir = this.director, controls = dir.controls, live = controls.live, sound = dir.sound;
    const set = (s, v, text) => { if (s.input !== active && document.activeElement !== s.input) s.input.value = v; s.out.textContent = text; s.input.style.setProperty('--p', `${(100 * (s.input.value - s.input.min) / (s.input.max - s.input.min)).toFixed(1)}%`); };
    const W = live.W, o = live.over;
    const B = o.wind !== null ? o.wind : windBeaufort(live.Wt.wind);
    set(this.wind, B.toFixed(1), `B${Math.round(B)} ${BFT_NAMES[clamp(Math.round(B), 0, 11)]} · ${(beaufortWind(B) * 1.944).toFixed(0)} kn`);
    set(this.cloud, (o.cloud !== null ? o.cloud : live.Wt.cloudCover).toFixed(2), `${Math.round((o.cloud !== null ? o.cloud : live.Wt.cloudCover) * 100)}%`);
    const fogV = o.fog !== null ? o.fog : clamp(Math.pow(Math.log(22000 / Math.min(live.Wt.vis, 22000)) / Math.log(22000 / 230), 1 / 0.7), 0, 1);
    set(this.fog, fogV.toFixed(2), live.Wt.vis < 1000 ? `${Math.round(live.Wt.vis / 10) * 10} m visibility` : `${(live.Wt.vis / 1000).toFixed(0)} km visibility`);
    const rainV = o.rain !== null ? o.rain : live.Wt.rain;
    set(this.rain, rainV.toFixed(2), rainV < 0.02 ? 'dry' : `${Math.round(rainV * 100)}%`);
    const tod = live.film.playing ? filmTod(live.film.t) % 24 : live.tod;
    set(this.tod, tod.toFixed(2), clockText(tod));
    const ph = live.moon, illum = Math.round((0.5 - 0.5 * Math.cos(ph * TAU)) * 100);
    set(this.moon, ph.toFixed(2), `${illum}% lit, ${ph < 0.5 ? 'waxing' : 'waning'}`);
    this.cycle.input.checked = live.cycle;
    for (const t of this.lightT) t.input.checked = live.lights[t.id];
    this.soundOn.input.checked = !!sound.ctx && !sound.muted;
    this.music.input.checked = sound.music;
    set(this.vol, sound.volume, `${Math.round(sound.volume * 100)}%`);
    for (const b of this.presetBtns) b.classList.toggle('on', b.dataset.id === 'preset-' + live.preset);
    for (const b of this.qualityBtns) b.classList.toggle('on', b.dataset.id === 'quality-' + live.quality);
    for (const b of this.modes) b.classList.toggle('on', !controls.flight && b.dataset.id === 'mode-' + controls.mode);
    for (const b of this.poiBtns) b.classList.toggle('on', !!controls.poi && b.dataset.id === 'poi-' + controls.poi.id);
    this.hint.textContent = live.film.playing ? 'The film is playing · Esc to return' : controls.mode === 'walk' && controls.zones ? `${controls.zones[controls.walk.zone].name} · ${controls.hint()}` : controls.hint();
    this.fps.textContent = live.fps ? `${live.fps.toFixed(0)} fps` : '— fps';
    this.status.textContent = ` · ${clockText(tod)} · B${Math.round(windBeaufort(W.wind))} · ${(shipSpeedFor(W.wind) * 1.944).toFixed(1)} kn`;
    this.caption.textContent = controls.flight ? controls.flight.dest.name : '';
    this.caption.classList.toggle('show', !!controls.flight);
    this.filmBtn.querySelector('span').textContent = live.film.playing ? `Stop the film (${live.film.t.toFixed(0)} s)` : 'Play the 60 s film';
  }
}
