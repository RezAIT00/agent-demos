// ---------------------------------------------------------------------------
// The rigging is data: named fittings (pins, deadeyes, blocks, cleats, spar
// points, sail points, hitches) and lines that run between them. Moving
// fittings are functions of the rig state, so every line follows the yards and
// the cloth. __rigCheck() walks the whole description and verifies it.
// ---------------------------------------------------------------------------
class RigDesc {
  constructor() { this.fits = new Map(); this.ropes = []; this.rails = {}; this.fitList = []; }
  fit(id, type, pos, attach) {
    if (this.fits.has(id)) throw new Error('duplicate fitting ' + id);
    const f = { id, type, fn: typeof pos === 'function' ? pos : null, p: typeof pos === 'function' ? V3() : pos.clone(), attach: attach || null, used: 0, dir: V3(0, 1, 0) };
    this.fits.set(id, f); this.fitList.push(f);
    return id;
  }
  P(id) { const f = this.fits.get(id); if (!f) throw new Error('no fitting ' + id); return f.p; }
  rope(name, kind, nodes, r, o = {}) {
    for (const n of nodes) { const f = this.fits.get(n); if (!f) throw new Error(`rope ${name}: no fitting ${n}`); f.used++; }
    const rope = { name, kind, nodes, r, sag: o.sag || 0, seg: o.seg || (o.sag ? 8 : 1), sail: o.sail || null, mat: o.mat !== undefined ? o.mat : (kind === 'standing' || kind === 'ratline' || kind === 'lanyard' ? 0 : 1), slackFn: o.slackFn || null, group: o.group || null };
    rope.dynamic = nodes.some(n => this.fits.get(n).fn) || !!o.slackFn || !!o.group;
    this.ropes.push(rope);
    return rope;
  }
  // belaying-pin rails: pins are handed out in order
  addRail(name, pts, kind) { this.rails[name] = { name, pts, kind, next: 0, pins: pts.map((p, i) => this.fit(`pin:${name}:${i}`, 'pin', p, { type: 'rail', rail: name })) }; }
  pin(name) {
    const r = this.rails[name];
    if (!r) throw new Error('no rail ' + name);
    if (r.next >= r.pins.length) throw new Error('pin rail full: ' + name);
    return r.pins[r.next++];
  }
}

// spar axis queries for attaching blocks
function sparPointOnMast(m, y, sec, side, dx = 0, out = 0.0) {
  const M = MASTS[m];
  const r = sec === 0 ? M.r * lerp(1, 0.8, y / M.cap) : sec === 1 ? M.r * 0.52 : M.r * 0.28;
  return V3(mastXAt(m, y, sec) + dx, y, side * (r + out));
}

function buildPinRails(R) {
  const along = (x0, x1, n, side, yFn, inset) => Array.from({ length: n }, (_, i) => { const x = lerp(x0, x1, i / (n - 1)); const y = yFn(x); return V3(x, y, side * (hullHalf(x, y) - inset)); });
  const SN = s => (s < 0 ? 'P' : 'S');
  for (const side of [-1, 1]) {
    const w = SN(side);
    R.addRail('foreSide' + w, along(15.0, 8.4, 18, side, x => sheerY(x) + 0.98, 0.46), 'bulwark');
    R.addRail('mainSide' + w, along(-1.8, -8.8, 19, side, x => sheerY(x) + 0.98, 0.46), 'bulwark');
    R.addRail('waistFwd' + w, along(4.8, 1.0, 11, side, x => sheerY(x) + 0.98, 0.46), 'bulwark');
    R.addRail('waistAft' + w, along(-10.2, -15.2, 14, side, x => sheerY(x) + 0.98, 0.46), 'bulwark');
    R.addRail('mizzenSide' + w, along(-20.2, -25.8, 18, side, x => poopY(x) + 0.82, 0.46), 'bulwark');
    R.addRail('quarter' + w, along(-26.2, -29.5, 11, side, x => poopY(x) + 0.82, 0.46), 'bulwark');
    R.addRail('focs' + w, along(21.3, 26.2, 15, side, x => focsY(x) + 0.78, 0.5), 'bulwark');
  }
  // fife rails around the foot of each mast
  for (const m of ['fore', 'main', 'mizzen']) {
    const yb = m === 'mizzen' ? poopY(MASTS[m].x0) : sheerY(MASTS[m].x0);
    const cx = mastXAt(m, yb + 1), y = yb + 1.08;
    R.addRail(m + 'FifeAft', Array.from({ length: 12 }, (_, i) => V3(cx - 1.02, y, -0.99 + i * 0.18)), 'fife');
    for (const side of [-1, 1]) R.addRail(m + 'Fife' + SN(side), Array.from({ length: 7 }, (_, i) => V3(cx - 0.82 + i * 0.2, y, side * 1.1)), 'fife');
  }
  // spare eyebolts / cleats used by headsail gear
  for (const side of [-1, 1]) R.addRail('bowRail' + SN(side), Array.from({ length: 9 }, (_, i) => { const x = 26.6 + i * 0.33; return V3(x, focsY(x) + 0.72, side * Math.max(hullHalf(x, focsY(x)) - 0.55, 0.5)); }), 'bulwark');
}

