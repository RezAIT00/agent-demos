import * as THREE from 'three';
// Live page only (owner: reef). While the camera is still in the world before, this world is seen through one narrow opening.
// The opening is covered with up to MAX view cones from the camera; meshes, instances and volume rays outside all of them are skipped.
// The film never uses this. E.noGap = true switches it off (for comparisons).
// W.lodEase = t => 0..1 (optional): instances pick their detail level as if they were that much smaller on screen. Only what is under 170 pixels is touched. E.noEase = true switches it off.
const MAX = 40, V3 = THREE.Vector3;
export const GAP_GLSL = `uniform vec4 uGap[${MAX}]; uniform int uGapN;\n`;
export const GAP_BOUNDS = `if(uGapN>0){ bool q=false; for(int i=0;i<uGapN;i++) if(dot(rd,uGap[i].xyz)>uGap[i].w){ q=true; break; } if(!q) t1=t0; }`;
export const gapUniforms = () => ({ uGap: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, uGapN: { value: 0 } });
/** Explore mode: the film time at which the film's camera was nearest to where the visitor's camera is now, between t0 and t1. What belongs to the way of the camera (light on entering, water that falls in) must not follow the hand on the slider. */
export function cameraTime(W, t0, t1, n = 48) { let P = null; return (film, chain) => { if (chain > 6) return t0; if (!P) { P = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, c = film.worldAt(t), R = film.rel(c, chain); P.push(film.camera(t, c).pos.clone().applyQuaternion(R.q).multiplyScalar(R.s).add(R.t)); } } const o = W.U.uCam.value, a = new V3(), b = new V3(); let best = t0, d = 1e30; for (let i = 0; i < n; i++) { a.subVectors(P[i + 1], P[i]); b.subVectors(o, P[i]); const k = Math.max(0, Math.min(1, b.dot(a) / Math.max(a.lengthSq(), 1e-9))), e = b.addScaledVector(a, -k).lengthSq(); if (e < d) { d = e; best = t0 + (t1 - t0) * (i + k) / n; } } return best; }; }
/** width = [a, b, c]: generous half width of the parent's opening, min(a + b * distance behind the slider, c), in the parent's metres. Call at the end of create(), after everything was added. */
export function throughOpening(W, width, U) {
  const E = W.E; if (E.film) return; const C = new Float64Array(MAX * 5); let n = 0, film = null, chain = 0, time = 0, ck = 0, hid = []; const o = new V3(), [wa, wb, wc] = width;
  // is the ball at (x,y,z) with radius r touched by one of the cones?
  const vis = (x, y, z, r) => { x -= o.x; y -= o.y; z -= o.z; const d2 = x * x + y * y + z * z; if (d2 <= r * r * 1.02) return true; const d = Math.sqrt(d2), sb = r / d, cb = Math.sqrt(Math.max(0, 1 - sb * sb)); for (let i = 0; i < n; i++) { const k = i * 5, c = x * C[k] + y * C[k + 1] + z * C[k + 2]; if (c >= d * (C[k + 3] * cb - C[k + 4] * sb)) return true; } return false; };
  const cones = () => {
    n = 0; if (E.noGap || !film || !chain || !film.active || !film.active.includes(chain - 1) || !film.lastCam) return; const pi = chain - 1, I = film.I[pi % 6], PW = film.W[pi % 6], z = PW.zip; if (!z) return; o.copy(W.U.uCam.value);
    const B = film.rel(chain, pi), p = o.clone().applyQuaternion(B.q).multiplyScalar(B.s).add(B.t); if (p.clone().sub(I.a).dot(I.n) <= (I.inside || 0) * 1.1) return; // at the sheet or through it: everything is in view
    // viewing direction: the camera of the frame before, widened; after a jump in time nothing is skipped for one frame
    const L = film.lastCam, T = film.rel(L.world, chain), tv = v => v.clone().applyQuaternion(T.q), lp = L.pos.clone().applyQuaternion(T.q).multiplyScalar(T.s).add(T.t); const R = film.rel(pi, chain); if (lp.distanceTo(o) > R.s * wc * .12) return; const F = tv(L.fwd), X = tv(L.right), Y = tv(L.up), ax = Math.atan(L.tx) + .22, ay = Math.atan(L.ty) + .22, tx = Math.tan(ax), ty = Math.tan(ay), hx = Math.hypot(1, tx), hy = Math.hypot(1, ty);
    const tp = chain === 7 ? time + 40 : time, len = z.o.slider.len, s = Math.min(z.o.L, (z.live ? z.sLive : ck ? z.s : z.o.s(PW.zipTime ? PW.zipTime(tp) : tp)) + len * .6), u0 = Math.max(0, (z.o.u0 || 0) - len); if (!(s > u0)) return;
    const V = z.o.V * .98, hw = u => Math.min(V, wc, wa + wb * Math.max(0, s - u)), M = z.M && z.M.value, at = (u, f) => { const q = new V3(...z.o.rest(u, f * hw(u))); if (M) q.applyMatrix4(M); return q.applyQuaternion(R.q).multiplyScalar(R.s).add(R.t).sub(o); };
    const mk = (a, b, f, g) => { const P = [at(a, f), at(b, f), at(a, g), at(b, g)], lu = P[0].distanceTo(P[1]) + P[2].distanceTo(P[3]), lv = P[0].distanceTo(P[2]) + P[1].distanceTo(P[3]); for (const q of P) q.normalize(); const d = P[0].clone().add(P[1]).add(P[2]).add(P[3]); if (d.lengthSq() < .05) d.copy(P[0]); d.normalize(); let c = 1; for (const q of P) c = Math.min(c, d.dot(q)); return { a, b, f, g, d, al: Math.acos(Math.max(-1, Math.min(1, c))) + .02, lu, lv }; };
    const out = q => { if (q.al > 1) return false; const sn = Math.sin(q.al), k = q.d.dot(F); return Math.abs(q.d.dot(X)) - k * tx > sn * hx || Math.abs(q.d.dot(Y)) - k * ty > sn * hy || k < -sn; };
    let Q = []; for (let i = 0; i < 6; i++) { const q = mk(u0 + (s - u0) * i / 6, u0 + (s - u0) * (i + 1) / 6, -1, 1); if (!out(q)) Q.push(q); }
    for (let it = 0; it < 400 && Q.length && Q.length < MAX - 1; it++) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i].al > Q[b].al) b = i; const q = Q[b]; if (q.al < .07) break; Q.splice(b, 1); const m = (q.a + q.b) / 2, h = (q.f + q.g) / 2; for (const r of q.lu > q.lv ? [mk(q.a, m, q.f, q.g), mk(m, q.b, q.f, q.g)] : [mk(q.a, q.b, q.f, h), mk(q.a, q.b, h, q.g)]) if (!out(r)) Q.push(r); }
    if (Q.some(q => q.al > 1)) return; if (!Q.length) Q = [{ d: F.clone().negate(), al: .01 }];
    for (const q of Q) { const k = n++ * 5; C[k] = q.d.x; C[k + 1] = q.d.y; C[k + 2] = q.d.z; C[k + 3] = Math.cos(q.al); C[k + 4] = Math.sin(q.al); U.uGap.value[n - 1].set(q.d.x, q.d.y, q.d.z, C[k + 3]); }
  };
  const aim = () => {
    for (const m of hid) m.visible = true; hid = []; cones(); U.uGapN.value = n; if (!n) return; const mir = !!W.mirror;
    for (const m of W.opaque.children) { if (!m.frustumCulled || !m.visible || m.userData.set) continue; const b = m.geometry.boundingSphere; if (!b) continue; const c = b.center; if (vis(c.x, c.y, c.z, b.radius) || mir && vis(c.x, -c.y, c.z, b.radius)) continue; m.visible = false; hid.push(m); }
  };
  const sets = new Set(); for (const m of W.opaque.children) if (m.userData.set) sets.add(m.userData.set);
  for (const S of sets) { const fill = S.fill.bind(S), P = S.P, R = new Float32Array(S.n); for (let i = 0; i < S.n; i++) R[i] = P[i * 5 + 3]; const D = new Float32Array(S.n); for (let i = 0; i < S.n; i++) D[i] = P[i * 5 + 4]; S.fill = (v, px) => { const e = W.lodEase && !E.noEase ? W.lodEase(time) : 1, cull = n && v.persp; if (!cull && e >= 1) return fill(v, px);
      for (let i = 0; i < S.n; i++) { const j = i * 5, x = P[j] - v.o.x, y = P[j + 1] - v.o.y, z = P[j + 2] - v.o.z, d = v.persp ? Math.sqrt(x * x + y * y + z * z) : 0; if (e < 1) { const q = D[i] * v.k / (v.persp ? Math.max(d - R[i], .01) : 1); P[j + 4] = D[i] * (q < 80 ? e : q < 170 ? e + (1 - e) * (q - 80) / 90 : 1); }
        if (cull && !vis(P[j], P[j + 1], P[j + 2], R[i])) P[j + 3] = -1e9; }
      fill(v, px * e); for (let i = 0; i < S.n; i++) { P[i * 5 + 3] = R[i]; P[i * 5 + 4] = D[i]; } }; }
  const up = W.update, po = W.portal; W.update = (t, ctx) => { if (ctx && ctx.film) { film = ctx.film; chain = ctx.chain; time = t; ck = ctx.clock || 0; } return up(t, ctx); }; W.portal = t => { aim(); return po(t); };
  W.gap = { get n() { return n; }, get hidden() { return hid.length; } };
}
