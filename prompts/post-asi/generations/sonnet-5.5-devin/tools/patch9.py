def sub(p, pairs):
    s=open(p,encoding='utf8').read()
    for a,b in pairs:
        if a not in s: print('MISSING in',p,':',a[:80])
        s=s.replace(a,b)
    open(p,'w',encoding='utf8').write(s)

sub('src/10_sky.js',[
 ("    vec3 base = mix(vec3(0.86,0.85,0.88), vec3(0.58,0.58,0.64), maria*0.8);\n    base *= 0.85 + 0.3 * cr;","    vec3 base = mix(vec3(0.92,0.9,0.88), vec3(0.34,0.36,0.46), maria*0.85);\n    base *= 0.55 + 0.75 * smoothstep(0.35, 0.7, cr);"),
 ("col = base * (0.06 + 0.78 * lit);","col = base * (0.05 + 0.62 * lit);"),
])
sub('src/70_sky.js',[
 ("const sp = curve.getPointAt(0.80); st.position.copy(sp);","const sp = curve.getPointAt(0.665); st.position.copy(sp);"),
 ("const blockZone = Math.abs(x) < 225 && z > -150 && y > -135 && y < 150;","const blockZone = Math.abs(x) < 262 && z > -170 && y > -140 && y < 150;"),
 ("const lip = findLip(-76, 34, 0, 1); if (!lip) return;\n  const x0 = lip[0], z0 = lip[1] + 1.0, y0 = groundY(lip[0], lip[1] - 1) + 0.5;","const lip = findLip(122, 12, 1, 0.12); if (!lip) return;\n  const x0 = lip[0] + 1.0, z0 = lip[1] + 0.2, y0 = groundY(lip[0] - 1, lip[1]) + 0.5;"),
 ("cm.position.set(x0 + 2, y0 + H + 2, z0 + 3); cm.scale.set(1.5, 1.3, 1.5);","cm.position.set(x0 + 4, y0 + H + 4, z0 + 2); cm.scale.set(1.2, 1.0, 1.2);"),
 ("const spots = [[-100, 20], [-62, 36], [-20, 40], [24, 42], [64, 38], [102, 24], [-40, 0], [50, -4], [-120, 6]];","const spots = [[-100, 24], [-62, 40], [-20, 43], [24, 44], [64, 41], [102, 30], [-132, 40], [130, 40], [-40, 6], [50, 4]];"),
 ("const by = BT[ci(gx, gz)], L = 16 + (i % 3) * 5, rad = 2.6 + (i % 2) * 1.1;","const by = BT[ci(gx, gz)], L = 22 + (i % 3) * 6, rad = 3.4 + (i % 2) * 1.2;"),
])
sub('src/21_fill.js',[
 ("if (Math.abs(vn) < 0.017 && mask > 0.0 && y < top - 5) { d[k] = V(hash3(gx, y, gz, 2) < 0.15 ? 0xc8f8ff : 0x1fd2ff, 3); continue; }","if (Math.abs(vn) < 0.0115 && mask > 0.08 && y < top - 5) { d[k] = V(hash3(gx, y, gz, 2) < 0.12 ? 0xc8f8ff : 0x1fd2ff, 2); continue; }"),
])
sub('src/30_water.js',[
 ("const k0 = f.small ? 0.22 : 1; m.set(i, x, y, z, (10 + 18 * p) * k0, 0.16 * rise","const k0 = f.small ? 0.22 : 0.62; m.set(i, x, y, z, (10 + 18 * p) * k0, 0.13 * rise"),
])
sub('src/66_transport.js',[
 ("let hy = win(th, 9, 'max'); hy = win(hy, 12, 'avg'); hy = win(hy, 12, 'avg'); hy = hy.map(h => h + 5.6);","let hy = win(th, 5, 'max'); hy = win(hy, 9, 'avg'); hy = win(hy, 9, 'avg'); hy = hy.map(h => h + 4.6);"),
])
sub('src/56_district.js',[
 ("for (const z of [4, 14, 24, 34, 44]) pts.push([rimX(z) - 2, 0, z]);","for (const z of [22, 30, 38, 46]) pts.push([rimX(z) - 2, 0, z]);"),
 ("BEAM_TARGETS.push({ x: pts[1][0], y: pts[1][1], z: pts[1][2] });","BEAM_TARGETS.push({ x: pts[1][0], y: pts[1][1], z: pts[1][2] });"),
])
sub('src/90_main.js',[("const CAMP = { tx: 0, ty: 8,","const CAMP = { tx: 10, ty: 8,")])
print('done')
