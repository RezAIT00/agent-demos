def sub(p, pairs):
    s=open(p,encoding='utf8').read()
    for a,b in pairs:
        if a not in s: print('MISSING in',p,':',a[:80])
        s=s.replace(a,b)
    open(p,'w',encoding='utf8').write(s)
sub('src/20_terrain.js',[
 ("{ x: -122, z: 18, h: 46, s: 13 },","{ x: -144, z: 20, h: 46, s: 13 },"),
 ("valley: { x: -110, z: 14, clear: { x: -112, z: 26, r: 18 } },","valley: { x: -112, z: 16, clear: { x: -114, z: 24, r: 21 } },"),
])
sub('src/21_fill.js',[
 ("      if (rr < 0.018 && hash3(gx, 3, gz) < 0.5) plantRedwood(gx, gz, r);\n      else if (rr < 0.075 && fm > -0.1) plantOak(gx, gz, r, 1.15);\n      else if (rr < 0.095) plantBush(gx, gz, r);\n      continue;",
  "      const behind = z < LAY.valley.clear.z - 12 || x < LAY.valley.clear.x - 24;\n      if (behind && rr < 0.016) plantRedwood(gx, gz, r);\n      else if (rr < (behind ? 0.07 : 0.028) && fm > -0.1) plantOak(gx, gz, r, behind ? 1.1 : 0.85);\n      else if (rr < 0.09) plantBush(gx, gz, r);\n      continue;"),
 ("if (y > top - 20 && NZ.n3(x * 0.2, y * 0.3, z * 0.2 + 8) > 0.38) d[k] = V(pickp([0x57a040, 0x468f38], gx, y, gz));","if (y > top - 20 && NZ.n3(x * 0.2, y * 0.3, z * 0.2 + 8) > 0.52) d[k] = V(pickp([0x57a040, 0x468f38], gx, y, gz));"),
 ("if (mn > 0.02) { d[k] = V(pickp([0x4f9a3c, 0x62ae44, 0x3f8a38], gx, y, gz)); continue; }","if (mn > 0.16) { d[k] = V(pickp([0x4f9a3c, 0x62ae44, 0x3f8a38], gx, y, gz)); continue; }"),
 ("    if (r() > 0.16) continue;\n    const len = 5","    if (r() > 0.1) continue;\n    const len = 5"),
 ("if (top > 15 && top < 30 && rr < 0.12 && fm > -0.2) { plantConifer(gx, gz, r); continue; }","if (top > 17 && top < 30 && rr < 0.07 && fm > -0.2) { plantConifer(gx, gz, r); continue; }"),
 ("if (t === S.FOREST) { if (rr < 0.13) plantOak(gx, gz, r); else if (rr < 0.17) plantBush(gx, gz, r); continue; }\n    if (rr < 0.012) plantOak(gx, gz, r); else if (rr < 0.028) plantBush(gx, gz, r);","if (t === S.FOREST) { if (rr < 0.10) plantOak(gx, gz, r, 0.85); else if (rr < 0.14) plantBush(gx, gz, r); continue; }\n    if (rr < 0.010) plantOak(gx, gz, r, 0.85); else if (rr < 0.028) plantBush(gx, gz, r);"),
])
print('ok')
