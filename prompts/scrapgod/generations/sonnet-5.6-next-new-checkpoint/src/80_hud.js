/* ============================ HUD ============================ */
const $ = (id) => document.getElementById(id);
const MOVE_LABEL = {
  pad: 'JUMP PAD', slidehop: 'SLIDE HOP', jump: 'JUMP', slide: 'SLIDE', doublejump: 'DOUBLE JUMP', dash: 'AIR DASH', wallrun: 'WALL RUN', wallkick: 'WALL KICK', vault: 'VAULT', mantle: 'MANTLE',
  rail: 'RAIL GRIND', railleap: 'LEAP', slam: 'METEOR SLAM', bounce: 'METEOR BOUNCE', surf: 'SHIELD SURF', surfleap: 'SURF LEAP', rocketride: 'ROCKET RIDE', rocketbail: 'BAIL OUT', wasphang: 'WASP CARRY',
  yank: 'YANK', grapple: 'SWING', orbit: 'ORBIT', zip: 'ZIP', slingshot: 'SLINGSHOT', swingboost: 'PERFECT RELEASE', fling: 'FLING', nova: 'NOVA', railjump: 'RAIL JUMP', hijack: 'HIJACK', perfect: 'PERFECT DODGE',
  dropkick: 'DROPKICK', kick: 'KICK', execute: 'EXECUTION', rip: 'RIP', shotgun: 'SCRAP SHOT', ride: 'SPINE RIDE', sever: 'DISMEMBER', kill: 'SCRAPPED',
};

