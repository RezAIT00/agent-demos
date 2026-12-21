// ============================================================================
//  THE SHOW: shells, sparks, light, smoke
// ============================================================================
const COL = { gold: [1, .47, .075], amber: [1, .40, .07], crimson: [1, .085, .06], pink: [1, .20, .45], blue: [.10, .30, 1], aqua: [.08, .72, 1], green: [.10, .95, .30], violet: [.52, .15, 1], silver: [.86, .90, 1], lemon: [1, .80, .28], rose: [1, .32, .30] };
const AZ0 = 8, AZR = 40; const azAt = t => (AZ0 - AZR * (1 - Math.cos(TAU * t / T)) / 2) * Math.PI / 180;
// place a shell by where it should sit in the picture when it opens
const PX = (t, sx, z) => { const a = azAt(t); return (sx + z * Math.sin(a)) / Math.cos(a); };
const TY = { kiku: 0, botan: 1, yanagi: 2, kamuro: 3, senrin: 4, fan: 5, rise: 6, niagara: 7 };
const DEF = { kiku: { stars: 360, tr: 52, life: 2.5, size: .98, tail: 1.1, dur: 3.0, lum: 5.2 }, botan: { stars: 260, tr: 4, life: 1.9, size: 1.12, tail: .1, dur: 2.3, lum: 4.2 }, yanagi: { stars: 230, tr: 96, life: 4.6, size: .80, tail: 1.6, dur: 5.0, lum: 4.4 }, kamuro: { stars: 270, tr: 84, life: 4.2, size: .82, tail: 1.4, dur: 4.7, lum: 4.4 }, senrin: { stars: 58, tr: 78, life: 2.6, size: .82, tail: .3, dur: 2.7, lum: 3.8 } };
const SHELLS = [];
function shell(type, tb, sx, H, z, R, cols, b, o = {}) { const d = DEF[type], s = { type, tb, R, b, c: cols.map(k => COL[k]), rise: o.rise ?? (1.35 + H / 170), seed: SHELLS.length * 1.618 + 1.3, ...d, ...o }; s.p = o.p || [PX(tb, sx, z), H, z]; s.t0 = tb - s.rise; const k = clamp(R / 54, .55, 1.35); s.size *= .82 + .2 * R / 54; s.lum = (o.lum ?? d.lum) * (.55 + .45 * k) * 1.45; s.stars = Math.round(s.stars * clamp(.45 + .55 * k, .6, 1.25)); s.n = s.stars * s.tr; SHELLS.push(s); return s; }
//      kind      burst   x    height  z    R    colours                          barge
shell('kiku', 15.22, -26, 119, -100, 106, ['gold', 'crimson', 'aqua'], 3, { rise: 1.95, lum: 6.6, life: 2.8, dur: 3.4, size: 1.22, stars: 380 });       // the thumbnail
shell('botan', 15.66, 108, 76, -62, 36, ['pink', 'violet', 'gold'], 1, { lum: 1.8 });
shell('botan', 15.42, -112, 168, -80, 38, ['violet', 'pink', 'gold'], 0, { lum: 1.7 });
shell('botan', 1.45, -92, 104, -56, 48, ['crimson', 'pink', 'lemon'], 0);
shell('kiku', 2.05, 102, 124, -76, 46, ['lemon', 'green', 'violet'], 1);
shell('senrin', 3.05, -22, 142, -78, 72, ['gold', 'pink', 'blue'], 3);
shell('botan', 4.45, -88, 86, -52, 40, ['violet', 'aqua', 'silver'], 0);
shell('botan', 4.85, 96, 106, -66, 42, ['rose', 'lemon', 'green'], 1);
shell('yanagi', 6.45, -38, 137, -80, 88, ['gold', 'lemon', 'amber'], 3, { rise: 2.3, lum: 5.6 });
shell('botan', 7.75, 98, 84, -56, 38, ['pink', 'violet', 'silver'], 0);
shell('botan', 8.05, -97, 84, -56, 33, ['aqua', 'green', 'lemon'], 1);
shell('botan', 8.40, 84, 150, -84, 42, ['green', 'aqua', 'pink'], 3);
shell('kiku', 9.30, -58, 122, -82, 68, ['aqua', 'crimson', 'lemon'], 1, { lum: 5.8 });
shell('kamuro', 10.95, -92, 134, -72, 64, ['gold', 'lemon', 'amber'], 1);
shell('kamuro', 11.55, -12, 147, -90, 80, ['gold', 'lemon', 'amber'], 3, { lum: 5.2 });
shell('kamuro', 12.20, 88, 134, -72, 55, ['gold', 'lemon', 'amber'], 0);
shell('kamuro', 12.90, -52, 112, -80, 62, ['gold', 'lemon', 'amber'], 1);
shell('botan', 14.15, 92, 92, -62, 42, ['crimson', 'rose', 'silver'], 0);
// comet fans swept from the middle barges, just before the breath
const FANS = [{ t: 3.55, b: 2, R: 46, c: ['amber', 'aqua', 'gold'], y: 3 }, { t: 9.05, b: 0, R: 40, c: ['silver', 'pink', 'gold'], y: 3 }, { t: .55, b: 2, R: 38, c: ['lemon', 'violet', 'gold'], y: 3 }];
const NIA = { t: 9.95, d: 4.35, x: -20, w: 64, y: 19.0, z: 76 };
const cubeG = (() => { const b = new THREE.BoxGeometry(1, 1, 1); return b; })();
function sparkMesh(type, n, clone) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', cubeG.attributes.position); g.setAttribute('normal', cubeG.attributes.normal); g.setIndex(cubeG.index); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); const V = (a = 0, b = 0, c = 0) => ({ value: new THREE.Vector3(a, b, c) }); const own = { uAge: { value: 0 }, uLife: { value: 1 }, uR: { value: 1 }, uSeed: { value: 0 }, uSize: { value: 1 }, uRise: { value: 1 }, uC: V(), uC0: V(), uC1: V(), uC2: V(), uFrom: V(), uWind: V(2.2, 0, -.5), uType: { value: type }, uStars: { value: 1 }, uTr: { value: 1 }, uGain: { value: 3.2 } }; const m = new THREE.Mesh(g, raw(VS_SPARK, FS_SPARK, { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, own)); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.visible = false; sparkScene.add(m); m.u = own; return m; }
const v3 = (u, a) => u.value.set(a[0], a[1], a[2]);
function shellMeshes(s, m = sparkMesh(TY[s.type], s.n), r = sparkMesh(TY.rise, 110)) { const u = m.u; m.geometry.instanceCount = s.n; u.uType.value = TY[s.type]; u.uLife.value = s.life; u.uR.value = s.R; u.uSeed.value = s.seed; u.uSize.value = s.size; v3(u.uC, s.p); v3(u.uC0, s.c[0]); v3(u.uC1, s.c[1]); v3(u.uC2, s.c[2]); u.uStars.value = s.stars; u.uTr.value = s.tr; u.uGain.value = { kiku: 3.3, botan: 4.2, yanagi: 3.4, kamuro: 3.4, senrin: 4.0 }[s.type]; const q = r.u; q.uTr.value = 110; q.uStars.value = 1; q.uRise.value = s.rise; q.uSeed.value = s.seed; q.uSize.value = .95; v3(q.uC, s.p); v3(q.uFrom, s.from); q.uGain.value = 3; s.m = m; s.mr = r; }
const smA = [], smB = [], smC = []; const SMK_USER = 200; let smGeo, smN = 0;
const puff = (x, y, z, birth, vx, vy, vz, life, s0, s1, al, kind) => { smA.push(x, y, z, mod(birth, T)); smB.push(vx, vy, vz, life); smC.push(s0, s1, al, kind); };
function shellSmoke(s, r, add) { const n = Math.round(7 + s.R / 5.5); for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u), k = s.R * (.18 + .55 * Math.pow(r(), .6)), dx = q * Math.cos(a), dy = u * .8, dz = q * Math.sin(a); add(s.p[0] + dx * k, s.p[1] + dy * k - 2, s.p[2] + dz * k, s.tb + .12 + r() * .5, dx * 1.1, dy * .9 - (s.type === 'yanagi' || s.type === 'kamuro' ? 1.0 : 0), dz * 1.1, r.r(6.5, 9.5), s.R * r.r(.20, .30), s.R * r.r(.44, .68), r.r(.15, .27), 0); } for (let i = 0; i < 5; i++) { const f = i / 5, h = 1 - Math.pow(1 - f, 1.75); add(lerp(s.from[0], s.p[0], h), lerp(s.from[1], s.p[1], h), lerp(s.from[2], s.p[2], h), s.t0 + f * s.rise + .15, 0, .2, 0, 3.4, 1.8, 5.5, .15, 0); } }
function buildShow() {
  for (const s of SHELLS) { const b = BARGEP[s.b]; s.from = [b[0], 2.5, b[1]]; shellMeshes(s); }
  for (const f of FANS) { const b = BARGEP[f.b], m = sparkMesh(TY.fan, 44 * 30); f.m = m; const u = m.u; v3(u.uFrom, [b[0], f.y, b[1]]); f.p = [b[0], 0, b[1]]; u.uR.value = f.R; u.uStars.value = 44; u.uTr.value = 30; u.uSize.value = .85; u.uLife.value = 1.6; v3(u.uC0, COL[f.c[0]]); v3(u.uC1, COL[f.c[1]]); v3(u.uC2, COL[f.c[2]]); u.uGain.value = 3.4; u.uSeed.value = f.t; }
  { const m = sparkMesh(TY.niagara, 3100), u = m.u; NIA.m = m; u.uSize.value = .58; v3(u.uC0, [1, .66, .27]); v3(u.uC1, [1, .40, .07]); u.uLife.value = NIA.d; u.uGain.value = 4.5; U.uNg.value.set(NIA.x, NIA.y, NIA.z, NIA.w); }
  // eight shadow-casting light slots, shared round the loop without overlaps
  const use = Array.from({ length: NB }, () => []); const hit = (a, b) => { for (const k of [-T, 0, T]) if (a[0] + k < b[1] && b[0] < a[1] + k) return true; return false; }; for (const s of [...SHELLS].sort((a, b) => a.tb - b.tb)) { const iv = [s.tb - .02, s.tb + s.dur]; s.slot = use.findIndex(L => !L.some(q => hit(iv, q))); if (s.slot >= 0) use[s.slot].push(iv); else console.warn('no light slot', s.type, s.tb); }
  const r = RNG(41); for (const s of SHELLS) shellSmoke(s, r, puff);
  for (let i = 0; i < 26; i++) { const x = NIA.x + NIA.w * r(); puff(x, r.r(0, 3), NIA.z + r.r(6, 11), NIA.t + 1.0 + r() * 3.4, r.r(-.6, .6), r.r(-.4, .3), r.r(.2, 1.6), r.r(3.5, 5.5), r.r(2.5, 4), r.r(6, 10), r.r(.05, .10), 0); }
  for (const f of FANS) for (let i = 0; i < 9; i++) puff(f.p[0] + r.r(-7, 7), r.r(5, 24), f.p[2] + r.r(-3, 3), f.t + .3 + r() * 1.6, r.r(-.6, .6), 1, 0, r.r(4, 6), r.r(3, 5), r.r(8, 12), .15, 0);
  for (const [x, y, z, s, al] of STEAM) for (let i = 0; i < 8; i++) puff(x + r.r(-.3, .3), y, z + r.r(-.3, .3), i * 2 + r() * .6, .5, 1.5, -.1, r.r(2.4, 3.4), s * .7, s * 2.6, al, 1);
  for (const [a, b, ze, s] of FALLS) for (let i = 0; i < 40; i++) puff(lerp(a, b, r()), -r.r(44, 84), ze + s * r.r(3, 9), r() * T, r.r(-.6, .6), r.r(-1.6, .2), s * r.r(.2, .8), r.r(7, 11), r.r(6, 9), r.r(12, 20), r.r(.14, .26), 2);
  // a slow bank of cloud under the island; the falls pour into it and every burst colours it
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU * 3 + r() * .6, k = r.r(.35, 1.45), big = r.r(24, 46); for (let q = 0; q < 2; q++) puff(Math.cos(a) * 118 * k, -r.r(84, 128), Math.sin(a) * 108 * k - 10, i * .71 + q * 8, r.r(-.5, .5), 0, r.r(-.3, .3), 15.9, big, big * 1.15, r.r(.30, .46), 3); }
  smN = smA.length / 4; const N = smN + SMK_USER; const f = (a) => { const q = new Float32Array(N * 4); q.set(a); const at = new THREE.InstancedBufferAttribute(q, 4); at.setUsage(THREE.DynamicDrawUsage); return at; }; smGeo = new THREE.InstancedBufferGeometry(); smGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); smGeo.setIndex([0, 1, 2, 0, 2, 3]); smGeo.setAttribute('sA', f(smA)); smGeo.setAttribute('sB', f(smB)); smGeo.setAttribute('sC', f(smC)); smGeo.instanceCount = smN; smGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.Mesh(smGeo, raw(VS_SMOKE, FS_SMOKE, { depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; smokeScene.add(m);
}
// how bright a shell is at age a (seconds after it opens)
function env(s, a) { if (a < 0 || a > s.dur) return 0; const f = 1 - sstep(s.dur * .62, s.dur, a); if (s.type === 'kiku') return Math.min(1, a / .07) * (.72 + .5 * Math.exp(-a * 5)) * Math.exp(-Math.max(0, a - .95) * .95) * f; if (s.type === 'botan') return Math.min(1, a / .05) * (.62 + .65 * Math.exp(-a * 5)) * Math.exp(-Math.max(0, a - .55) * .95) * f; if (s.type === 'senrin') { const b = a - .5; return (.32 * Math.exp(-a * 8) * Math.min(1, a / .04) + (b > 0 ? Math.min(1, b / .28) * Math.exp(-Math.max(0, b - .6) * 1.1) : 0)) * f; } return Math.min(1, a / .10) * (.70 + .45 * Math.exp(-a * 3)) * Math.exp(-Math.max(0, a - 1.6) * .42) * (1 + .05 * Math.sin(a * 43) + .04 * Math.sin(a * 71)) * f; }
function lightCol(s, a, out) { const c = s.c, L = env(s, a) * s.lum; let k = s.type === 'kiku' ? sstep(.6, 1.6, a) * .45 : s.type === 'botan' ? sstep(.6, 1.2, a) : 0; if (s.type === 'senrin') { const h = a * 1.7; out[0] = L * (.80 + .2 * Math.sin(h * 5)); out[1] = L * (.46 + .2 * Math.sin(h * 7 + 2)); out[2] = L * (.62 + .25 * Math.sin(h * 6 + 4)); return out; } for (let i = 0; i < 3; i++) out[i] = L * Math.pow(lerp(c[0][i], c[1][i], k), 1.12); return out; }
const HITS = [], USER = []; const tmpC = [0, 0, 0];
function poseShow(t, live, now) {
  U.uT.value = t; U.uFxT.value = t; HITS.length = 0; const BL = U.uBL.value, BC = U.uBC.value; for (let i = 0; i < NB; i++) { BL[i].set(0, 0, 0, 0); BC[i].set(0, 0, 0); }
  const amb = [0, 0, 0]; const one = (s, a, ra) => { const on = a >= 0 && a < s.life + s.tail; s.m.visible = on; if (on) s.m.u.uAge.value = a; const ro = ra >= 0 && ra < s.rise + .8; s.mr.visible = ro; if (ro) s.mr.u.uAge.value = ra; if (a >= 0 && a < s.dur && s.slot >= 0) { lightCol(s, a, tmpC); const dr = s.type === 'yanagi' || s.type === 'kamuro' ? Math.min(34, 5.5 * a * a / (1 + a * .5)) : 1.5 * a; BL[s.slot].set(s.p[0] + a * .6, s.p[1] - dr, s.p[2] + 30 + s.R * .38, s.R * (.55 + .45 * Math.min(1, a / .4))); BC[s.slot].set(tmpC[0] * 1.32, tmpC[1] * 1.32, tmpC[2] * 1.32); const w = Math.max(1, Math.hypot(...tmpC)); for (let i = 0; i < 3; i++) amb[i] += tmpC[i] * .050 * clamp(s.R / 54, .5, 1.4) * .52; } };
  for (const s of SHELLS) { one(s, mod(t - s.tb, T), mod(t - s.t0, T)); HITS.push({ t: s.tb + .05, p: clamp(s.R / 66, .4, 1.1) }); }
  for (const s of USER) { const a = now - s.tb; one(s, a, now - s.t0); if (a > 0 && a < 2) HITS.push({ t: t - a, p: clamp(s.R / 66, .4, 1.1) }); }
  for (const f of FANS) { const a = mod(t - f.t, T); f.m.visible = a < 4; f.m.u.uAge.value = a; if (a < 3.2) { const e = Math.min(1, a / .15) * (1 - sstep(2, 3.2, a)); const c = COL[f.c[0]], d = COL[f.c[1]], q = .5 + .5 * Math.sin(a * 7); pl(f.p[0], 15, f.p[2], 52, ...[0, 1, 2].map(i => e * 26 * lerp(c[i], d[i], q))); pl(f.p[0], 6, f.p[2], 16, ...[0, 1, 2].map(i => e * 10 * COL.gold[i])); for (let i = 0; i < 3; i++) amb[i] += e * .035 * lerp(c[i], d[i], q); } }
  // launch flashes on the barges
  for (const s of [...SHELLS, ...USER]) { const a = s.user ? now - s.t0 : mod(t - s.t0, T); if (a >= 0 && a < .5) { const e = Math.exp(-a * 9); pl(s.from[0], 6, s.from[2], 22, 22 * e, 12 * e, 4 * e); } if (a >= 0 && a < s.rise) { const h = 1 - Math.pow(1 - a / s.rise, 1.75); pl(lerp(s.from[0], s.p[0], h), lerp(s.from[1], s.p[1], h), lerp(s.from[2], s.p[2], h), 26, 7, 4, 1.6); } }
  { const a = mod(t - NIA.t, T), on = a < NIA.d + 1.9; NIA.m.visible = on; NIA.m.u.uAge.value = a; const e = on ? sstep(0, 1.0, a) * (1 - sstep(NIA.d - .3, NIA.d + 1.1, a)) * (1 + .05 * osc(t, 61) + .04 * osc(t, 97)) : 0; U.uNg.value.w = e > .001 ? NIA.w : 0; U.uNgC.value.set(3.0 * e, 1.75 * e, .62 * e); amb[0] += .05 * e; amb[1] += .028 * e; amb[2] += .010 * e; NIA.m.u.uNg = NIA.m.u.uNg; HITS.push({ t: NIA.t + .5, p: .9 }, { t: NIA.t + 1.6, p: .7 }); }
  // many crowns at once: the eye adapts, so the sum of light is compressed, colour is not
  { let s = 0; for (let i = 0; i < NB; i++) s += Math.max(BC[i].x, BC[i].y, BC[i].z); if (s > 8.6) { const k = (8.6 + (s - 8.6) * .30) / s; for (let i = 0; i < NB; i++) BC[i].multiplyScalar(k); for (let i = 0; i < 3; i++) amb[i] *= k; } }
  U.uBurstAmb.value.set(amb[0], amb[1], amb[2], 0); { const g = U.uNgC.value; U.uSky.value.set(.10 + amb[0] * 3.4 + g.x * .34, .09 + amb[1] * 3.4 + g.y * .30, .30 + amb[2] * 3.4 + g.z * .26); }
  return { hits: HITS };
}
