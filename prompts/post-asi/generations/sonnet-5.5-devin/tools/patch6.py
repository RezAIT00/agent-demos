import re
p='src/66_transport.js'
s=open(p,encoding='utf8').read()
# riverBoat yaw
a=s.index("  const riverBoat = (rid, i0, A, ph0, kind) => {")
b=s.index("  riverBoat(3, 150")
s=s[:a]+"""  const riverBoat = (rid, i0, A, ph0, kind) => {
    const R = RIVERS[rid].path, g = mk(kind === 'f' ? ferry : sail), c0 = i0;
    boats.push({ g, fn: t => { const a = TAU * (t / LOOP + ph0), i = Math.round(clamp(c0 + A * Math.sin(a), 4, R.length - 5)), p = R[i], q = R[i + 3], r = R[i - 3], v = Math.cos(a), dirn = smoothTurn(v, 6); const dx = q.x - r.x, dz = q.z - r.z; return [p.x, p.yw + 0.1, p.z, Math.atan2(-dz, dx) + Math.PI * dirn, 0.05 * Math.sin(a * 3)]; } });
  };
"""+s[b:]
s=s.replace("return [x, LAGOON_Y + 0.1, z0 + 0.6 * Math.sin(a * 2), Math.PI / 2 + Math.PI * (1 - dirn) * 1 - Math.PI * 0 , 0.02 * Math.sin(TAU * (3 * t / LOOP))]; } }); });","return [x, LAGOON_Y + 0.1, z0 + 0.6 * Math.sin(a * 2), Math.PI * dirn, 0.02 * Math.sin(TAU * (3 * t / LOOP))]; } }); });")
s=s.replace("b.g.rotation.set(0, r[3] - Math.PI / 2 + Math.PI / 2 * 0, r[4] || 0, 'YXZ');","b.g.rotation.set(0, r[3], r[4] || 0, 'YXZ');")
# airship props
a=s.index("  [-1, 1].forEach(sg => { const m = new THREE.Mesh(pg, MAT.vox);")
b=s.index("  const AIR = {")
s=s[:a]+"  [-1, 1].forEach(sg => { const m = new THREE.Mesh(pg, MAT.vox); m.position.set(6.4, 0, sg * 9.0); ship.add(m); props.push(m); });\n"+s[b:]
s=s.replace("ship.position.set(x, y, z); ship.rotation.set(0, Math.atan2(Math.cos(a) * AIR.rz, Math.sin(a) * AIR.rx) + 0, 0.05 * Math.sin(a), 'YXZ');\n    ship.rotation.y = Math.atan2(-AIR.rz * Math.cos(a), -AIR.rx * Math.sin(a)) * 1;","ship.position.set(x, y, z); ship.rotation.set(0, Math.atan2(-AIR.rz * Math.cos(a), -AIR.rx * Math.sin(a)), 0.05 * Math.sin(a), 'YXZ');")
s=s.replace("  BEAM_TARGETS.push({ x: 0, y: SC.cy + 0, z: SC.z });\n  BEAM_TARGETS.pop();\n","")
# umbrella loop removal
s=s.replace("for (let r = 0; r < 5; r++) uv.cylY(6, 6, 9 + (r > 3 ? 0 : 0), 10 + (r === 0 ? 1 : 0), 5.5 - r * 0.4, 0, null);\n","")
# train lateral fix
a=s.index("      tr.cars.forEach((m, i) => {")
b=s.index("  BEAM_TARGETS.push({ x: pts[Math.floor(n * 0.25)]")
new="""      tr.cars.forEach((m, i) => {
        const s = head - tr.dirn * i * 10.0, p = sample(s), q = sample(s + 2), r2 = sample(s - 2);
        const dx = q.x - r2.x, dz = q.z - r2.z, dy = q.y - r2.y, hl = Math.hypot(dx, dz) || 1;
        const lx = -dz / hl, lz = dx / hl;
        m.position.set(p.x + lx * tr.lat, p.y + 0.55, p.z + lz * tr.lat);
        m.rotation.order = 'YZX'; m.rotation.y = Math.atan2(-dz, dx) + (tr.dirn < 0 ? Math.PI : 0); m.rotation.z = Math.atan2(dy, hl) * tr.dirn; m.rotation.x = 0;
      });
    });
  });
"""
s=s[:a]+new+s[b:]
s=s.replace("flyers.add(0, x, y, z, Math.atan2(-Math.sin(a) * dir * r, Math.cos(a) * dir * r * 0.55), 1, -0.25,","flyers.add(0, x, y, z, Math.atan2(-Math.sin(a) * dir * r, Math.cos(a) * dir * r * 0.55), 1, 0.2,")
s=s.replace("const flyers = new Crowd([wsv], 20, 0.26);","const flyers = new Crowd([wsv], 20, 0.26, crowdMat, [10, 0, 7]);")
open(p,'w',encoding='utf8').write(s)

p='src/60_people.js'
s=open(p,encoding='utf8').read()
s=s.replace("constructor(vbs, cap, s = 0.3, mat = crowdMat) {","constructor(vbs, cap, s = 0.3, mat = crowdMat, piv = [3, 0, 4.5]) {")
s=s.replace("meshVB(vb, { s, px: 3, py: 0, pz: 4.5, jit: 0.03 }).solid;","meshVB(vb, { s, px: piv[0], py: piv[1], pz: piv[2], jit: 0.03 }).solid;")
s=s.replace("add(pose, x, y, z, yaw, sc, pitch, c1, c2, c3) {","add(pose, x, y, z, yaw, sc, pitch, c1, c2, c3, roll) {")
s=s.replace("TMP.e.set(pitch || 0, yaw, 0, 'YXZ');","TMP.e.set(pitch || 0, yaw, roll || 0, 'YXZ');")
open(p,'w',encoding='utf8').write(s)
print('ok')
