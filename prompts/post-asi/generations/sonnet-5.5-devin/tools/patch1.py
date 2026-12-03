p='src/20_terrain.js'
s=open(p,encoding='utf8').read()
a=s.index("const LAY = {")
b=s.index("/* ----------------------------------------------------------------- shape */")
newlay="""const LAY = {
  steward: { x: 0, z: -22, y: 14 },
  plaza: { x: 0, z: -1, r: 17, y: 14 },
  elevator: { x: -147, z: 50, r: 15 },
  driver: { x: 142, z: 40, r: 14 },
  glacier: { x: -42, z: -46 },
  arco: [
    { x: -72, z: -10, h: 60, s: 11 }, { x: -96, z: 0, h: 52, s: 12 }, { x: -122, z: 18, h: 46, s: 13 },
    { x: 76, z: -6, h: 58, s: 14 }, { x: 100, z: 0, h: 50, s: 15 },
  ],
  build: { x: 118, z: 22, r: 15 },
  museum: { x: -27, z: -5, r: 11, y: 14 },
  agora: { x: 54, z: 5, r: 15 },
  chess: { x: 24, z: 1, r: 10, y: 14 },
  solar: { x: 140, z: 44, r: 15 },
  farms: { x: 82, z: -24, rx: 30, rz: 16 },
  valley: { x: -110, z: 14, clear: { x: -112, z: 26, r: 18 } },
};

"""
s=s[:a]+newlay+s[b:]
s=s.replace("function genHeights() {\n","""function resolveLayout() {
  const hb = (o) => { const gx = wx2g(o.x), gz = wz2g(o.z); return baseHeight(o.x, o.z, gx, gz, Math.max(8, -SD[ci(gx, gz)])); };
  for (const o of [...LAY.arco, LAY.build, LAY.agora, LAY.solar, LAY.elevator, LAY.driver]) if (o.y === undefined) o.y = Math.round(hb(o));
  LAY.elevator.y = Math.max(LAY.elevator.y, 8); LAY.driver.y = Math.max(LAY.driver.y, 8);
  for (const a of LAY.arco) a.y = clamp(a.y, 8, 16);
}
function genHeights() {
  resolveLayout();
""",1)
s=s.replace("    fl(LAY.driver.x, LAY.driver.z, 14, 8, 8);","    fl(LAY.driver.x, LAY.driver.z, 14, LAY.driver.y, 8);")
s=s.replace("    fl(LAY.elevator.x, LAY.elevator.z, 15, LAY.elevator.y, 8);","    fl(LAY.elevator.x, LAY.elevator.z, 15, LAY.elevator.y, 8);")
open(p,'w',encoding='utf8').write(s)

p='src/21_fill.js'
s=open(p,encoding='utf8').read()
s=s.replace("x - F.x) / 34, (z - F.z) / 22)","x - F.x) / F.rx, (z - F.z) / F.rz)")
s=s.replace("R(LAY.driver, 22); R(LAY.farms, 28);","R(LAY.driver, 22); R(LAY.farms, 22); R(LAY.valley.clear, LAY.valley.clear.r);")
open(p,'w',encoding='utf8').write(s)

p='src/90_main.js'
s=open(p,encoding='utf8').read()
if 'buildSteward' not in s:
    s=s.replace("setupFalls();\n","setupFalls();\nbuildSteward(); buildTemple(); buildElevator(); buildBeams();\n",1)
open(p,'w',encoding='utf8').write(s)
print('patched')
