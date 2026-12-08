// ---------------------------------------------------------------- the chef's knife (200 mm blade, 46 mm tall, 2.2 mm spine)
const KNIFE = { L: 200, H: 47 };
const BLADE_UP = { value: new THREE.Vector3(0, 1, 0) };
const knifeEdge = (x) => (x < 96 ? 0 : 17 * Math.pow((x - 96) / (KNIFE.L - 96), 2.1));
const knifeSpine = (x) => (x < 112 ? KNIFE.H - 1.5 * sat(1 - x / 30) : KNIFE.H - (KNIFE.H - 17) * Math.pow((x - 112) / (KNIFE.L - 112), 1.75));
const knifeThick = (x, h) => {
  const spine = lerp(2.3, 0.7, Math.pow(sat(x / KNIFE.L), 1.4));
  const k = sat(h);
  return 0.035 + spine * (0.12 * sat(k / 0.03) + 0.88 * Math.pow(sat(k / 0.75), 0.9));
};

function bladeGeom() {
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push(gridSurface(160, 40, (u, v) => {
      const x = u * KNIFE.L;
      const yb = knifeEdge(x), yt = knifeSpine(x);
      // more rows near the edge for the bevel
      const k = v < 0.35 ? (v / 0.35) * 0.09 : 0.09 + ((v - 0.35) / 0.65) * 0.91;
      const z = side * knifeThick(x, k) * 0.5 * (u > 0.992 ? (1 - u) / 0.008 : 1);
      return V3(x, yb + (yt - yb) * k, z);
    }, { flip: side < 0 }));
  }
  parts.push(gridSurface(160, 4, (u, v) => {
    const x = u * KNIFE.L;
    const t = knifeThick(x, 1) * 0.5 * (u > 0.992 ? (1 - u) / 0.008 : 1);
    const a = (v - 0.5) * Math.PI;
    return V3(x, knifeSpine(x) + Math.cos(a) * t * 0.35, Math.sin(a) * t);
  }));
  return mergeGeoms(parts);
}

function steelMaterial(wetRef) {
  return makeMaterial({
    name: 'steel',
    uniforms: { uWet: wetRef, uBladeUp: BLADE_UP },
    fragmentPars: 'uniform vec4 uWet; uniform vec3 uBladeUp; // uWet xyz: juice colour, w: amount',
    surface: `
      float x = vObj.x, y = vObj.y;
      float edgeY = x < 96.0 ? 0.0 : 17.0*pow((x-96.0)/104.0, 2.1);
      float h = y - edgeY;
      float brush = vnoise(vec3(x*0.18, y*9.0, 0.0))*0.6 + vnoise(vec3(x*0.9, y*31.0, 4.0))*0.4;
      float bevel = smoothstep(2.4, 1.9, h);
      float wave = fbm(vec3(x*0.16, y*0.3, 2.0));
      s.metal = 1.0;
      s.albedo = vec3(0.56,0.58,0.62) * (0.88 + 0.24*brush*(1.0-bevel)) * mix(1.0, 1.3, bevel);
      s.rough = mix(0.10 + 0.08*brush, 0.045, bevel);
      float k = clamp(h / 47.0, 0.0, 1.0);
      s.N = normalize(s.Ng + uBladeUp*((k - 0.30)*1.25 + (brush-0.5)*0.045 - bevel*0.28));
      s.ambScale = vec3(1.15, 1.2, 1.3);
      // what a convex-ground blade mirrors by a window: warm board, teal tiles, then two hard bars of daylight
      float wob = 0.035*sin(x*0.024) + 0.012*sin(x*0.11 + 1.7) + (brush-0.5)*0.05;
      float bar = exp(-sq((k + wob - 0.62)/0.07));
      float bar2 = exp(-sq((k + wob*0.6 - 0.84)/0.028));
      float mullion = 0.72 + 0.28*smoothstep(-0.2, 0.25, sin(x*0.062 + k*5.0));
      vec3 refl = vec3(2.3,2.2,2.05)*bar*mullion + vec3(1.1,1.25,1.45)*bar2;
      refl += vec3(0.02,0.30,0.34)*exp(-sq((k + wob - 0.40)/0.09));
      refl += vec3(0.46,0.22,0.05)*exp(-sq((k + wob - 0.16)/0.085));
      float edgeLine = exp(-sq((h - 0.55)/0.42));
      refl += vec3(2.6,2.5,2.3) * edgeLine * (0.55 + 0.9*smoothstep(0.45, 0.75, vnoise(vec3(x*0.35, 0.0, 3.0))));
      s.emissive = refl * (0.82 + 0.36*brush) * (1.0 - 0.35*smoothstep(165.0, 200.0, x));
      float patina = smoothstep(0.55, 0.8, fbm(vec3(x*0.05, y*0.09, 7.0)));
      s.albedo *= 1.0 - 0.06*patina;
      // juice film dragged up the blade
      float cutZone = exp(-sq((x - 118.0)/48.0));
      float film = cutZone * smoothstep(38.0, 4.0, h + (wave-0.5)*34.0) * uWet.w;
      vec3 beads = voronoi3(vec3(x*0.55, y*0.55, 1.0));
      float bead = smoothstep(0.34, 0.12, beads.x) * step(0.62, beads.z) * cutZone * smoothstep(40.0, 10.0, h) * uWet.w;
      float w = clamp(film*smoothstep(0.35,0.6,wave+film*0.3) + bead, 0.0, 1.0);
      s.albedo = mix(s.albedo, s.albedo*mix(vec3(1.0), uWet.xyz, 0.65), w);
      s.coat = w; s.coatRough = 0.02;
      s.coatN = bumpNormal(s.Ng, vWPos, bead*0.7 + film*wave*0.25, 1.0);
    `,
  });
}