function buildRailGeo(G, R) {
  for (const rail of Object.values(R.rails)) {
    const pts = rail.pts.map(p => V3(p.x, p.y - 0.085, p.z));
    const a = pts[0], b = pts[pts.length - 1];
    const ext = V3().subVectors(b, a).normalize().multiplyScalar(0.14);
    sweepRect(G, [a.clone().sub(ext), ...pts.slice(1, -1), b.clone().add(ext)], 0.15, 0.075, { mat: MAT.VARNISH });
    if (rail.kind === 'fife') {
      for (const p of [pts[0], pts[pts.length - 1], pts[pts.length >> 1]]) {
        const yb = walkDeckY(p.x, p.z);
        turnedPost(G, V3(p.x, yb, p.z), p.y - yb - 0.02, 0.062, MAT.VARNISH);
      }
    } else {
      for (let i = 0; i < pts.length; i += 3) {
        const p = pts[i], side = Math.sign(p.z), zw = side * (hullHalf(p.x, p.y - 0.1) - 0.14);
        G.box(0.075, 0.07, Math.abs(zw - p.z) + 0.04, mT(p.x + 0.12, p.y - 0.06, (zw + p.z) / 2), { mat: MAT.BLACKWOOD });
      }
    }
    // belaying pins
    rail.pts.forEach(p => {
      G.lathe([[0, -0.3], [0.016, -0.29], [0.024, -0.2], [0.018, -0.11], [0.031, -0.1], [0.031, -0.07], [0.021, -0.055], [0.019, 0.03], [0.03, 0.07], [0.024, 0.115], [0, 0.125]], 8, mT(p.x, p.y, p.z), { mat: MAT.SPAR });
    });
  }
}

// the spare end of each belayed line, hung in a coil on its pin
function buildPinCoils(G, R) {
  const rnd = mulberry32(771);
  for (const f of R.fitList) {
    if (f.type !== 'pin' || !f.used) continue;
    const p = f.p, along = Math.abs(p.z) > 1.2 ? V3(1, 0, 0) : (Math.abs(p.z) > 1.05 ? V3(1, 0, 0) : V3(0, 0, 1));
    const out = Math.abs(p.z) > 1.15 ? V3(0, 0, -Math.sign(p.z)) : V3(-1, 0, 0);
    const base = p.clone().addScaledVector(out, 0.06);
    for (let k = 0; k < 3; k++) {
      const w = 0.075 + rnd() * 0.05, h = 0.34 + rnd() * 0.22, off = (k - 1) * 0.018;
      const loop = [];
      for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; loop.push(base.clone().addScaledVector(along, Math.sin(a) * w * (0.6 + 0.4 * (1 - Math.cos(a)) / 2)).addScaledVector(out, off).add(V3(0, -0.02 - (1 - Math.cos(a)) / 2 * h, 0))); }
      G.tube(loop, 0.0135, 5, { mat: MAT.HEMP, caps: false });
    }
    for (let t = 0; t < 2; t++) G.add(new THREE.TorusGeometry(0.03, 0.014, 5, 10), mAt(V3(p.x, p.y + 0.015 + t * 0.035, p.z), Math.PI / 2 + (t ? 0.5 : -0.5)), { mat: MAT.HEMP });
  }
}

