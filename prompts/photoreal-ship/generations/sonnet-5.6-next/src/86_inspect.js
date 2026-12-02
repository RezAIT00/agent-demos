// ---------------------------------------------------------------------------
// Inspection hook used by the tests: does anything that moves pass through
// something solid? Run after a frame has posed the ship.
// ---------------------------------------------------------------------------
window.__seaH = (x, z) => seaHeightGPU(x, z);
// Do any ropes pass through the cloth of a set sail? Ropes that belong to a sail (bolt ropes, or
// lines with a node on it) are skipped for that sail, as is anything within 0.35 m of a rope's end.
window.__ropeSail = () => {
  const rs = APP.ship.rigSys, R = rs.R, sails = Object.values(APP.ship.rig.sails).filter(s => s.visible);
  const tris = sails.map(s => {
    const idx = s.geo.index.array, P = s.pos, box = new THREE.Box3(), rows = new Map(), v = V3();
    for (let i = 0; i < P.length; i += 3) box.expandByPoint(v.set(P[i], P[i + 1], P[i + 2]));
    return { s, idx, P, box };
  });
  const out = {}, ray = new THREE.Ray(), A = V3(), B = V3(), C = V3(), D = V3(), E = V3(), dir = V3(), hit = V3(), sb = new THREE.Box3(), tb = new THREE.Box3();
  let segsTested = 0;
  for (const [list, buf] of [[rs.stat, rs.sbuf], [rs.dyn, rs.dbuf]]) for (const r of list) {
    if (r.kind === 'boltrope' || r.kind === 'strop' || r.kind === 'lanyard' || r.kind === 'ratline') continue;
    if (r.group && !rs.groupVisible(r.group, r)) continue;
    const nodes = r.nodes.map(n => R.fits.get(n));
    const e0 = nodes[0].p, e1 = nodes[nodes.length - 1].p;
    const mine = new Set(nodes.filter(f => f.type === 'sailpt').map(f => (f.attach && (f.attach.sail || f.attach.id)) || String(f.id).split(':')[1]));
    for (let k = r.at; k < r.at + r.count; k++) {
      const d = buf.data, o = k * 12;
      D.set(d[o], d[o + 1], d[o + 2]); E.set(d[o + 4], d[o + 5], d[o + 6]);
      if (D.y < -100) continue;
      segsTested++;
      sb.makeEmpty().expandByPoint(D).expandByPoint(E);
      const len = D.distanceTo(E); if (len < 1e-4) continue;
      dir.subVectors(E, D).divideScalar(len); ray.set(D, dir);
      for (const T of tris) {
        if (mine.has(T.s.id) || r.group === T.s.id || !T.box.intersectsBox(sb)) continue;
        for (let t = 0; t < T.idx.length; t += 3) {
          const a = T.idx[t] * 3, b = T.idx[t + 1] * 3, c = T.idx[t + 2] * 3, P = T.P;
          A.set(P[a], P[a + 1], P[a + 2]); B.set(P[b], P[b + 1], P[b + 2]); C.set(P[c], P[c + 1], P[c + 2]);
          tb.makeEmpty().expandByPoint(A).expandByPoint(B).expandByPoint(C);
          if (!tb.intersectsBox(sb)) continue;
          if (!ray.intersectTriangle(A, B, C, false, hit)) continue;
          if (hit.distanceTo(D) > len || hit.distanceTo(e0) < 0.35 || hit.distanceTo(e1) < 0.35) continue;
          // near the cloth's own edge a line may lie against the bolt rope
          const col = (T.idx[t] % (T.s.nu + 1)) / T.s.nu, row = Math.floor(T.idx[t] / (T.s.nu + 1)) / T.s.nv;
          if (col < 0.03 || col > 0.95 || row < 0.03 || row > 0.95) continue;
          const key = r.name + ' × ' + T.s.id;
          out[key] = (out[key] || 0) + 1;
          break;
        }
      }
    }
  }
  return { sails: sails.length, segsTested, crossings: out };
};
window.__penetration = () => {
  const ship = APP.ship, interior = APP.interior;
  const res = { hanging: { objects: 0, vertices: 0, throughHull: 0, throughFloor: 0, worst: 0, offenders: [] }, sails: { sails: 0, vertices: 0, throughMast: 0, throughDeck: 0, worst: 0, offenders: [] } };
  const v = V3();
  const floorOf = (room, x) => room === ROOM.CABIN || room === ROOM.SALOON ? CABIN_FLOOR : room === ROOM.FOCSLE ? focsFloor(x) : room === ROOM.HOLD ? HOLD_FLOOR - 0.55 : sheerY(x) + 0.155;
  const checkMesh = (mesh, room, label) => {
    const pos = mesh.geometry.attributes.position, H = res.hanging;
    H.objects++;
    let bad = 0, badF = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
      H.vertices++;
      let depth = 0;
      if (room === ROOM.GALLEY) depth = Math.max(Math.abs(v.z) - (GALLEY_BOX.hz - 0.02), GALLEY_BOX.x0 + 0.02 - v.x, v.x - GALLEY_BOX.x1 + 0.02);
      else { const b = hullHalf(v.x, v.y); if (b > 0.3) depth = Math.abs(v.z) - (b - 0.1); }
      if (depth > 0.005) { H.throughHull++; bad++; H.worst = Math.max(H.worst, depth); }
      if (v.y < floorOf(room, v.x) - 0.03) { H.throughFloor++; badF++; }
    }
    if (bad || badF) H.offenders.push({ label, room, hull: bad, floor: badF });
  };
  for (const [i, h] of interior.swing.entries()) { const it = h.mesh.userData.item || {}; checkMesh(h.mesh, it.room, 'swinging#' + i + ' @' + h.pivot.x.toFixed(1) + ',' + h.pivot.z.toFixed(1)); }
  for (const [i, l] of interior.liquids.entries()) { const it = l.mesh.userData.item || {}; checkMesh(l.mesh, it.room, 'liquid#' + i); }

  const S = res.sails;
  for (const sail of [...Object.values(ship.rigSys.R ? {} : {}), ...Object.values(ship.rig.sails)]) {
    if (!sail.visible || sail.set < 0.06) continue;
    S.sails++;
    let badM = 0, badD = 0;
    for (let i = 0; i < sail.pos.length; i += 3) {
      const x = sail.pos[i], y = sail.pos[i + 1], z = sail.pos[i + 2];
      S.vertices++;
      for (const m in MASTS) {
        const M = MASTS[m];
        if (y < sheerY(M.x0) + 0.5 || y > M.truck) continue;
        const sec = y < M.cap ? 0 : y < M.tmcap ? 1 : 2;
        const r = sec === 0 ? M.r * lerp(1, 0.8, y / M.cap) : sec === 1 ? M.r * 0.52 : M.r * 0.26;
        const depth = r - Math.hypot(x - mastXAt(m, y, sec), z);
        if (depth > 0.03) { S.throughMast++; badM++; S.worst = Math.max(S.worst, depth); }
      }
      const b = hullHalf(x, deckAt(x));
      if (x > -31 && x < 29 && b > 0.3 && Math.abs(z) < b - 0.2 && y < walkDeckY(x, z) + 0.02) { S.throughDeck++; badD++; }
    }
    if (badM || badD) S.offenders.push({ sail: sail.id, mast: badM, deck: badD });
  }
  return res;
};
