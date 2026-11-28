// WP-H galaxy map: 3D starfield (canvas 2D, manual perspective) over engine.world.galaxy. Emits 'warp:request' {systemId}.
// Camera/animation are driven purely by the time passed to frame(t) (= engine.time), so it is deterministic for captures.
import { ICON } from './icons.js';
import { clamp, sat, lerp, TAU } from './util.js';

const FONT = 'Bahnschrift,"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif';
const FOV = 50 * Math.PI / 180;

function makeGlow() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.55)'); g.addColorStop(0.4, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
}

function tinted(r, g, b) {
  const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
  const gr = x.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.25, `rgba(${r},${g},${b},.35)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 48, 48); return c;
}

export class GalaxyMap {
  constructor(engine, ui, host) {
    this.engine = engine; this.ui = ui; this.host = host; this.isOpen = false;
    host.innerHTML = `
      <div class="gm"><canvas></canvas></div>
      <div class="gm-top"><div class="h1"><small>NAVIGATION</small>GALAXY MAP</div></div>
      <div class="gm-range"><div class="lab">WARP RANGE</div><div class="big"><span data-r="range">—</span><small>LY</small></div><div class="lab" style="margin-top:7px" data-r="sector"></div></div>
      <div class="pn glass gm-info" data-r="info"></div>
      <div class="gm-act"><div class="why" data-r="why"></div><div class="btn gold dis" data-act="jump" data-r="jump"><span>Initiate warp</span></div></div>
      <div class="gm-keys keys pn" style="left:40px;bottom:26px"><span><kbd>DRAG</kbd>ROTATE</span><span><kbd>RMB</kbd>PAN</span><span><kbd>WHEEL</kbd>ZOOM</span><span><kbd>CLICK</kbd>SELECT</span><span><kbd>F</kbd>LOCAL</span><span><kbd>G</kbd>GALAXY</span><span><kbd>ENTER</kbd>WARP</span></div>
      <div class="gm-legend"><span style="color:#ffb64a"><i></i>CURRENT</span><span style="color:#63e6ff"><i></i>IN RANGE</span><span style="color:#79ffb5"><i></i>VISITED</span><span style="color:#ff4d62"><i></i>OUT OF RANGE</span></div>`;
    this.cv = host.querySelector('canvas'); this.c = this.cv.getContext('2d');
    this.q = (k) => host.querySelector(`[data-r=${k}]`);
    this.glow = makeGlow();
    this.n = 0; this.sel = -1; this.hov = -1; this.cur = -1; this.range = 0; this.t = 0; this._t = -1; this.auto = true;
    this.yaw = 0.6; this.pitch = 0.72; this.dist = 1000; this.fx = 0; this.fy = 0; this.fz = 0; this.tdist = 1000; this.tfx = 0; this.tfy = 0; this.tfz = 0;
    this.sysCache = new Map(); this.nameCache = new Map();
    const cv = this.cv;
    cv.addEventListener('pointerdown', (e) => this.down(e));
    cv.addEventListener('pointermove', (e) => this.move(e));
    cv.addEventListener('pointerup', (e) => this.up(e));
    cv.addEventListener('pointercancel', (e) => this.up(e));
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.auto = false; this.tdist = clamp(this.tdist * Math.exp(e.deltaY * 0.0012), this.minDist, this.maxDist); }, { passive: false });
    cv.addEventListener('dblclick', () => { if (this.hov >= 0) this.focusOn(this.hov, Math.max(this.range * 2.2, this.R * 0.05)); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  resize() {
    const ui = this.ui, w = Math.round(ui.W * ui.s * ui.dpr), h = Math.round(ui.H * ui.s * ui.dpr);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
  }
  // ---- data ------------------------------------------------------------------------------------------------------------
  prepare() {
    const gal = this.gal = this.engine.world?.galaxy, st = gal?.stars;
    this.n = 0; this.sel = this.hov = -1;
    if (!st?.pos) return;
    const pos = this.pos = st.pos, col = st.color, n = this.n = (st.id?.length ?? pos.length / 3), ids = this.ids = st.id;
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < n; i++) { mx += pos[3 * i]; my += pos[3 * i + 1]; mz += pos[3 * i + 2]; }
    mx /= n; my /= n; mz /= n; this.cx0 = mx; this.cy0 = my; this.cz0 = mz;
    let R = 1; for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(pos[3 * i] - mx, pos[3 * i + 1] - my, pos[3 * i + 2] - mz));
    this.R = R; this.minDist = Math.max(3, R * 0.004); this.maxDist = R * 5;
    this.idToIdx = new Map(); for (let i = 0; i < n; i++) this.idToIdx.set(ids ? ids[i] : i, i);
    // colour buckets (4 levels / channel after normalising to the brightest channel)
    const bucket = new Int16Array(n), lists = new Map(); this.bright = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let r = col ? col[3 * i] : 1, g = col ? col[3 * i + 1] : 1, b = col ? col[3 * i + 2] : 1; const m = Math.max(r, g, b, 1e-3);
      this.bright[i] = clamp(0.45 + 0.55 * Math.min(1, m), 0.45, 1);
      r = Math.pow(r / m, 0.8); g = Math.pow(g / m, 0.8); b = Math.pow(b / m, 0.8);
      const k = (Math.round(r * 3) << 4) | (Math.round(g * 3) << 2) | Math.round(b * 3); bucket[i] = k;
      let a = lists.get(k); if (!a) lists.set(k, (a = [])); a.push(i);
    }
    this.buckets = [...lists.entries()].map(([k, a]) => {
      const r = Math.round(55 + 200 * ((k >> 4) & 3) / 3), g = Math.round(55 + 200 * ((k >> 2) & 3) / 3), b = Math.round(55 + 200 * (k & 3) / 3);
      return { style: `rgb(${r},${g},${b})`, sprite: tinted(r, g, b), idx: Int32Array.from(a) };
    });
    this.scr = new Float32Array(n * 3); this.inRange = new Uint8Array(n);
  }
  nameOf(i) { const id = this.ids ? this.ids[i] : i; let s = this.nameCache.get(id); if (s === undefined) { try { s = this.gal.nameOf?.(id) ?? ('STAR ' + id); } catch (e) { s = 'STAR ' + id; } this.nameCache.set(id, s); } return s; }
  sysOf(i) { const id = this.ids ? this.ids[i] : i; let s = this.sysCache.get(id); if (s === undefined) { try { s = this.gal.system?.(id) || null; } catch (e) { s = null; } this.sysCache.set(id, s); } return s; }
  distLy(a, b) { const p = this.pos; return Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]); }

  /** density-adaptive base range: distance to the 8th nearest neighbour of the current star (so the jump range always reaches something) */
  computeRange() {
    const g = this.engine.game, p = this.pos;
    if (this.cur < 0 || !p) { this.range = 0; return; }
    const d = []; const i0 = this.cur;
    for (let i = 0; i < this.n; i++) if (i !== i0) d.push(this.distLy(i0, i));
    d.sort((a, b) => a - b);
    const base = Math.max(d[Math.min(7, d.length - 1)] || 10, this.R * 0.01);
    if (g) g.warpBaseLy = base;
    this.range = g ? g.warpRangeLy() : base * 1.5;
    for (let i = 0; i < this.n; i++) this.inRange[i] = i !== i0 && this.distLy(i0, i) <= this.range ? 1 : 0;
  }
  open() {
    this.isOpen = true; this.resize(); this.prepare();
    const sid = this.engine.world?.system?.desc?.id; this.cur = sid != null && this.idToIdx ? (this.idToIdx.get(sid) ?? -1) : -1;
    this.computeRange();
    this._rangeV = this.engine.game?._v;
    this.q('range').textContent = this.range ? this.range.toFixed(this.range < 100 ? 1 : 0) : '—';
    this.q('sector').textContent = this.n ? `${this.n.toLocaleString('en-US')} SYSTEMS CHARTED` : 'NO CHART DATA';
    if (this.n) {
      if (this.cur >= 0) { this.sel = -1; }
      this.focusGalaxy(true);
    }
    this.auto = true; this.updateInfo();
  }
  close() { this.isOpen = false; this.drag = null; }
  focusGalaxy(snap) {
    this.tfx = this.cx0; this.tfy = this.cy0; this.tfz = this.cz0; this.tdist = this.R * 2.5;
    if (snap) { this.fx = this.tfx; this.fy = this.tfy; this.fz = this.tfz; this.dist = this.tdist; }
  }
  focusOn(i, dist) { const p = this.pos; this.tfx = p[3 * i]; this.tfy = p[3 * i + 1]; this.tfz = p[3 * i + 2]; this.tdist = clamp(dist, this.minDist, this.maxDist); this.auto = false; }
  jump() {
    if (this.sel < 0 || this.sel === this.cur || !this.canJump()) { this.engine.audio?.play?.('deny'); return; }
    const id = this.ids ? this.ids[this.sel] : this.sel;
    this.engine.emit('warp:request', { systemId: id });   // audio + warp controller listen to this
    this.ui.toast('Warp sequence initiated', { kind: 'good', sub: this.nameOf(this.sel).toUpperCase() });
    this.ui.showMenu(null);
  }
  canJump() { return this.sel >= 0 && this.sel !== this.cur && (this.cur < 0 || this.distLy(this.cur, this.sel) <= this.range); }

  // ---- input -----------------------------------------------------------------------------------------------------------
  vp(e) { return [e.clientX / this.ui.s, e.clientY / this.ui.s]; }
  down(e) {
    this.cv.setPointerCapture?.(e.pointerId); const [x, y] = this.vp(e);
    this.drag = { x, y, x0: x, y0: y, pan: e.button === 2 || e.shiftKey, moved: 0 }; this.cv.classList.add('drag'); this.auto = false;
  }
  move(e) {
    const [x, y] = this.vp(e), d = this.drag;
    if (d) {
      const dx = x - d.x, dy = y - d.y; d.x = x; d.y = y; d.moved += Math.abs(dx) + Math.abs(dy);
      if (d.pan) {
        const k = this.dist * 0.0016; const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
        // right = (cosY,0,-sinY); camUp = cross(right, f)
        const ux = -sp * sy, uy = cp, uz = -sp * cy;
        this.tfx += (-cy * dx + ux * dy) * k; this.tfy += uy * dy * k; this.tfz += (sy * dx + uz * dy) * k;
        this.fx = this.tfx; this.fy = this.tfy; this.fz = this.tfz;
      } else { this.yaw -= dx * 0.0052; this.pitch = clamp(this.pitch + dy * 0.0052, 0.04, 1.52); }
    } else { this.mx = x; this.my = y; this.hov = this.pick(x, y); }
  }
  up(e) {
    const d = this.drag; this.drag = null; this.cv.classList.remove('drag'); if (!d) return;
    if (d.moved < 5) { const i = this.pick(d.x0, d.y0); if (i >= 0) { this.select(i); } else if (e.button === 0) { this.select(-1); } }
  }
  pick(x, y) {
    const s = this.scr; let best = -1, bd = 14 * 14;
    for (let i = 0; i < this.n; i++) {
      const sx = s[3 * i]; if (sx !== sx) continue; const dx = sx - x, dy = s[3 * i + 1] - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  select(i) {
    this.sel = i; this.updateInfo(); this.engine.audio?.play?.(i >= 0 ? 'ui_click' : 'ui_hover');
  }
  onKey(ev) {
    const k = ev.code;
    if (k === 'KeyF') { if (this.cur >= 0) this.focusOn(this.cur, Math.max(this.range * 2.6, this.R * 0.05)); return true; }
    if (k === 'KeyG' || k === 'Home') { this.focusGalaxy(false); this.auto = true; return true; }
    if (k === 'Enter') { this.jump(); return true; }
    if (k === 'ArrowLeft') { this.yaw += 0.12; this.auto = false; return true; }
    if (k === 'ArrowRight') { this.yaw -= 0.12; this.auto = false; return true; }
    if (k === 'ArrowUp') { this.pitch = clamp(this.pitch + 0.08, 0.04, 1.52); return true; }
    if (k === 'ArrowDown') { this.pitch = clamp(this.pitch - 0.08, 0.04, 1.52); return true; }
    if (k === 'Equal' || k === 'NumpadAdd') { this.tdist = clamp(this.tdist * 0.8, this.minDist, this.maxDist); return true; }
    if (k === 'Minus' || k === 'NumpadSubtract') { this.tdist = clamp(this.tdist * 1.25, this.minDist, this.maxDist); return true; }
    return false;
  }

  // ---- info panel ------------------------------------------------------------------------------------------------------
  updateInfo() {
    const info = this.q('info'), why = this.q('why'), btn = this.q('jump');
    if (!this.n) { info.innerHTML = '<div class="tag"><i></i>NO DATA</div><div class="empty">NO GALAXY CHART IS LOADED.</div>'; btn.classList.add('dis'); why.textContent = ''; return; }
    const cur = this.cur >= 0 ? this.nameOf(this.cur) : 'UNKNOWN';
    if (this.sel < 0) {
      info.innerHTML = `<div class="tag"><i></i>CURRENT SYSTEM</div><div class="nm">${cur.toUpperCase()}</div><div class="sub">CLICK A STAR TO PLOT A ROUTE</div>
        <div class="hr"></div><div class="kv"><span>CHARTED</span><b>${this.n.toLocaleString('en-US')}</b></div><div class="kv"><span>VISITED</span><b>${this.engine.game?.visited?.size ?? 0}</b></div>
        <div class="kv"><span>IN RANGE</span><b>${this.countInRange()}</b></div>`;
      btn.classList.add('dis'); why.textContent = 'SELECT A DESTINATION'; why.style.color = ''; return;
    }
    const i = this.sel, sys = this.sysOf(i), d = this.cur >= 0 ? this.distLy(this.cur, i) : 0, ok = this.canJump(), vis = this.engine.game?.visited?.has(this.ids ? this.ids[i] : i);
    // cheap per-star data straight from galaxy.stars (class index / temperature / danger) as a fallback when the full SystemDesc is unavailable
    const st = this.gal.stars, id = this.ids ? this.ids[i] : i;
    const cls = sys?.star?.cls ?? (st.cls ? 'OBAFGKM'[st.cls[i]] : null), temp = sys?.star?.temperature ?? sys?.star?.temp ?? (st.temp ? st.temp[i] : 0);
    const dl = Math.round(sat(sys?.danger ?? (st.danger ? st.danger[i] : 0)) * 5);
    let pips = ''; for (let k = 0; k < 5; k++) pips += `<i class="${k < dl ? 'on' : ''}"></i>`;
    info.innerHTML = `<div class="tag"><i></i>${i === this.cur ? 'CURRENT SYSTEM' : 'DESTINATION'}<em style="order:2">#${id}</em></div><div class="nm">${this.nameOf(i).toUpperCase()}</div>
      <div class="sub">${cls ? `${cls}-CLASS${st.giant && st.giant[i] ? ' GIANT' : ' STAR'} · ${Math.round(temp || 0)} K` : 'UNSURVEYED'}</div><div class="hr"></div>
      <div class="kv"><span>DISTANCE</span><b>${d.toFixed(1)} LY</b></div>
      <div class="kv"><span>THREAT</span><b><span class="pips d${dl}">${pips}</span></b></div>
      <div class="kv"><span>PLANETS</span><b>${sys?.planets ? sys.planets.length : '—'}</b></div>
      <div class="kv"><span>STATUS</span><b style="color:${vis ? '#79ffb5' : '#ffb64a'}">${vis ? 'VISITED' : 'UNEXPLORED'}</b></div>`;
    btn.classList.toggle('dis', !ok);
    why.textContent = i === this.cur ? 'YOU ARE HERE' : ok ? `ROUTE CLEAR  ·  ${d.toFixed(1)} LY` : 'OUT OF RANGE  ·  UPGRADE WARP CORE';
    why.style.color = ok ? '#63e6ff' : i === this.cur ? '' : '#ff7d8c';
  }
  countInRange() { let c = 0; for (let i = 0; i < this.n; i++) c += this.inRange[i]; return c; }

  // ---- render ----------------------------------------------------------------------------------------------------------
  frame(t) {
    if (!this.isOpen) return;
    const ui = this.ui, c = this.c, W = ui.W, H = ui.H; this.t = t;
    if (this.cv.width < 8) this.resize();
    const dt = this._t < 0 ? 0 : clamp(t - this._t, 0, 0.1); this._t = t;
    c.setTransform(ui.dpr * ui.s, 0, 0, ui.dpr * ui.s, 0, 0); c.clearRect(0, 0, W, H);
    if (!this.n) { c.fillStyle = 'rgba(99,230,255,.5)'; c.font = `600 13px ${FONT}`; c.textAlign = 'center'; c.fillText('NO GALAXY DATA', W / 2, H / 2); return; }
    // smooth camera (engine-time driven)
    const k = 1 - Math.exp(-dt * 6);
    this.fx += (this.tfx - this.fx) * k; this.fy += (this.tfy - this.fy) * k; this.fz += (this.tfz - this.fz) * k; this.dist += (this.tdist - this.dist) * k;
    if (this.auto) this.yaw += dt * 0.045;
    if (this.engine.game && this._rangeV !== this.engine.game._v) { this._rangeV = this.engine.game._v; this.computeRange(); this.q('range').textContent = this.range.toFixed(this.range < 100 ? 1 : 0); this.updateInfo(); }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dx = cp * sy, dy = sp, dz = cp * cy;                       // focus -> camera
    const camx = this.fx + dx * this.dist, camy = this.fy + dy * this.dist, camz = this.fz + dz * this.dist;
    const fx = -dx, fy = -dy, fz = -dz, rx = cy, ry = 0, rz = -sy;
    const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;   // up = cross(f, right)... sign fixed below
    const UX = -ux, UY = -uy, UZ = -uz;
    const focal = (H / 2) / Math.tan(FOV / 2), hx = W / 2, hy = H / 2 + 6;
    this.cam = { camx, camy, camz, fx, fy, fz, rx, ry, rz, ux: UX, uy: UY, uz: UZ, focal, hx, hy };
    const proj = (px, py, pz, o) => {
      const vx = px - camx, vy = py - camy, vz = pz - camz, z = vx * fx + vy * fy + vz * fz; if (z < this.dist * 0.02 + 0.01) return false;
      o.x = hx + (vx * rx + vy * ry + vz * rz) / z * focal; o.y = hy - (vx * UX + vy * UY + vz * UZ) / z * focal; o.z = z; return true;
    };
    this._proj = proj;
    const o = this._o || (this._o = { x: 0, y: 0, z: 0 }), o2 = this._o2 || (this._o2 = { x: 0, y: 0, z: 0 });

    // galactic glow + grid
    if (proj(this.cx0, this.cy0, this.cz0, o)) {
      const rr = this.R * 1.15 / o.z * focal;
      c.save(); c.translate(o.x, o.y); c.scale(1, Math.max(0.1, sp));
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rr);
      g.addColorStop(0, 'rgba(120,190,255,.22)'); g.addColorStop(0.18, 'rgba(70,130,220,.12)'); g.addColorStop(0.55, 'rgba(60,90,200,.05)'); g.addColorStop(1, 'rgba(40,60,160,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.fill(); c.restore();
    }
    c.lineWidth = 1;
    for (let r = 1; r <= 4; r++) {
      const rad = this.R * r / 4; c.strokeStyle = `rgba(99,230,255,${r === 4 ? 0.2 : 0.1})`; c.beginPath(); let first = true;
      for (let a = 0; a <= 72; a++) { const an = a / 72 * TAU; if (proj(this.cx0 + Math.cos(an) * rad, this.cy0, this.cz0 + Math.sin(an) * rad, o)) { if (first) { c.moveTo(o.x, o.y); first = false; } else c.lineTo(o.x, o.y); } else first = true; }
      c.stroke();
    }
    c.strokeStyle = 'rgba(99,230,255,.07)'; c.beginPath();
    for (let a = 0; a < 12; a++) { const an = a / 12 * TAU; if (proj(this.cx0, this.cy0, this.cz0, o) && proj(this.cx0 + Math.cos(an) * this.R, this.cy0, this.cz0 + Math.sin(an) * this.R, o2)) { c.moveTo(o.x, o.y); c.lineTo(o2.x, o2.y); } }
    c.stroke();

    // stars
    const pos = this.pos, scr = this.scr, n = this.n, ws = this.R * 0.0034, inr = this.inRange, br = this.bright, near = this.dist * 0.02 + 0.01, dmax = this.dist + this.R * 1.6;
    c.globalCompositeOperation = 'lighter';
    for (const B of this.buckets) {
      c.fillStyle = B.style; const idx = B.idx;
      for (let j = 0; j < idx.length; j++) {
        const i = idx[j], i3 = 3 * i, vx = pos[i3] - camx, vy = pos[i3 + 1] - camy, vz = pos[i3 + 2] - camz, z = vx * fx + vy * fy + vz * fz;
        if (z < near) { scr[i3] = NaN; continue; }
        const sx = hx + (vx * rx + vy * ry + vz * rz) / z * focal, sy2 = hy - (vx * UX + vy * UY + vz * UZ) / z * focal;
        if (sx < -10 || sx > W + 10 || sy2 < -10 || sy2 > H + 10) { scr[i3] = NaN; continue; }
        scr[i3] = sx; scr[i3 + 1] = sy2; scr[i3 + 2] = z;
        let s = clamp(ws / z * focal * (0.7 + br[i]), 0.9, 6.5);
        let a = clamp(1.25 - (z - this.dist * 0.4) / dmax, 0.25, 1) * (0.55 + 0.45 * br[i]);
        if (inr[i]) { a = Math.min(1, a * 1.5 + 0.25); s += 0.7; }
        c.globalAlpha = a;
        if (s > 2.6) { const r2 = s * 1.7; c.drawImage(B.sprite, sx - r2, sy2 - r2, r2 * 2, r2 * 2); c.globalAlpha = Math.min(1, a + 0.2); c.fillStyle = '#fff'; c.fillRect(sx - 0.9, sy2 - 0.9, 1.8, 1.8); c.fillStyle = B.style; }
        else c.fillRect(sx - s / 2, sy2 - s / 2, s, s);
      }
    }
    // soft haze: tinted sprites on every other star give the dense core / arms a nebular glow
    c.globalAlpha = 0.085;
    for (const B of this.buckets) {
      const idx = B.idx, sp = B.sprite;
      for (let j = 0; j < idx.length; j += 2) { const i = idx[j], sx = scr[3 * i]; if (sx !== sx) continue; const r = clamp(ws / scr[3 * i + 2] * focal * 7, 4, 17); c.drawImage(sp, sx - r, scr[3 * i + 1] - r, r * 2, r * 2); }
    }
    c.globalAlpha = 1;
    // glows for important stars
    const glow = (i, r, a, col) => {
      const sx = scr[3 * i]; if (sx !== sx) return;
      c.globalAlpha = a; c.drawImage(this.glow, sx - r, scr[3 * i + 1] - r, r * 2, r * 2); c.globalAlpha = 1;
    };
    // range sphere (three great circles) around the current system
    if (this.cur >= 0 && this.range > 0) {
      const p0 = this.cur * 3, X = pos[p0], Y = pos[p0 + 1], Z = pos[p0 + 2], R = this.range;
      c.setLineDash([5, 6]); c.lineDashOffset = -t * 8;
      for (let k2 = 0; k2 < 3; k2++) {
        c.strokeStyle = k2 === 0 ? 'rgba(99,230,255,.55)' : 'rgba(99,230,255,.22)'; c.lineWidth = k2 === 0 ? 1.4 : 1; c.beginPath(); let first = true;
        for (let a = 0; a <= 96; a++) {
          const an = a / 96 * TAU, ca = Math.cos(an) * R, sa = Math.sin(an) * R;
          const ok = k2 === 0 ? proj(X + ca, Y, Z + sa, o) : k2 === 1 ? proj(X + ca, Y + sa, Z, o) : proj(X, Y + ca, Z + sa, o);
          if (ok) { if (first) { c.moveTo(o.x, o.y); first = false; } else c.lineTo(o.x, o.y); } else first = true;
        }
        c.stroke();
      }
      c.setLineDash([]);
    }
    // visited
    const vis = this.engine.game?.visited;
    if (vis) for (const id of vis) { const i = this.idToIdx.get(id); if (i !== undefined && scr[3 * i] === scr[3 * i]) { glow(i, 10, 0.6); c.strokeStyle = 'rgba(121,255,181,.9)'; c.lineWidth = 1.2; c.beginPath(); c.arc(scr[3 * i], scr[3 * i + 1], 5, 0, TAU); c.stroke(); } }
    c.globalCompositeOperation = 'source-over';
    // route
    if (this.cur >= 0 && this.sel >= 0 && this.sel !== this.cur) {
      const a = this.cur * 3, b = this.sel * 3, ok = this.canJump();
      if (proj(pos[a], pos[a + 1], pos[a + 2], o) && proj(pos[b], pos[b + 1], pos[b + 2], o2)) {
        const col = ok ? '99,230,255' : '255,77,98';
        c.lineCap = 'round'; c.strokeStyle = `rgba(${col},.16)`; c.lineWidth = 7; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o2.x, o2.y); c.stroke();
        c.strokeStyle = `rgba(${col},.95)`; c.lineWidth = 1.8; c.setLineDash([9, 7]); c.lineDashOffset = -t * 40; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o2.x, o2.y); c.stroke(); c.setLineDash([]);
        c.font = `700 12px ${FONT}`; c.textAlign = 'left'; c.fillStyle = `rgba(${col},1)`; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 4;
        c.fillText(this.distLy(this.cur, this.sel).toFixed(1) + ' LY', (o.x + o2.x) / 2 + 12, (o.y + o2.y) / 2 + 5); c.shadowBlur = 0;
      }
    }
    // markers
    const mark = (i, col, r, label, bracket) => {
      const sx = scr[3 * i]; if (sx !== sx) return; const sy3 = scr[3 * i + 1];
      c.strokeStyle = `rgba(${col},.95)`; c.fillStyle = `rgba(${col},1)`; c.lineWidth = 1.6; c.shadowColor = `rgba(${col},1)`; c.shadowBlur = 8;
      if (bracket) { const L = r * 0.55; c.beginPath(); for (const [a, b2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(sx + a * r, sy3 + b2 * (r - L)); c.lineTo(sx + a * r, sy3 + b2 * r); c.lineTo(sx + a * (r - L), sy3 + b2 * r); } c.stroke(); }
      else { c.beginPath(); c.arc(sx, sy3, r, 0, TAU); c.stroke(); }
      c.shadowBlur = 0;
      if (label) { c.font = `700 12px ${FONT}`; c.textAlign = 'left'; c.fillStyle = `rgba(${col},1)`; c.fillText(label, sx + r + 8, sy3 + 4); }
    };
    if (this.cur >= 0) { glow(this.cur, 22, 0.9); mark(this.cur, '255,182,74', 9 + 2 * Math.sin(t * 3), this.nameOf(this.cur).toUpperCase() + '  ·  YOU ARE HERE'); }
    if (this.sel >= 0 && this.sel !== this.cur) { glow(this.sel, 20, 0.8); mark(this.sel, this.canJump() ? '99,230,255' : '255,100,115', 13, this.nameOf(this.sel).toUpperCase(), true); }
    if (this.hov >= 0 && this.hov !== this.sel && this.hov !== this.cur) { mark(this.hov, '220,245,255', 8, null); const sx = scr[3 * this.hov], sy4 = scr[3 * this.hov + 1]; c.font = `600 11px ${FONT}`; c.textAlign = 'left'; c.fillStyle = 'rgba(230,248,255,.95)'; c.fillText(this.nameOf(this.hov), sx + 14, sy4 + 4); }
    // contextual labels when zoomed in
    if (this.dist < this.R * 0.55) {
      c.font = `600 10.5px ${FONT}`; c.textAlign = 'left'; let cnt = 0;
      for (let i = 0; i < n && cnt < 16; i++) {
        const sx = scr[3 * i]; if (sx !== sx || i === this.cur || i === this.sel || i === this.hov) continue;
        if (scr[3 * i + 2] > this.dist * 1.15) continue;
        if (sx < 30 || sx > W - 30 || scr[3 * i + 1] < 60 || scr[3 * i + 1] > H - 90) continue;
        c.fillStyle = inr[i] ? 'rgba(160,235,255,.85)' : 'rgba(150,185,210,.55)'; c.fillText(this.nameOf(i), sx + 7, scr[3 * i + 1] + 3); cnt++;
      }
    }
    // vignette hint ring at the focus
    c.globalAlpha = 1;
  }
}