const HUD = {
  el: {}, ctx: null, w: 0, h: 0, dpr: 1, visible: false,
  toastT: 0, bannerT: 0, promptT: 0, promptHtml: '', marks: [], dirs: [], glitchT: 0, cache: {},
  _v: new Vector3(),

  init() {
    const ids = ['hud', 'fx2d', 'objTitle', 'objSub', 'stats', 'massNum', 'flowName', 'flowBar', 'flowMove', 'hpNum', 'hpBar', 'dashes', 'ocWrap', 'ocLabel', 'ocBar', 'speedNum',
      'wName', 'wSub', 'heatBar', 'ventZone', 'ventMark', 'slots', 'orbitCount', 'boss', 'bossName', 'bossBar', 'bossSub', 'banner', 'toast', 'prompt', 'subtitle'];
    for (const id of ids) this.el[id] = $(id);
    this.ctx = this.el.fx2d.getContext('2d');
    for (let i = 0; i < 4; i++) this.dirs.push({ t: 0, x: 0, z: 0 });
    this.resize();
  },
  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = innerWidth; this.h = innerHeight;
    this.el.fx2d.width = Math.floor(this.w * this.dpr); this.el.fx2d.height = Math.floor(this.h * this.dpr);
  },
  show(v) { this.visible = v; this.el.hud.classList.toggle('hidden', !v); },
  reset() {
    this.toastT = this.bannerT = this.promptT = this.glitchT = 0;
    this.marks.length = 0;
    for (const d of this.dirs) d.t = 0;
    for (const id of ['toast', 'banner', 'prompt', 'subtitle']) this.el[id].style.opacity = 0;
    this.el.boss.style.display = 'none';
  },

  set(key, el, text) { if (this.cache[key] !== text) { this.cache[key] = text; el.textContent = text; } },
  style(key, el, prop, value) { if (this.cache[key] !== value) { this.cache[key] = value; el.style[prop] = value; } },

  toast(text) { this.el.toast.textContent = text; this.toastT = 1.9; },
  banner(title, sub = '', dur = 3.2) {
    this.el.banner.firstElementChild.textContent = title;
    this.el.banner.lastElementChild.textContent = sub;
    this.bannerT = dur; this.bannerDur = dur;
  },
  /* called every tick while it applies; fades on its own afterwards */
  prompt(html, hold = 0.12) {
    if (this.promptHtml !== html) { this.promptHtml = html; this.el.prompt.innerHTML = html; }
    this.promptT = Math.max(this.promptT, hold);
  },
  objective(title, sub) { this.set('objT', this.el.objTitle, title); this.set('objS', this.el.objSub, sub); },

  /* three clearly different confirmations: hit, sever, core */
  hit(kind) {
    if (kind !== 'hit' && kind !== 'sever' && kind !== 'core') return;
    const last = this.marks[this.marks.length - 1];
    if (last && last.kind === kind && last.t < 0.05) { last.t = 0; return; }
    this.marks.push({ kind, t: 0, a: rand(-0.12, 0.12) });
    if (this.marks.length > 6) this.marks.shift();
    if (kind === 'sever') SND.play('severMark', null);
    else if (kind === 'core') SND.play('coreMark', null);
  },
  damageFrom(pos) {
    this.glitchT = 0.4;
    if (!pos) return;
    let d = this.dirs[0];
    for (const x of this.dirs) if (x.t < d.t) d = x;
    d.t = 1.2; d.x = pos.x; d.z = pos.z;
  },

  update(rdt) {
    if (!this.visible) return;
    const E = this.el;
    this.set('mass', E.massNum, (Math.max(0, DEB.mass + BOSS.unclaimed) / 1000 + 0).toFixed(1));

    const hp = Math.max(0, Math.ceil(P.health));
    this.set('hp', E.hpNum, String(hp));
    this.style('hpb', E.hpBar.firstElementChild, 'transform', 'scaleX(' + (hp / 100).toFixed(2) + ')');
    E.hpBar.classList.toggle('low', hp < 35);
    for (let i = 0; i < 2; i++) E.dashes.children[i].classList.toggle('on', i < P.dashes);
    this.style('oc', E.ocBar.firstElementChild, 'transform', 'scaleX(' + (OC.meter / 100).toFixed(2) + ')');
    E.ocWrap.classList.toggle('ready', OC.meter >= 50 && !OC.active);
    this.set('ocl', E.ocLabel, OC.active ? 'OVERCLOCK  -  ACTIVE' : OC.meter >= 50 ? 'OVERCLOCK READY  [F]' : 'OVERCLOCK');
    this.set('spd', E.speedNum, String(Math.round(P.vel.length())));

    // weapon panel
    const cur = WEAP.current, h = WEAP.halo;
    this.set('wn', E.wName, WNAMES[cur]);
    for (let i = 0; i < 3; i++) E.slots.children[i].classList.toggle('on', i === cur);
    let bar = 0, sub = '', ventShow = false;
    if (cur === 0) {
      if (h.venting) {
        bar = 1 - h.ventT / h.ventDur; sub = h.tried ? 'VENTING' : 'PRESS R IN THE BAND  -  NOVA'; ventShow = !h.tried;
        const k = h.ventT / h.ventDur;
        E.ventMark.style.right = (clamp(k, 0, 1) * 100).toFixed(1) + '%';
      } else { bar = h.heat / 100; sub = h.heat > 75 ? 'RUNNING HOT  -  R TO VENT' : 'PULSE CARBINE  -  HEAT'; }
    } else if (cur === 1) { bar = WEAP.lance.cool > 0 ? 1 - WEAP.lance.cool / 0.75 : WEAP.lance.charging ? WEAP.lance.charge : 0; sub = WEAP.lance.charging ? (WEAP.lance.charge >= 1 ? 'FULL CHARGE  -  AT YOUR FEET TO FLY' : 'CHARGING') : 'RAILGUN  -  HOLD AND RELEASE'; }
    else { bar = 1 - Math.max(0, WEAP.event.cool) / EVENT_CD; sub = WEAP.event.cool > 0 ? 'COLLAPSING  ' + Math.ceil(WEAP.event.cool) + 's' : 'SINGULARITY  -  READY'; }
    this.style('wb', E.heatBar.firstElementChild, 'transform', 'scaleX(' + clamp(bar, 0, 1).toFixed(3) + ')');
    this.style('wbc', E.heatBar.firstElementChild, 'background', cur === 0 && (h.heat > 75 || h.venting) ? 'linear-gradient(90deg,#ff3b1f,#ffb03a)' : cur === 2 ? 'linear-gradient(90deg,#6a1fd9,#d79aff)' : '');
    this.set('ws', E.wSub, sub);
    E.ventZone.style.display = E.ventMark.style.display = ventShow ? 'block' : 'none';
    if (ventShow) { E.ventZone.style.right = '52%'; E.ventZone.style.width = '24%'; E.ventZone.style.left = 'auto'; }
    this.set('orb', E.orbitCount, WEAP.orbit.length ? 'SCRAP ORBIT  ' + WEAP.orbit.length + ' / 12' : WEAP.held ? (WEAP.heldKind === 'shield' ? 'HOLDING SHIELD' : 'CAPTURED GUN  x' + WEAP.heldAmmo) : WEAP.heldRocket ? 'ROCKET IN HAND' : '');

    // flow
    this.set('fn', E.flowName, FLOW.NAMES[FLOW.tier]);
    this.style('fc', E.flowName, 'color', FLOW.CSS[FLOW.tier]);
    this.style('fs', E.flowName, 'textShadow', '0 0 ' + (6 + FLOW.tier * 9) + 'px ' + FLOW.CSS[FLOW.tier]);
    this.style('fb', E.flowBar.firstElementChild, 'transform', 'scaleX(' + (FLOW.heat / 100).toFixed(2) + ')');
    this.style('fbc', E.flowBar.firstElementChild, 'background', FLOW.CSS[FLOW.tier]);
    this.set('fm', E.flowMove, FLOW.labelT > 0 ? FLOW.label + (FLOW.chain > 1 ? '  x' + FLOW.chain : '') : '');

    // boss bar
    const info = BOSS.info();
    this.style('bd', E.boss, 'display', info ? 'block' : 'none');
    if (info) {
      this.set('bn', E.bossName, info.name);
      this.set('bs', E.bossSub, info.sub);
      this.style('bb', E.bossBar.firstElementChild, 'transform', 'scaleX(' + clamp(info.frac, 0, 1).toFixed(3) + ')');
    }

    this.toastT -= rdt; this.bannerT -= rdt; this.promptT -= rdt; this.glitchT -= rdt;
    E.toast.style.opacity = clamp(this.toastT * 2.2, 0, 1);
    E.banner.style.opacity = this.bannerT > 0 ? Math.min(1, this.bannerT * 1.8, (this.bannerDur - this.bannerT) * 3.5) : 0;
    E.prompt.style.opacity = this.promptT > 0 ? 1 : 0;
    E.hud.classList.toggle('glitch', this.glitchT > 0.2);
    MOTHER.update(rdt);
    this.draw(rdt);
  },

  /* ---------- the canvas overlay ---------- */
  project(p, out) {
    const v = this._v.copy(p).project(camera);
    out.x = (v.x * 0.5 + 0.5) * this.w; out.y = (-v.y * 0.5 + 0.5) * this.h;
    out.on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
    out.behind = v.z >= 1;
    return out;
  },
  _o: { x: 0, y: 0, on: false, behind: false }, _rise: new Vector3(),

  diamond(x, y, r) { const c = this.ctx; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); },

  draw(rdt) {
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    if (!P.alive) return;
    const cx = this.w / 2, cy = this.h / 2, o = this._o;
    c.lineCap = 'butt';

    // crosshair
    c.fillStyle = '#eaffff';
    c.fillRect(cx - 1.5, cy - 1.5, 3, 3);
    c.strokeStyle = 'rgba(140,244,255,.75)'; c.lineWidth = 1.5;
    const spread = WEAP.current === 0 ? 8 + WEAP.halo.heat * 0.09 : 10;
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * spread, cy + Math.sin(a) * spread); c.lineTo(cx + Math.cos(a) * (spread + 5), cy + Math.sin(a) * (spread + 5)); c.stroke();
    }
    if (WEAP.current === 1 && WEAP.lance.charging) {
      c.strokeStyle = WEAP.lance.charge >= 1 ? '#fff' : '#6ff2ff'; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, 24, -PI / 2, -PI / 2 + TAU * WEAP.lance.charge); c.stroke();
    }
    if (BOSS.gripping) {
      c.strokeStyle = '#ff6fd8'; c.lineWidth = 7;
      c.beginPath(); c.arc(cx, cy, 46, -PI / 2, -PI / 2 + TAU * BOSS.grip); c.stroke();
    }

    // what the grapple will take
    if (GRAPPLE.hasMarker && GRAPPLE.state === 'idle') {
      const m = GRAPPLE.marker;
      let p = m.point;
      if (m.type === 'bot' && m.bot) p = m.bot.center; else if ((m.type === 'rocket' || m.type === 'sing') && m.ref) p = m.ref.pos;
      this.project(p, o);
      if (!o.behind) {
        const exec = m.type === 'bot' && m.bot && BOTS.executable(m.bot);
        const t = TIME.frame * 2.5;
        c.save(); c.translate(o.x, o.y);
        c.strokeStyle = exec ? '#ff4fd0' : '#7ff7ff'; c.lineWidth = 2;
        c.rotate(t);
        const r = exec ? 17 : 12;
        for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, r, i * TAU / 3, i * TAU / 3 + 1.2); c.stroke(); }
        c.rotate(-t);
        this.diamond(0, 0, 4); c.fillStyle = c.strokeStyle; c.fill();
        if (exec) { c.font = '11px Consolas, monospace'; c.textAlign = 'center'; c.fillStyle = '#ffd0f2'; c.fillText('E  EXECUTE', 0, r + 15); }
        c.restore();
      }
    }
    // crippled machines advertise themselves
    for (const b of BOTS.list) {
      if (!BOTS.executable(b)) continue;
      this.project(b.center, o);
      if (!o.on || b.center.distanceToSquared(P.chest) > 45 * 45) continue;
      c.strokeStyle = 'rgba(255,79,208,.85)'; c.lineWidth = 1.5; this.diamond(o.x, o.y, 8 + Math.sin(TIME.frame * 9) * 2); c.stroke();
    }
    // priority targets and stragglers
    for (const b of BOTS.list) {
      const tag = GAME.marked(b);
      if (tag === null || !b.alive) continue;
      this.project(b.center, o);
      let x = o.x, y = o.y - 34;
      if (!o.on) {
        const dx = (o.behind ? -1 : 1) * (o.x - cx), dy = (o.behind ? -1 : 1) * (o.y - cy), l = Math.hypot(dx, dy) || 1;
        x = cx + dx / l * Math.min(cx, cy) * 0.82; y = cy + dy / l * Math.min(cx, cy) * 0.82;
      }
      c.fillStyle = tag === 'MENDER' ? '#ff6fd8' : '#ffb347';
      c.beginPath(); c.moveTo(x - 10, y - 7); c.lineTo(x + 10, y - 7); c.lineTo(x, y + 8); c.closePath(); c.fill();
      if (tag) { c.font = 'bold 13px Consolas, monospace'; c.textAlign = 'center'; c.fillText(tag, x, y - 13); }
    }
    // the god is rising somewhere behind you
    if (BOSS.active && BOSS.phase === 'assemble') {
      this.project(this._rise.set(BOSS.root.x, 14, BOSS.root.z), o);
      if (!o.on) {
        const dx = (o.behind ? -1 : 1) * (o.x - cx), dy = (o.behind ? -1 : 1) * (o.y - cy), l = Math.hypot(dx, dy) || 1;
        c.save(); c.translate(cx + (dx / l) * Math.min(cx, cy) * 0.72, cy + (dy / l) * Math.min(cx, cy) * 0.72); c.rotate(Math.atan2(dy, dx));
        c.fillStyle = Math.sin(TIME.frame * 8) > 0 ? '#ff6fd8' : '#ffb6ea';
        for (const k of [0, 18]) { c.beginPath(); c.moveTo(k + 14, 0); c.lineTo(k - 4, -16); c.lineTo(k + 1, 0); c.lineTo(k - 4, 16); c.closePath(); c.fill(); }
        c.restore();
      }
    }
    // boss cores: where to shoot
    if (BOSS.fighting()) {
      for (const core of BOSS.cores) {
        if (core.dead || core.heart) continue;
        this.project(core.pos, o);
        let x = o.x, y = o.y;
        const edge = !o.on;
        if (edge) {
          const dx = (o.behind ? -1 : 1) * (o.x - cx), dy = (o.behind ? -1 : 1) * (o.y - cy), l = Math.hypot(dx, dy) || 1;
          x = cx + dx / l * Math.min(cx, cy) * 0.72; y = cy + dy / l * Math.min(cx, cy) * 0.72;
        }
        c.lineWidth = 2; c.strokeStyle = '#ff6fd8';
        this.diamond(x, y, edge ? 6 : 11); c.stroke();
        if (core.armor <= 0) { c.fillStyle = 'rgba(255,111,216,.75)'; c.fill(); }
        if (!edge) {
          const k = core.armor > 0 ? core.armor / core.armorMax : core.hp / core.max;
          c.fillStyle = core.armor > 0 ? '#e9feff' : '#ff6fd8'; c.fillRect(x - 18, y + 15, 36 * clamp(k, 0, 1), 3);
        }
      }
    }
    // free run: the next ring
    const ring = GAME.nextRing();
    if (ring) {
      this.project(ring, o);
      let x = o.x, y = o.y;
      if (!o.on) { const dx = (o.behind ? -1 : 1) * (o.x - cx), dy = (o.behind ? -1 : 1) * (o.y - cy), l = Math.hypot(dx, dy) || 1; x = cx + dx / l * Math.min(cx, cy) * 0.8; y = cy + dy / l * Math.min(cx, cy) * 0.8; }
      c.strokeStyle = '#ffb347'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, o.on ? 16 : 8, 0, TAU); c.stroke();
      c.font = '11px Consolas, monospace'; c.textAlign = 'center'; c.fillStyle = '#ffd9a0'; c.fillText(Math.round(P.chest.distanceTo(ring)) + ' m', x, y + 30);
    }
    // incoming rockets
    for (const r of WEAP.rockets) {
      if (!r.alive || r.owner !== 'enemy' || r.ridden || r.held) continue;
      const d = r.pos.distanceTo(P.chest);
      if (d > 40) continue;
      this.project(r.pos, o);
      let x = o.x, y = o.y;
      if (!o.on) { const dx = (o.behind ? -1 : 1) * (o.x - cx), dy = (o.behind ? -1 : 1) * (o.y - cy), l = Math.hypot(dx, dy) || 1; x = cx + dx / l * 150; y = cy + dy / l * 150; }
      c.strokeStyle = Math.sin(TIME.frame * 22) > 0 ? '#ff9a3a' : '#ff4a2a'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 10, y + 7); c.lineTo(x - 10, y + 7); c.closePath(); c.stroke();
      if (d < 9) { c.font = '11px Consolas, monospace'; c.textAlign = 'center'; c.fillStyle = '#ffe0c0'; c.fillText('RMB CATCH', x, y + 22); }
    }

    // where the damage came from
    for (const d of this.dirs) {
      if (d.t <= 0) continue;
      d.t -= rdt;
      const ang = Math.atan2(d.x - P.pos.x, d.z - P.pos.z);
      const rel = Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw)) - ang;
      const a = rel - PI / 2;
      c.strokeStyle = `rgba(255,60,70,${clamp(d.t, 0, 0.9)})`; c.lineWidth = 7;
      c.beginPath(); c.arc(cx, cy, 92, a - 0.32, a + 0.32); c.stroke();
    }

    // hit markers
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.t += rdt;
      const dur = m.kind === 'hit' ? 0.16 : m.kind === 'sever' ? 0.34 : 0.55;
      if (m.t > dur) { this.marks.splice(i, 1); continue; }
      const k = m.t / dur;
      c.save(); c.translate(cx, cy); c.rotate(m.a + PI / 4);
      c.globalAlpha = 1 - k * k;
      if (m.kind === 'hit') {
        c.strokeStyle = '#fff'; c.lineWidth = 2;
        for (let j = 0; j < 4; j++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(7, 0); c.lineTo(13, 0); c.stroke(); }
      } else if (m.kind === 'sever') {
        c.strokeStyle = '#ffb43a'; c.lineWidth = 3.5;
        const r = 9 + k * 12;
        for (let j = 0; j < 4; j++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(r, -3); c.lineTo(r + 11, 0); c.lineTo(r, 3); c.stroke(); }
      } else {
        c.strokeStyle = '#ff4fd0'; c.lineWidth = 3;
        const r = 12 + k * 30;
        c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
        c.rotate(-PI / 4);
        this.diamond(0, 0, 10 * (1 - k * 0.5)); c.fillStyle = '#ff9be4'; c.fill();
        for (let j = 0; j < 8; j++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(r + 4, 0); c.lineTo(r + 14, 0); c.stroke(); }
      }
      c.restore();
    }
  },
};

