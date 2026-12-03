import re
def sub(p, pairs):
    s=open(p,encoding='utf8').read()
    for a,b in pairs:
        if a not in s: print('MISSING in',p,':',a[:70])
        s=s.replace(a,b)
    open(p,'w',encoding='utf8').write(s)

sub('src/75_islets.js',[("ISLETS.push({ g, x, y, z, ph0: id * 0.37 }); BEAM_TARGETS.push({ x, y: y + 2, z });","ISLETS.push({ g, x, y, z, ph0: id * 0.37 });")])
sub('src/70_sky.js',[("  BEAM_TARGETS.push({ x: x0, y: y0 + 4, z: z0 });\n}","}"),
 ("const D = 2700, cp = [[-52, -5], [-34, 0.8], [-12, 4.4], [12, 6.2], [34, 4.9], [54, 1.0]]","const D = 2700, cp = [[-54, -9], [-36, -2.5], [-14, 2.6], [10, 5.4], [32, 4.6], [54, 0.0]]"),
 ("const sp = curve.getPointAt(0.74); st.position.copy(sp);","const sp = curve.getPointAt(0.80); st.position.copy(sp);"),
 ("st.scale.setScalar(1.15);","st.scale.setScalar(1.7);"),
 ("const spots = [];\n  for (let i = 0; i < 46; i++) {","const spots = [];\n  for (let i = 0; i < 40; i++) {"),
 ("const nearIsland = Math.abs(x) < 190 && z > -110 && z < 100 && y > -120 && y < 120; const nearTether = Math.hypot(x + 147, z - 50) < 14; const front = z > 130 && y > -20; ok = !nearIsland && !nearTether && !front;","const blockZone = Math.abs(x) < 225 && z > -150 && y > -135 && y < 150; const nearTether = Math.hypot(x + 147, z - 50) < 14; ok = !blockZone && !nearTether;"),
 ("mesh.scale.set(sc, sc * 0.8, sc);","mesh.scale.set(sc * 0.8, sc * 0.65, sc * 0.8);"),
 ("(1.6 + 1.9 * pulse) + vec3(0.4, 0.8, 1.0) * fr * 1.8;","(0.85 + 0.9 * pulse) + vec3(0.4, 0.8, 1.0) * fr * 1.1;"),
 ("halo.set(i, p.x, p.y, p.z, 30 + 6 * pulse, 0.5, 0.75, 0.9, 1.0);","halo.set(i, p.x, p.y, p.z, 14 + 3 * pulse, 0.28, 0.75, 0.9, 1.0);"),
 ("const N = 340, mh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5)","const N = 520, mh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.8, 0.8)"),
 ("cc.setRGB(0.5 + 1.2 * g, 1.2 + 1.4 * g, 1.6 + 1.6 * g); mh.setColorAt(i, cc);","cc.setRGB(0.25 + 0.55 * g, 0.75 + 0.7 * g, 0.95 + 0.8 * g); mh.setColorAt(i, cc);"),
 ("const rad = (0.5 + 3.4 * Math.pow(s, 0.8)) * (0.55 + 0.45 * hash3(i, 5, 6, 7))","const rad = (0.8 + 4.6 * Math.pow(s, 0.8)) * (0.55 + 0.45 * hash3(i, 5, 6, 7))"),
])
sub('src/66_transport.js',[("  BEAM_TARGETS.push({ x: pts[Math.floor(n * 0.25)].x, y: pts[Math.floor(n * 0.25)].y, z: pts[Math.floor(n * 0.25)].z });\n",""),
 ("strip([[-3.9, -0.55, Sd], [-3.9, 0, W], [3.9, 0, W], [3.9, -0.55, Sd]]);\n  strip([[-3.9, 0.0, D], [-3.5, 0.18, W], [3.5, 0.18, W], [3.9, 0.0, D]]);","strip([[-3.3, -0.5, Sd], [-3.3, 0, W], [3.3, 0, W], [3.3, -0.5, Sd]]);\n  strip([[-3.3, 0.0, D], [-3.0, 0.16, W], [3.0, 0.16, W], [3.3, 0.0, D]]);"),
 ("const W = HEX(0xf2f5f8), D = HEX(0xcfd6df), Sd = HEX(0x9aa6b4);","const W = HEX(0xdfe6ee), D = HEX(0xb7c2cf), Sd = HEX(0x8896a6);"),
])
sub('src/40_steward.js',[("new THREE.CylinderGeometry(0.3, 0.3, 1, 5, 1, true)","new THREE.CylinderGeometry(0.17, 0.17, 1, 5, 1, true)"),
 ("float I = (0.25 * shim + 0.9 * band) * fade * uK;","float I = (0.22 * shim + 0.75 * band) * fade * uK;"),
 ("new THREE.RingGeometry(1.6, 2.4, 24)","new THREE.RingGeometry(1.4, 1.9, 24)"),
 ("opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), T.length);","opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), T.length);"),
])
sub('src/30_water.js',[("const k0 = f.small ? 0.22 : 1; m.set(i, x, y, z, (10 + 18 * p) * k0, 0.30 * rise","const k0 = f.small ? 0.22 : 1; m.set(i, x, y, z, (10 + 18 * p) * k0, 0.16 * rise")])
sub('src/10_sky.js',[("vec3 zen = vec3(0.003,0.016,0.15), mid = vec3(0.025,0.11,0.48), hi = vec3(0.16,0.27,0.72);","vec3 zen = vec3(0.002,0.010,0.11), mid = vec3(0.016,0.075,0.40), hi = vec3(0.12,0.22,0.70);"),
 ("vec3 d = normalize(vDir); float h = d.y;","vec3 d = normalize(vDir); float h = d.y; float he = uEnv > 0.5 ? h : (h > 0.0 ? h * 3.4 : h);"),
 ("vec3 sky = mix(hor, hi, smoothstep(0.0, 0.14, h));\n    sky = mix(sky, mid, smoothstep(0.10, 0.42, h));\n    sky = mix(sky, zen, smoothstep(0.35, 0.95, h));","vec3 sky = mix(hor, hi, smoothstep(0.0, 0.14, he));\n    sky = mix(sky, mid, smoothstep(0.10, 0.42, he));\n    sky = mix(sky, zen, smoothstep(0.35, 0.95, he));"),
 ("float sd = max(dot(d, uSun), 0.);\n    sky += vec3(1.0,0.50,0.22) * (pow(sd, 5.) * 0.42 + pow(sd, 40.) * 0.9);","float sd = max(dot(d, uSun), 0.);\n    sky += vec3(1.0,0.50,0.22) * (pow(sd, 5.) * 0.30 + pow(sd, 40.) * 0.6);"),
 ("col = base * (0.10 + 1.55 * lit);","col = base * (0.06 + 0.78 * lit);"),
 ("0.42, 0.7, 1.25)","0.40, 0.7, 1.6)"),
 ("const sun = new THREE.DirectionalLight(SUN_COL, 4.0);","const sun = new THREE.DirectionalLight(SUN_COL, 4.4);"),
 ("scene.environmentIntensity = 0.5;","scene.environmentIntensity = 0.42;"),
 ("new THREE.Color(1.0, 0.72, 0.55), 0.28);","new THREE.Color(1.0, 0.72, 0.55), 0.18);"),
 ("c = mix(vec3(l), c, 1.12);","c = mix(vec3(l), c, 1.20);"),
 ("scene.fog = new THREE.FogExp2(FOG_COL, 0.00042);","scene.fog = new THREE.FogExp2(FOG_COL, 0.00032);"),
])
print('done')