function buildKnife(scene) {
  const knife = new THREE.Group();
  const inner = new THREE.Group();
  const wet = { value: new THREE.Vector4(0.6, 0.95, 0.2, 1.0) };
  inner.add(new THREE.Mesh(bladeGeom(), steelMaterial(wet)));
  // bolster
  const bol = gridSurface(10, 48, (u, v) => {
    const a = v * TAU, x = lerp(-13, 3, u);
    const k = u > 0.6 ? lerp(1, 0.18, smooth(0.6, 1, u)) : 1;
    const ry = lerp(14.5, 23.2, smooth(0.1, 1, u)), cy = lerp(31, 23.5, smooth(0.1, 1, u));
    return V3(x, cy + Math.sin(a) * ry, Math.cos(a) * 7.2 * k);
  }, { closedU: false, flip: true });
  inner.add(new THREE.Mesh(bol, pbr({ color: '#b9bcc0', metal: 1, rough: 0.16 })));
  // handle scales: dark walnut with three brass rivets
  const walnut = makeMaterial({
    name: 'walnut',
    surface: `
      float g = fbm(vec3(vObj.x*0.035, vObj.y*0.35, vObj.z*0.35));
      float ring = fract(g*7.0);
      vec3 c = mix(vec3(0.045,0.016,0.006), vec3(0.19,0.072,0.022), smoothstep(0.2,0.8,ring));
      s.albedo = c * (0.8+0.4*vnoise(vObj*vec3(0.2,3.0,3.0)));
      s.rough = 0.45; s.coat = 0.8; s.coatRough = 0.1;
    `,
  });
  const grip = gridSurface(60, 48, (u, v) => {
    const a = v * TAU, x = lerp(-128, -12, u);
    const end = u < 0.06 ? Math.sqrt(sat(u / 0.06)) * 0.9 + 0.1 : 1;
    const ry = (14.8 + 2.6 * Math.exp(-(((u - 0.06) / 0.16) ** 2)) + 1.4 * Math.sin(u * 3.4)) * end;
    const rz = (8.6 + 0.8 * Math.sin(u * 3.1)) * end;
    const c = Math.cos(a), s = Math.sin(a);
    const sq4 = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.72);
    return V3(x, 31 - 3.5 * smooth(0.35, 0.0, u) + sq4(s) * ry, sq4(c) * rz);
  }, { flip: true });
  inner.add(new THREE.Mesh(grip, walnut));
  const brass = pbr({ color: '#e0b04e', metal: 1, rough: 0.2 });
  for (const x of [-32, -66, -100]) {
    const c = new THREE.CylinderGeometry(4.2, 4.2, 19.2, 28);
    c.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(c, brass); m.position.set(x, 31, 0); inner.add(m);
  }
  // juice beads on both faces near the cut
  const r = rng(66), beads = [];
  for (let i = 0; i < 90; i++) {
    const x = 120 + r.gauss() * 30, side = r.sign();
    const h = Math.pow(r(), 1.6) * 30 + 3;
    const y = knifeEdge(x) + h;
    if (y > knifeSpine(x) - 2) continue;
    const t = knifeThick(x, h / (knifeSpine(x) - knifeEdge(x))) * 0.5;
    beads.push({ p: V3(x, y, side * t), n: V3(0, 0.15, side), r: 0.18 + Math.pow(r(), 3) * 0.8, h: 0.42 });
  }
  const dew = dewDrops(beads, dewMaterial('#d9ff9a'));
  inner.add(dew);
  knife.add(inner);
  knife.matrixAutoUpdate = false;
  scene.add(knife);
  return { group: knife, wet, dew };
}

// place the knife so that blade point (contactX, 0) sits at p with the blade heading `yaw` (0 = tip toward +z)
function knifeMatrix(m, p, yaw, rock, lean, contactX) {
  const dir = V3(Math.sin(yaw), 0, Math.cos(yaw));
  const side = V3(-dir.z, 0, dir.x);                 // blade local z
  const X = dir.clone().applyAxisAngle(side, rock);
  const Y = V3(0, 1, 0).applyAxisAngle(side, rock).applyAxisAngle(X, lean);
  const Z = V3().crossVectors(X, Y);
  m.makeBasis(X, Y, Z);
  const off = V3(contactX, knifeEdge(contactX), 0).applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z));
  m.setPosition(p.clone().sub(off));
  BLADE_UP.value.copy(Y);
  return m;
}
