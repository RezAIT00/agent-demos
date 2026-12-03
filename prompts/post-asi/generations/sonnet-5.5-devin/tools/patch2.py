import re
p='src/30_water.js'
s=open(p,encoding='utf8').read()
s=s.replace("attribute vec3 aF; varying vec3 vF; varying vec3 vWorld;","attribute vec4 aF; varying vec4 vF; varying vec3 vWorld;")
s=s.replace("uniform float uPh; varying vec3 vF; varying vec3 vWorld;","uniform float uPh; varying vec4 vF; varying vec3 vWorld;")
s=s.replace("float fade = 1.0 - smoothstep(vF.z * 0.0 + 38.0, 78.0, d);","float fade = 1.0 - smoothstep(vF.w * 0.55, vF.w, d);")
s=s.replace("const out = 3.6 * (1 - Math.exp(-d / 7)), w = f.w * (1 + 0.28 * d / f.len);","const out = (f.out ?? 3.6) * (1 - Math.exp(-d / 7)), w = f.w * (1 + 0.28 * d / f.len);")
s=s.replace("A.push(u, d, w);","A.push(u, d, w, f.len);")
s=s.replace("g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 3));","g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 4));")
s=s.replace("const x = f.x + f.dx * 3.6 + Math.cos(a) * rad * (0.5 + p), z = f.z + f.dz * 3.6 + Math.sin(a) * rad * (0.5 + p);","const o3 = f.out ?? 3.6, x = f.x + f.dx * o3 + Math.cos(a) * rad * (0.5 + p), z = f.z + f.dz * o3 + Math.sin(a) * rad * (0.5 + p);")
s=s.replace("m.set(i, x, y, z, 10 + 18 * p, 0.34 * rise * (0.6 + 0.4 * hash2(i, 9)), 1, 0.98, 0.96);","const k0 = f.small ? 0.22 : 1; m.set(i, x, y, z, (10 + 18 * p) * k0, 0.30 * rise * (0.6 + 0.4 * hash2(i, 9)), 1, 0.98, 0.96);")
s=s.replace("const rad = (0.4 + hash2(i, 3) * 1.6) * (f.w * 0.5 + 2);","const rad = (0.4 + hash2(i, 3) * 1.6) * (f.w * 0.5 + 2);")
s=s.replace("const y = f.y - f.len * (0.82 + 0.2 * p) + p * 9 - 2;","const y = f.y - f.len * (0.82 + 0.2 * p) + p * (f.small ? 2 : 9) - 2;")
open(p,'w',encoding='utf8').write(s)

p='src/40_steward.js'
s=open(p,encoding='utf8').read()
s=s.replace("hover: 13, R: 34, r: 5.2 };","hover: 14, R: 40, r: 6.0 };")
s=s.replace("h.set(0, cp.x, cp.y, cp.z, 46 + 7 * pulse, 0.62, 1, 0.84, 0.5);","h.set(0, cp.x, cp.y, cp.z, 40 + 6 * pulse, 0.42, 1, 0.84, 0.5);")
s=s.replace("h.set(1, cp.x, cp.y, cp.z, 115 + 12 * pulse, 0.26, 1, 0.8, 0.42);","h.set(1, cp.x, cp.y, cp.z, 100 + 10 * pulse, 0.12, 1, 0.8, 0.42);")
s=s.replace("h.set(2, cp.x, cp.y, cp.z, 250, 0.10, 1, 0.78, 0.5);","h.set(2, cp.x, cp.y, cp.z, 220, 0.045, 1, 0.78, 0.5);")
s=s.replace("float I = (0.55 * shim + 1.7 * band) * fade * uK;","float I = (0.25 * shim + 0.9 * band) * fade * uK;")
s=s.replace("vec3 col = mix(vec3(1.0, 0.82, 0.5), vec3(0.8, 0.95, 1.0), band * 0.5) * I * 2.2;","vec3 col = mix(vec3(1.0, 0.82, 0.5), vec3(0.8, 0.95, 1.0), band * 0.5) * I * 1.7;")
open(p,'w',encoding='utf8').write(s)

p='src/50_arcology.js'
s=open(p,encoding='utf8').read()
s=s.replace("S.line(a[0], a[1], a[2], b[0], b[1], b[2], 0, 0); ","")
s=s.replace("const ff = { x: w.x, y: w.y, z: w.z, dx, dz, w: f.w, len: f.len, small: true };","const ff = { x: w.x, y: w.y, z: w.z, dx, dz, w: f.w, len: f.len, small: true, out: 1.2 };")
open(p,'w',encoding='utf8').write(s)

p='src/90_main.js'
s=open(p,encoding='utf8').read()
s=s.replace("buildSteward(); buildTemple(); buildElevator(); buildBeams();","buildSteward(); buildTemple(); buildElevator(); buildArcologies(); buildBeams();")
s=s.replace("dist: 540,","dist: 600,")
open(p,'w',encoding='utf8').write(s)
print('ok')