// flemished and coiled falls lying on the deck
function buildDeckCoils(G) {
  const flat = (x, z, r0, r1, turns) => {
    const pts = [];
    for (let i = 0; i <= turns * 26; i++) { const t = i / (turns * 26), a = t * turns * TAU, r = lerp(r0, r1, t); const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; pts.push(V3(px, walkDeckY(px, pz) + 0.022, pz)); }
    G.tube(pts, 0.019, 5, { mat: MAT.HEMP });
  };
  flat(-12.2, -3.0, 0.07, 0.42, 8); flat(7.4, 3.5, 0.07, 0.36, 7); flat(-24.8, 2.9, 0.06, 0.34, 7); flat(14.0, -3.1, 0.06, 0.38, 7);
  const rnd = mulberry32(99);
  for (const [x, z] of [[-4.3, -3.9], [12.9, 3.2], [-15.0, 2.4], [22.9, -2.4], [-22.6, -3.2], [4.0, -3.6]]) {
    for (let k = 0; k < 5; k++) {
      const pts = [];
      const r = 0.26 + rnd() * 0.1, ox = (rnd() - 0.5) * 0.1, oz = (rnd() - 0.5) * 0.1;
      for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU; const px = x + ox + Math.cos(a) * r, pz = z + oz + Math.sin(a) * r * 0.85; pts.push(V3(px, walkDeckY(px, pz) + 0.025 + k * 0.03 + 0.012 * Math.sin(a * 3 + k), pz)); }
      G.tube(pts, 0.019, 5, { mat: MAT.HEMP, caps: false });
    }
  }
}

