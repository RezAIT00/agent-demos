p='src/75_islets.js'
s=open(p,encoding='utf8').read()
s=s.replace("const ISLETS = [];","const ISLETS = [];\nconst isletOff = (id, t) => { const a = TAU * (t / LOOP + id * 0.37); return [0.7 * Math.sin(a), 1.4 * Math.sin(2 * a + 1), 0.7 * Math.cos(a)]; };")
s=s.replace("const ctx = { vb: isl.vb, c, top, vs, g, id, x, y, z, w: (vx, vy, vz) => ({ x: x + (vx - c) * vs, y: y + (vy - top) * vs, z: z + (vz - c) * vs }) };","const ctx = { vb: isl.vb, c, top, vs, g, id, x, y, z, w: (vx, vy, vz) => ({ x: x + (vx - c) * vs, y: y + (vy - top) * vs, z: z + (vz - c) * vs }), agent: (fn, robot, cols) => addAgent(t => { const r = fn(t), o = isletOff(id, t); r[0] += o[0]; r[1] += o[1]; r[2] += o[2]; return r; }, robot, cols) };")
s=s.replace("addAgent(","c.agent(")
# but keep definition use inside addIslet ctx (agent: ... addAgent) -> restore
s=s.replace("agent: (fn, robot, cols) => c.agent(t =>","agent: (fn, robot, cols) => addAgent(t =>")
# calf
s=s.replace("const calf = makeMammoth(0.42), w = c.w(ce - 1, top, ce); calf.position.set(w.x, w.y, w.z); calf.rotation.y = 0.6; ISLETS.calf = calf;\n      onTime(t => { calf.position.y = w.y + 0.12 * Math.abs(sinT(t, 4));","const calf = makeMammoth(0.42), w = c.w(ce - 1, top, ce); g.add(calf); const wy = w.y - c.y; calf.position.set(w.x - c.x, wy, w.z - c.z); calf.rotation.y = 0.6;\n      onTime(t => { calf.position.y = wy + 0.12 * Math.abs(sinT(t, 4));")
# painter drone
old=s[s.index("      const dr = new DroneSet(1), pal ="):s.index("    } },\n    { id: 4")]
new="""      const dm = new THREE.Mesh(droneGeo, MAT.ceramic); g.add(dm);
      const pal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.6 })); g.add(pal);
      const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), 5); dots.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(15), 3); g.add(dots);
      const dc = new THREE.Color(); [0xff5a5a, 0x4fa8e8, 0xffd34a, 0x55d36b, 0xb06bff].forEach((h, i) => { dc.setHex(h); dots.setColorAt(i, dc); });
      const lx = w.x - c.x, ly = w.y - c.y, lz = w.z - c.z;
      onTime(t => { const px = lx - 3.2, py = ly + 4.4 + 0.5 * sinT(t, 2), pz = lz + 1.2; dm.position.set(px, py + 1.1, pz); dm.rotation.y = 0.8 * sinT(t, 1); pal.position.set(px, py + 0.1, pz); pal.rotation.z = 0.2; for (let i = 0; i < 5; i++) { TMP.m.makeTranslation(px + Math.cos(i * 1.3) * 0.6, py + 0.25, pz + Math.sin(i * 1.3) * 0.6); dots.setMatrixAt(i, TMP.m); } dots.instanceMatrix.needsUpdate = true; });
"""
s=s.replace(old,new)
# fall in islet 8
s=s.replace("fx.mesh = makeFall(fx); FALLS.push(fx); fx.mist = new Soft(18, { order: 7 });","fx.mesh = makeFall(fx); g.add(fx.mesh); fx.mesh.position.set(-c.x, -c.y, -c.z); FALLS.push(fx); fx.mist = new Soft(18, { order: 7 });")
open(p,'w',encoding='utf8').write(s)

p='src/70_sky.js'
s=open(p,encoding='utf8').read()
s=s.replace("""const m = new THREE.Mesh(mkC(rad, L), crMat); const dir = new THREE.Vector3(x * 0.0035 + 0.0, -1, z * 0.006 + 0.1).normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate()); m.position.set(x, by + 3, z).addScaledVector(dir, L * 0.45); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);""","""const m = new THREE.Mesh(mkC(rad, L), crMat); const dir = new THREE.Vector3(x * 0.0035, -1, z * 0.006 + 0.1).normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.set(x, by, z).addScaledVector(dir, L * 0.45 - 3);""")
open(p,'w',encoding='utf8').write(s)

p='src/90_main.js'
s=open(p,encoding='utf8').read()
s=s.replace("buildDriver(); buildBeams();","buildDriver(); setupFauna(); setupBirds(); setupButterflies(); buildMaglev(); setupBoats(); setupDrones(); setupAir(); setupSwarm(); buildSkyObjects(); buildClouds(); buildCloudGardens(); buildCrystals(); buildUpFall(); buildIslets(); buildBeams();")
open(p,'w',encoding='utf8').write(s)
print('ok')
