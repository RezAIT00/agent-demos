p='src/60_people.js'
s=open(p,encoding='utf8').read()
s=s.replace("""  const info = polyLen(pts);
  return t => {""","""  const info = polyLen(pts);
  const f = t => {""")
s=s.replace("""    return [x, gy + 0.05 + 0.04 * Math.abs(Math.sin(a * 24)) * (Math.abs(v) > 0.15 ? 1 : 0), z, yaw, Math.abs(v) < 0.12 ? 0 : (carry ? 3 : step), 1];
  };
}""","""    return [x, gy + 0.05 + 0.04 * Math.abs(Math.sin(a * 24)) * (Math.abs(v) > 0.15 ? 1 : 0), z, yaw, Math.abs(v) < 0.12 ? 0 : (carry ? 3 : step), 1];
  };
  f.robot = robot; return f;
}""")
s=s.replace("function addAgent(fn, robot = false, cols = null) { AGENTS.push({ fn, robot, cols: cols || (robot ? RC : pcol()) }); }","function addAgent(fn, robot = false, cols = null) { robot = robot || !!fn.robot; AGENTS.push({ fn, robot, cols: cols || (robot ? RC : pcol()) }); }")
open(p,'w',encoding='utf8').write(s)

p='src/56_district.js'
s=open(p,encoding='utf8').read()
s=s.replace("fly.setColorAt(nf, flyCols[(v.i + v.j + v.k) % 3]); nf++;","fly.setColorAt(nf, flyCols[(v.i + v.j + v.k + 99) % 3]); nf++;")
s=s.replace("const bv = new VB(60, 4, 6); bv.box(0, 0, 1, 56, 2, 5, V(0xff7a2e)); bv.box(0, 2, 2, 56, 3, 4, V(0xf6f2e8)); bv.box(50, 0, 0, 60, 3, 6, V(0x8a8f98));\n    const bm = build(bv, { s: vs, px: 8, py: 0, pz: 3, mat: MAT.vox, jit: 0.03 }); grp.add(bm);","const bv = new VB(40, 4, 6); bv.box(0, 0, 1, 40, 2, 5, V(0xff7a2e)); bv.box(0, 2, 2, 40, 3, 4, V(0xf6f2e8)); bv.box(0, 0, 0, 9, 3, 6, V(0x8a8f98));\n    const bm = build(bv, { s: vs, px: 10, py: 0, pz: 3, mat: MAT.vox, jit: 0.03 }); grp.add(bm);")
s=s.replace("const L = 12, hx = b.grp.position.x + Math.cos(a) * -L * 0 , dirx = Math.sin(a + Math.PI / 2) * 0, tipx = b.grp.position.x + Math.cos(-a) * L, tipz = b.grp.position.z + Math.sin(-a) * L;","const L = 13, tipx = b.grp.position.x + Math.cos(a) * L, tipz = b.grp.position.z - Math.sin(a) * L;")
s=s.replace("const gyy = groundMax(p.x, p.z, 1); const bottom = gyy > -900 ? gyy : p.y - 14;\n      if (p.y - bottom < 60)","const gyy = groundMax(p.x, p.z, 1); const bottom = gyy;\n      if (gyy > -900 && p.y - bottom < 60)")
s=s.replace("pg.position.set(tip[0] - dirOut.x * 2, groundMax(tip[0] - 3, tip[2] - 3, 2) - 1, tip[2] - dirOut.z * 2); world.add(pg);","pg.position.set(last[0] - 2, groundMax(last[0] - 2, last[2], 2) - 1, last[2]); world.add(pg);")
s=s.replace("const p = c.getPoint(0.74 + k * 0.035); cabP.push","const p = c.getPointAt(0.60 + k * 0.055); cabP.push")
s=s.replace("const top = new THREE.Vector3(pg.position.x, pg.position.y + 31, pg.position.z);","const top = new THREE.Vector3(pg.position.x + 2, pg.position.y + 30, pg.position.z);")
s=s.replace("const u = clamp(s / len, 0, 1); return { p: c.getPoint(u), tg: c.getTangent(u), s };","const u = clamp(s / len, 0, 1); return { p: c.getPointAt(u), tg: c.getTangentAt(u), s };")
s=s.replace("const dirEnd = c.getTangent(1).clone(), endP = c.getPoint(1);","const dirEnd = c.getTangentAt(1).clone(), endP = c.getPointAt(1);")
s=s.replace("const u = 0.04 + 0.7 * k / (coilN - 1) * 1.0 + 0.0, p = c.getPoint(u), tg = c.getTangent(u);","const u = 0.03 + 0.62 * k / (coilN - 1), p = c.getPointAt(u), tg = c.getTangentAt(u);")
open(p,'w',encoding='utf8').write(s)

p='src/90_main.js'
s=open(p,encoding='utf8').read()
s=s.replace("buildSolar(); buildBeams();","buildSolar(); buildSelfBuild(); buildFarms(); buildDriver(); buildBeams();")
open(p,'w',encoding='utf8').write(s)
print('ok')