function buildStandingRigging(R, G) {
  const SN = s => (s < 0 ? 'P' : 'S');
  const TAR = 0.0;
  for (const m of Object.keys(MASTS)) {
    const M = MASTS[m];
    const chanY = x => (m === 'mizzen' ? poopY(x) + 0.12 : sheerY(x) + 0.78);
    for (const side of [-1, 1]) {
      const w = SN(side);
      // channel boards with their chainplates
      const n = M.nShroud, nBack = 4;
      const x0 = M.x0 - 0.55, step = 0.66;
      const chanPts = []; for (let i = 0; i <= 12; i++) { const x = lerp(x0 + 0.45, x0 - (n + nBack - 1) * step - 0.45, i / 12); chanPts.push(V3(x, chanY(x) - 0.1, side * (hullHalf(x, chanY(x)) + 0.2))); }
      sweepRect(G, chanPts, 0.46, 0.11, { mat: MAT.BLACKWOOD });
      const deadeyePair = (key, x, head) => {
        const yc = chanY(x), z = side * (hullHalf(x, yc) + 0.36);
        const lower = V3(x, yc + 0.1, z);
        const dir = V3().subVectors(head, lower).normalize();
        const upper = lower.clone().addScaledVector(dir, 0.56);
        const lo = R.fit(`de:${m}${w}:${key}:lo`, 'deadeye', lower, { type: 'chainplate', x, y: yc, z });
        const up = R.fit(`de:${m}${w}:${key}:up`, 'deadeye', upper, { type: 'lanyard', other: lo });
        R.fits.get(lo).dir.copy(dir); R.fits.get(up).dir.copy(dir);
        for (let s = -1; s <= 1; s++) {
          const o = V3(s * 0.045, 0, 0);
          R.rope(`lanyard ${m} ${w} ${key} ${s}`, 'lanyard', [up, lo], 0.0085, { group: null }).offset = o;
        }
        // chainplate iron down the topsides
        const yb = yc - 0.95;
        G.tube([lower.clone().add(V3(0, -0.06, 0)), V3(x, yc - 0.18, side * (hullHalf(x, yc) + 0.4)), V3(x - dir.x * 0.4, yb, side * (hullHalf(x, yb) + 0.05))], 0.028, 6, { mat: MAT.IRON, flat: 0.55 });
        G.box(0.09, 0.09, 0.05, mT(x - dir.x * 0.4, yb, side * (hullHalf(x, yb) + 0.05)), { mat: MAT.IRON });
        return up;
      };
      // lower shrouds with ratlines
      const lowerHeads = [];
      for (let i = 0; i < n; i++) {
        const x = x0 - i * step;
        const head = sparPointOnMast(m, M.top - 0.22 - (i % 2) * 0.09, 0, side, -0.05 * (i % 3), 0.05);
        const hid = R.fit(`mh:${m}${w}:low${i}`, 'eyebolt', head, { type: 'mast', mast: m, sec: 0 });
        const de = deadeyePair('s' + i, x, head);
        R.rope(`shroud ${m} ${w} ${i}`, 'standing', [hid, de], 0.032);
        lowerHeads.push([de, hid]);
      }
      const ratlines = (pairs, yStart, yEnd, tag, spacing = 0.385) => {
        let k = 0;
        for (let y = yStart; y < yEnd; y += spacing, k++) {
          const ids = pairs.map(([a, b], i) => {
            const pa = R.P(a), pb = R.P(b);
            const t = (y - pa.y) / (pb.y - pa.y);
            if (t < 0.01 || t > 0.995) return null;
            return R.fit(`hit:${m}${w}:${tag}:${k}:${i}`, 'hitch', V3().lerpVectors(pa, pb, t), { type: 'rope', a, b });
          }).filter(Boolean);
          if (ids.length > 1) R.rope(`ratline ${m} ${w} ${tag} ${k}`, 'ratline', ids, 0.0105, { sag: 0.012, seg: 3 });
        }
      };
      const deckY0 = m === 'mizzen' ? poopY(M.x0) : sheerY(M.x0);
      ratlines(lowerHeads, deckY0 + 2.25, M.top - 1.05, 'low');
      // top rim deadeyes, futtock shrouds and topmast shrouds
      const topHeads = [], futFrom = [];
      for (let i = 0; i < 4; i++) {
        const cx = mastXAt(m, M.top);
        const rim = V3(cx + 0.15 - i * 0.24, M.top + 0.1, side * (M.topW - 0.05));
        const rid = R.fit(`top:${m}${w}:rim${i}`, 'deadeye', rim, { type: 'top', mast: m });
        const head = sparPointOnMast(m, M.tm - 0.18, 1, side, -0.04 * i, 0.04);
        const hid = R.fit(`mh:${m}${w}:tm${i}`, 'eyebolt', head, { type: 'mast', mast: m, sec: 1 });
        R.rope(`topmast shroud ${m} ${w} ${i}`, 'standing', [hid, rid], 0.023);
        topHeads.push([rid, hid]);
        const [lde, lhd] = lowerHeads[Math.min(i + 1, lowerHeads.length - 1)];
        const pa = R.P(lde), pb = R.P(lhd), t = (M.top - 2.0 - pa.y) / (pb.y - pa.y);
        const fid = R.fit(`fut:${m}${w}:${i}`, 'hitch', V3().lerpVectors(pa, pb, t), { type: 'rope', a: lde, b: lhd });
        R.rope(`futtock shroud ${m} ${w} ${i}`, 'standing', [rid, fid], 0.019);
        futFrom.push([fid, rid]);
      }
      ratlines(futFrom, M.top - 1.75, M.top - 0.2, 'fut', 0.36);
      ratlines(topHeads, M.top + 0.75, M.tm - 0.9, 'tm');
      // topgallant shrouds spread by the crosstrees
      const tgHeads = [];
      for (let i = 0; i < 3; i++) {
        const cx = mastXAt(m, M.tm, 1);
        const ct = R.fit(`ct:${m}${w}:${i}`, 'eyebolt', V3(cx + 0.3 - i * 0.24, M.tm + 0.03, side * 1.08), { type: 'crosstree', mast: m });
        const head = sparPointOnMast(m, M.tg - 0.1, 2, side, -0.03 * i, 0.03);
        const hid = R.fit(`mh:${m}${w}:tg${i}`, 'eyebolt', head, { type: 'mast', mast: m, sec: 2 });
        R.rope(`topgallant shroud ${m} ${w} ${i}`, 'standing', [hid, ct], 0.016);
        const back = R.fit(`ctfoot:${m}${w}:${i}`, 'eyebolt', V3(mastXAt(m, M.top) + 0.1 - i * 0.2, M.top + 0.08, side * (M.topW * 0.62)), { type: 'top', mast: m });
        R.rope(`topgallant futtock ${m} ${w} ${i}`, 'standing', [ct, back], 0.013);
        tgHeads.push([ct, hid]);
      }
      ratlines(tgHeads, M.tm + 0.55, M.tg - 1.2, 'tg', 0.4);
      // backstays
      const backs = [[M.tm - 0.05, 1, 0], [M.tm - 0.28, 1, 1], [M.tg - 0.02, 2, 2], [M.truck - 0.85, 2, 3]];
      backs.forEach(([y, sec, i]) => {
        const head = sparPointOnMast(m, y, sec, side, 0, 0.05);
        const hid = R.fit(`mh:${m}${w}:bk${i}`, 'eyebolt', head, { type: 'mast', mast: m, sec });
        const de = deadeyePair('b' + i, x0 - (n + i) * step, head);
        R.rope(`backstay ${m} ${w} ${i}`, 'standing', [hid, de], i < 2 ? 0.026 : i === 2 ? 0.019 : 0.015);
      });
    }
  }
  // ---- fore-and-aft stays ----
  const onMast = (id, m, y, sec, dx = 0.0) => R.fit(id, 'eyebolt', mastPt(m, y, sec, 0, dx + (sec === 0 ? MASTS[m].r * 0.85 : sec === 1 ? MASTS[m].r * 0.5 : MASTS[m].r * 0.25)), { type: 'mast', mast: m, sec });
  const onMastAft = (id, m, y, sec) => R.fit(id, 'eyebolt', mastPt(m, y, sec, 0, -(sec === 0 ? MASTS[m].r * 0.85 : sec === 1 ? MASTS[m].r * 0.5 : MASTS[m].r * 0.25)), { type: 'mast', mast: m, sec });
  const onSprit = (id, x, dy) => { const p = bowspritAt(x); p.y += dy; return R.fit(id, 'eyebolt', p, { type: 'bowsprit', x }); };
  const stay = (name, a, b, r) => R.rope(name, 'standing', [a, b], r);
  stay('fore stay', onMast('st:foreA', 'fore', MASTS.fore.top - 0.35, 0), onSprit('st:foreB', 35.3, 0.37), 0.045);
  stay('fore topmast stay', onMast('st:ftmA', 'fore', MASTS.fore.tm - 0.12, 1), onSprit('st:ftmB', 41.5, 0.32), 0.032);
  stay('fore topgallant stay', onMast('st:ftgA', 'fore', MASTS.fore.tg - 0.05, 2), onSprit('st:ftgB', 45.0, 0.17), 0.019);
  stay('fore royal stay', onMast('st:froyA', 'fore', MASTS.fore.truck - 0.9, 2), onSprit('st:froyB', 47.7, 0.11), 0.015);
  stay('main stay', onMast('st:mainA', 'main', MASTS.main.top - 0.35, 0), R.fit('st:mainB', 'eyebolt', V3(13.3, sheerY(13.3) + 0.2, 0), { type: 'deck' }), 0.048);
  stay('main topmast stay', onMast('st:mtmA', 'main', MASTS.main.tm - 0.12, 1), onMastAft('st:mtmB', 'fore', MASTS.fore.top + 0.5, 1), 0.034);
  stay('main topgallant stay', onMast('st:mtgA', 'main', MASTS.main.tg - 0.05, 2), onMastAft('st:mtgB', 'fore', MASTS.fore.tm + 0.25, 2), 0.02);
  stay('main royal stay', onMast('st:mroyA', 'main', MASTS.main.truck - 0.9, 2), onMastAft('st:mroyB', 'fore', MASTS.fore.tg + 0.15, 2), 0.015);
  stay('mizzen stay', onMast('st:mizA', 'mizzen', MASTS.mizzen.top - 0.35, 0), onMastAft('st:mizB', 'main', sheerY(-1) + 3.1, 0), 0.038);
  stay('mizzen topmast stay', onMast('st:mzmA', 'mizzen', MASTS.mizzen.tm - 0.12, 1), onMastAft('st:mzmB', 'main', MASTS.main.top - 1.3, 0), 0.027);
  stay('mizzen topgallant stay', onMast('st:mzgA', 'mizzen', MASTS.mizzen.tg - 0.05, 2), onMastAft('st:mzgB', 'main', MASTS.main.top + 3.2, 1), 0.018);
  stay('mizzen royal stay', onMast('st:mzrA', 'mizzen', MASTS.mizzen.truck - 0.85, 2), onMastAft('st:mzrB', 'main', MASTS.main.tm - 1.0, 1), 0.014);
  // bowsprit rigging: bobstays, shrouds, martingale and guys
  const stemEye = (id, y, side = 0) => R.fit(id, 'eyebolt', V3(xStemC(y) + (side ? -0.35 : 0.17), y, side * (side ? hullHalf(xStemC(y) - 0.35, y) + 0.04 : 0)), { type: 'hull' });
  stay('inner bobstay', onSprit('bs:a', 36.2, -0.38), stemEye('bs:b', 0.95), 0.05);
  stay('outer bobstay', onSprit('bs:c', 41.3, -0.3), stemEye('bs:d', 0.45), 0.05);
  for (const side of [-1, 1]) {
    const w = SN(side);
    stay('bowsprit shroud ' + w, onSprit('bsh:a' + w, 41.0, -0.05), R.fit('bsh:b' + w, 'eyebolt', V3(29.6, 2.35, side * (hullHalf(29.6, 2.35) + 0.05)), { type: 'hull' }), 0.03);
    stay('jib-boom guy ' + w, onSprit('jbg:a' + w, 47.4, 0), R.fit('jbg:b' + w, 'eyebolt', V3(27.38, focsY(27.35) + 0.5, side * 5.0), { type: 'cathead' }), 0.016);
  }
  const strikeFit = R.fit('mg:end', 'eyebolt', BOWSPRIT.striker.clone(), { type: 'striker' });
  stay('martingale stay', onSprit('mg:jb', 47.6, -0.08), strikeFit, 0.02);
  stay('flying martingale', onSprit('mg:jb2', 45.0, -0.14), strikeFit, 0.018);
  for (const side of [-1, 1]) stay('martingale backrope ' + SN(side), strikeFit, stemEye('mg:hull' + SN(side), 2.05, side), 0.018);
  // footropes and netting under the jib-boom
  const net = [];
  for (const side of [-1, 1]) {
    const w = SN(side);
    const ids = [onSprit('jbf:a' + w, 42.1, 0.05), ...[43.3, 44.5, 45.7, 46.8].map((x, i) => R.fit(`jbf:${w}:${i}`, 'block', (() => { const p = bowspritAt(x); return V3(x, p.y - 0.72 - 0.12 * Math.sin(i), side * (0.46 - i * 0.05)); })(), { type: 'footrope', name: 'jb' + w })), onSprit('jbf:b' + w, 47.6, 0.0)];
    R.rope('jib-boom footrope ' + w, 'foot', ids, 0.022, { sag: 0.03, seg: 4 });
    for (let i = 1; i < ids.length - 1; i++) R.rope(`jib-boom stirrup ${w} ${i}`, 'foot', [onSprit(`jbf:st${w}${i}`, R.P(ids[i]).x, -0.05), ids[i]], 0.012);
    net.push(ids);
  }
  for (let i = 1; i < 5; i++) for (let k = 0; k < 2; k++) R.rope(`head netting ${i} ${k}`, 'foot', [net[0][i], net[1][k ? Math.max(1, i - 1) : Math.min(4, i + 1)]], 0.0085, { sag: 0.09, seg: 6 });
}

// block pendant or strop that ties a block to whatever carries it
function strop(R, G, blockId, parentId, r = 0.022) {
  const a = R.fits.get(blockId), b = R.fits.get(parentId);
  const dyn = a.fn || b.fn;
  R.rope(`strop ${blockId}`, 'strop', [parentId, blockId], r, { mat: 0 });
}