/* ============================ MOTHER ============================ */
const MOTHER = {
  queue: [], t: 0, important: false, speakCD: 0, history: [],
  reset() { this.queue.length = 0; this.t = 0; this.important = false; this.history.length = 0; if (HUD.el.subtitle) HUD.el.subtitle.style.opacity = 0; },
  say(text, delay = 0, important = false) {
    if (delay > 0) { this.queue.push({ text, delay, important }); return; }
    if (this.t > 0 && this.important && !important) return;
    this.show(text, important);
  },
  show(text, important) {
    this.important = important;
    this.t = Math.max(1.8, 1.1 + text.length * 0.05);
    const el = HUD.el.subtitle;
    el.innerHTML = '<b>MOTHER</b>' + text;
    el.style.opacity = 1;
    this.history.push(text);
    if (this.history.length > 40) this.history.shift();
    if (important || this.speakCD <= 0) { SND.speak(text); this.speakCD = 1.6; }
  },
  update(dt) {
    this.speakCD -= dt;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.delay -= dt;
      if (q.delay <= 0) { this.queue.splice(i, 1); if (!(this.t > 0 && this.important && !q.important)) this.show(q.text, q.important); }
    }
    if (this.t > 0) { this.t -= dt; if (this.t <= 0) { HUD.el.subtitle.style.opacity = 0; this.important = false; } }
  },
};
