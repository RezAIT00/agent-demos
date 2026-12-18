import * as THREE from 'three';

/**
 * Custom GLSL animated glowing V-wake shader ribbon trailing behind moving harbor vessels.
 */
function createWakeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffe7bd) }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float back = 1.0 - vUv.y;
        float dx = abs(vUv.x - 0.5) * 2.0;
        // Authentic Kelvin 19.5-deg wake wedge widening gently astern
        float arm = mix(0.12, 0.80, pow(back, 0.85));
        float vLine = exp(-pow((dx - arm) / (0.075 + back * 0.09), 2.0));
        float centerWash = exp(-pow(dx / (0.12 + back * 0.14), 2.0)) * (1.0 - back * 0.68);
        float rip = 0.68 + 0.32 * sin(back * 42.0 - uTime * 5.0 + dx * 14.0);
        float rip2 = 0.76 + 0.24 * sin(back * 23.0 - uTime * 2.9 - dx * 8.0);
        float fade = smoothstep(0.0, 0.12, back) * smoothstep(1.0, 0.22, back);
        float alpha = (vLine * 0.84 + centerWash * 0.48) * rip * rip2 * fade * 0.76;
        if (alpha < 0.01) discard;
        vec3 col = mix(vec3(1.0, 0.84, 0.62), vec3(1.0, 0.98, 0.94), vLine * 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

function addWake(vessel, width, length, sternZ, wakeMat) {
  const geo = new THREE.PlaneGeometry(width, length, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.rotateY(Math.PI);
  const mesh = new THREE.Mesh(geo, wakeMat);
  mesh.position.set(0, 0.36, sternZ - length * 0.5);
  vessel.add(mesh);
}

/**
 * Builds a sleek pointed marine hull using ExtrudeGeometry (+Z forward, bottom at Y = -0.6).
 */
function makeHullGeo(halfBeam, len, depth, sternRound = 0.88, flare = 0.0) {
  const s = new THREE.Shape();
  const half = len * 0.5;
  s.moveTo(-halfBeam * sternRound, -half);
  s.lineTo(halfBeam * sternRound, -half);
  s.quadraticCurveTo(halfBeam * 1.04, -half * 0.35, halfBeam, half * 0.14);
  s.quadraticCurveTo(halfBeam * 0.78, half * 0.68, 0, half);
  s.quadraticCurveTo(-halfBeam * 0.78, half * 0.68, -halfBeam, half * 0.14);
  s.quadraticCurveTo(-halfBeam * 1.04, -half * 0.35, -halfBeam * sternRound, -half);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.10,
    bevelSize: halfBeam * 0.06,
    bevelSegments: 2,
    curveSegments: 14
  });
  geo.rotateX(-Math.PI / 2);
  geo.rotateY(Math.PI);
  if (flare > 0) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const yNorm = Math.max(0, p.getY(i) / depth);
      const zNorm = Math.max(0, p.getZ(i) / half);
      p.setX(i, p.getX(i) * (1 + flare * yNorm * (0.3 + 0.7 * zNorm)));
    }
    geo.computeVertexNormals();
  }
  geo.translate(0, -0.6, 0);
  return geo;
}

function addNavLights(group, halfBeam, bowZ, sternZ, mastY, mats) {
  const port = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 6), mats.redGlow);
  port.position.set(-halfBeam, mastY * 0.45, bowZ * 0.2);
  const stbd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 6), mats.greenGlow);
  stbd.position.set(halfBeam, mastY * 0.45, bowZ * 0.2);
  const mastL = new THREE.Mesh(new THREE.SphereGeometry(0.52, 6, 6), mats.warmGlow);
  mastL.position.set(0, mastY, 0);
  const sternL = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), mats.warmGlow);
  sternL.position.set(0, mastY * 0.35, sternZ);
  group.add(port, stbd, mastL, sternL);
}

/**
 * Multi-deck illuminated Passenger Ferry (32..42 m long, curved extruded hull!).
 */
function buildFerry(len, mats) {
  const g = new THREE.Group();
  const hb = len * 0.145;

  const hull = new THREE.Mesh(makeHullGeo(hb, len, 2.7, 0.92, 0.14), mats.navyHull);
  g.add(hull);
  const rubRail = new THREE.Mesh(makeHullGeo(hb * 1.03, len * 0.99, 0.42, 0.92, 0.1), mats.goldTrim);
  rubRail.position.y = 2.4;
  g.add(rubRail);

  const d1 = new THREE.Mesh(makeHullGeo(hb * 0.88, len * 0.78, 2.6, 0.96, 0.0), mats.whiteHull);
  d1.position.set(0, 2.8, -len * 0.05);
  const w1 = new THREE.Mesh(makeHullGeo(hb * 0.90, len * 0.72, 1.35, 0.96, 0.0), mats.warmGlow);
  w1.position.set(0, 3.6, -len * 0.05);
  g.add(d1, w1);

  const d2 = new THREE.Mesh(makeHullGeo(hb * 0.76, len * 0.62, 2.3, 0.95, 0.0), mats.whiteHull);
  d2.position.set(0, 5.5, -len * 0.06);
  const w2 = new THREE.Mesh(makeHullGeo(hb * 0.78, len * 0.56, 1.15, 0.95, 0.0), mats.amberGlow);
  w2.position.set(0, 6.2, -len * 0.06);
  g.add(d2, w2);

  const bridge = new THREE.Mesh(makeHullGeo(hb * 0.52, len * 0.24, 1.9, 0.92, 0.0), mats.darkGlass);
  bridge.position.set(0, 8.0, len * 0.10);
  const roof = new THREE.Mesh(makeHullGeo(hb * 0.60, len * 0.29, 0.45, 0.92, 0.0), mats.whiteHull);
  roof.position.set(0, 9.9, len * 0.09);
  for (const sx of [-1, 1]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 2.8, 8), mats.navyHull);
    stack.position.set(sx * hb * 0.34, 8.9, -len * 0.16);
    stack.rotation.x = -0.22;
    g.add(stack);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 4.4, 6), mats.whiteHull);
  mast.position.set(0, 12.0, len * 0.08);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 0.36), mats.whiteHull);
  radarBar.position.set(0, 12.8, len * 0.08);
  g.add(bridge, roof, mast, radarBar);

  addNavLights(g, hb * 1.05, len * 0.42, -len * 0.46, 14.2, mats);
  return { group: g, wakeW: hb * 4.4, wakeL: len * 2.4, sternZ: -len * 0.48 };
}

/**
 * Sleek Sculpted Luxury Superyacht (22..34 m long, raked flared bow, swept superstructure).
 */
function buildYacht(len, mats) {
  const g = new THREE.Group();
  const hb = len * 0.125;

  const hull = new THREE.Mesh(makeHullGeo(hb, len, 2.2, 0.80, 0.22), mats.whiteHull);
  g.add(hull);
  const hullLine = new THREE.Mesh(makeHullGeo(hb * 1.03, len * 0.88, 0.38, 0.82, 0.16), mats.goldTrim);
  hullLine.position.y = 1.65;
  const hullWin = new THREE.Mesh(makeHullGeo(hb * 1.04, len * 0.56, 0.42, 0.85, 0.10), mats.darkGlass);
  hullWin.position.set(0, 1.0, -len * 0.04);
  g.add(hullLine, hullWin);

  const teak = new THREE.Mesh(new THREE.BoxGeometry(hb * 1.48, 0.18, len * 0.26), mats.teak);
  teak.position.set(0, 2.25, -len * 0.33);
  g.add(teak);

  const c1 = new THREE.Mesh(makeHullGeo(hb * 0.78, len * 0.62, 1.9, 0.90, 0.0), mats.whiteHull);
  c1.position.set(0, 2.15, -len * 0.06);
  const g1 = new THREE.Mesh(makeHullGeo(hb * 0.80, len * 0.54, 0.92, 0.92, 0.0), mats.warmGlow);
  g1.position.set(0, 2.75, -len * 0.06);
  const c2 = new THREE.Mesh(makeHullGeo(hb * 0.56, len * 0.38, 1.45, 0.88, 0.0), mats.whiteHull);
  c2.position.set(0, 4.1, -len * 0.09);
  const g2 = new THREE.Mesh(makeHullGeo(hb * 0.58, len * 0.30, 0.68, 0.90, 0.0), mats.darkGlass);
  g2.position.set(0, 4.55, -len * 0.07);

  const arch = new THREE.Mesh(new THREE.BoxGeometry(hb * 1.15, 2.2, 0.85), mats.whiteHull);
  arch.position.set(0, 5.8, -len * 0.14);
  arch.rotation.x = -0.38;
  for (const sx of [-1, 1]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), mats.whiteHull);
    dome.position.set(sx * hb * 0.32, 7.1, -len * 0.17);
    g.add(dome);
  }
  const sternGlow = new THREE.Mesh(new THREE.BoxGeometry(hb * 1.25, 0.42, 0.55), mats.cyanGlow);
  sternGlow.position.set(0, 0.45, -len * 0.49);
  g.add(c1, g1, c2, g2, arch, sternGlow);

  addNavLights(g, hb * 0.95, len * 0.38, -len * 0.48, 7.4, mats);
  return { group: g, wakeW: hb * 4.8, wakeL: len * 2.5, sternZ: -len * 0.48 };
}

/**
 * Massive Container Ship / Cargo Freighter (88..124 m long, sculpted hull + lifeboats + stacks).
 */
function buildContainerShip(len, mats, rng) {
  const g = new THREE.Group();
  const hb = len * 0.092;
  const hullH = 7.4;

  const boot = new THREE.Mesh(makeHullGeo(hb * 0.97, len * 0.98, 2.8, 0.90, 0.05), mats.rustRed);
  boot.position.y = -0.6;
  const hull = new THREE.Mesh(makeHullGeo(hb, len, hullH - 2.2, 0.90, 0.16), mats.darkHull);
  hull.position.y = 2.0;
  const stripe = new THREE.Mesh(makeHullGeo(hb * 1.02, len * 0.99, 0.5, 0.90, 0.10), mats.whiteHull);
  stripe.position.y = 5.9;
  g.add(boot, hull, stripe);

  const boxCols = [
    new THREE.MeshStandardMaterial({ color: 0xb8472e, roughness: 0.62, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0x26547c, roughness: 0.62, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0xd49a38, roughness: 0.62, metalness: 0.22 }),
    new THREE.MeshStandardMaterial({ color: 0x2f6e62, roughness: 0.62, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0xc2c8cc, roughness: 0.52, metalness: 0.30 }),
    new THREE.MeshStandardMaterial({ color: 0x8f2d34, roughness: 0.62, metalness: 0.22 })
  ];
  const cw = hb * 0.42, ch = 2.5, cl = len * 0.11;
  const cGeo = new THREE.BoxGeometry(cw - 0.3, ch - 0.16, cl - 0.42);
  for (let row = 0; row < 5; row++) {
    const cz = -len * 0.12 + row * cl;
    for (let col = -1; col <= 1; col++) {
      const stackH = 2 + Math.floor(rng() * 3);
      for (let st = 0; st < stackH; st++) {
        const cm = new THREE.Mesh(cGeo, boxCols[Math.floor(rng() * boxCols.length)]);
        cm.position.set(col * (cw * 1.15), hullH + st * ch + 1.0, cz);
        g.add(cm);
      }
    }
  }

  const fMast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 7.5, 6), mats.whiteHull);
  fMast.position.set(0, hullH + 3.6, len * 0.42);
  g.add(fMast);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(hb * 1.65, 13.5, len * 0.115), mats.whiteHull);
  tower.position.set(0, hullH + 6.8, -len * 0.30);
  for (let dy = 0; dy < 3; dy++) {
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(hb * 1.68, 0.9, len * 0.118), dy === 2 ? mats.warmGlow : mats.darkGlass);
    winBand.position.set(0, hullH + 5.2 + dy * 3.1, -len * 0.30);
    g.add(winBand);
  }
  for (const sx of [-1, 1]) {
    const boat = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 3.2, 4, 8), mats.orangeBoat);
    boat.rotation.x = Math.PI / 2;
    boat.position.set(sx * hb * 0.94, hullH + 3.0, -len * 0.28);
    g.add(boat);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(hb * 2.18, 2.2, len * 0.042), mats.whiteHull);
  wing.position.set(0, hullH + 13.6, -len * 0.28);
  const bWin = new THREE.Mesh(new THREE.BoxGeometry(hb * 2.12, 1.05, len * 0.045), mats.warmGlow);
  bWin.position.set(0, hullH + 13.8, -len * 0.278);
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(hb * 0.62, 6.2, len * 0.056), mats.rustRed);
  funnel.position.set(0, hullH + 16.4, -len * 0.335);
  const funnelBand = new THREE.Mesh(new THREE.BoxGeometry(hb * 0.64, 1.2, len * 0.058), mats.darkHull);
  funnelBand.position.set(0, hullH + 18.2, -len * 0.335);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 7.6, 6), mats.whiteHull);
  mast.position.set(0, hullH + 18.2, -len * 0.28);
  g.add(tower, wing, bWin, funnel, funnelBand, mast);

  addNavLights(g, hb * 1.12, len * 0.44, -len * 0.46, hullH + 22.0, mats);
  return { group: g, wakeW: hb * 4.2, wakeL: len * 1.9, sternZ: -len * 0.48 };
}

/**
 * Graceful coastal Sailboat catching golden sunset light on billowing sails.
 */
function buildSailboat(len, mats) {
  const g = new THREE.Group();
  const hb = len * 0.135;
  const hull = new THREE.Mesh(makeHullGeo(hb, len, 1.5, 0.72, 0.12), mats.whiteHull);
  g.add(hull);
  const trim = new THREE.Mesh(makeHullGeo(hb * 1.03, len * 0.96, 0.28, 0.72, 0.08), mats.navyHull);
  trim.position.y = 0.85;
  g.add(trim);

  const mastH = len * 1.15;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.20, mastH, 6), mats.whiteHull);
  mast.position.set(0, mastH * 0.5 + 1.1, len * 0.06);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(-len * 0.38, 0.5);
  sailShape.quadraticCurveTo(-len * 0.22, mastH * 0.55, 0, mastH * 0.90);
  sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape, 8), mats.sailWarm);
  sail.rotation.y = Math.PI / 2 + 0.14;
  sail.position.set(0, 2.2, len * 0.05);

  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(len * 0.26, 0.0);
  jibShape.lineTo(0, mastH * 0.78);
  jibShape.closePath();
  const jib = new THREE.Mesh(new THREE.ShapeGeometry(jibShape, 6), mats.sailWarm);
  jib.rotation.y = Math.PI / 2 + 0.18;
  jib.position.set(0, 2.1, len * 0.09);

  const cabinGlow = new THREE.Mesh(new THREE.BoxGeometry(hb * 1.25, 0.52, len * 0.20), mats.warmGlow);
  cabinGlow.position.set(0, 1.5, -len * 0.05);
  g.add(mast, sail, jib, cabinGlow);
  addNavLights(g, hb * 0.9, len * 0.3, -len * 0.42, mastH + 1.0, mats);
  return { group: g, wakeW: hb * 4.8, wakeL: len * 2.2, sternZ: -len * 0.44 };
}

/**
 * Builds 28 illuminated ferries, yachts, container ships, and sailboats
 * traveling smoothly along clear shipping & harbor bay routes with animated wakes.
 */
export function buildHarborVessels({ rng }) {
  const root = new THREE.Group();
  root.name = 'harbor_vessels';

  const mats = {
    whiteHull: new THREE.MeshStandardMaterial({ color: 0xeee9e0, roughness: 0.34, metalness: 0.20 }),
    navyHull: new THREE.MeshStandardMaterial({ color: 0x1a3350, roughness: 0.42, metalness: 0.28 }),
    darkHull: new THREE.MeshStandardMaterial({ color: 0x1e252f, roughness: 0.54, metalness: 0.34 }),
    rustRed: new THREE.MeshStandardMaterial({ color: 0x8f2c24, roughness: 0.66, metalness: 0.16 }),
    orangeBoat: new THREE.MeshStandardMaterial({ color: 0xd95f26, roughness: 0.42, metalness: 0.15 }),
    teak: new THREE.MeshStandardMaterial({ color: 0x8d6340, roughness: 0.78, metalness: 0.06 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x101c2c, roughness: 0.12, metalness: 0.88 }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xd9a85b, roughness: 0.22, metalness: 0.85 }),
    sailWarm: new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: new THREE.Color(0xffb870),
      emissiveIntensity: 0.18,
      roughness: 0.78,
      side: THREE.DoubleSide
    }),
    warmGlow: new THREE.MeshBasicMaterial({ color: 0xffe0a3 }),
    amberGlow: new THREE.MeshBasicMaterial({ color: 0xffac52 }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x7ae2ff }),
    redGlow: new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
    greenGlow: new THREE.MeshBasicMaterial({ color: 0x35e67d })
  };

  const wakeMat = createWakeMaterial();

  const vesselSpecs = [
    // 5 Hero Container Ships
    { type: 'cargo', len: 108, x: 18,   z: 5265, heading: 0.08,  speed: 6.2 },
    { type: 'cargo', len: 124, x: 355,  z: 5255, heading: -1.35, speed: 5.5 },
    { type: 'cargo', len: 96,  x: -365, z: 5190, heading: 1.48,  speed: 5.8 },
    { type: 'cargo', len: 88,  x: 195,  z: 5055, heading: -0.92, speed: 4.8 },
    { type: 'cargo', len: 102, x: -245, z: 4990, heading: 0.65,  speed: 5.2 },

    // 6 Illuminated Passenger Ferries
    { type: 'ferry', len: 38, x: -48,  z: 5625, heading: 1.45,  speed: 7.4 },
    { type: 'ferry', len: 34, x: 86,   z: 5545, heading: -1.35, speed: 6.8 },
    { type: 'ferry', len: 42, x: -165, z: 5665, heading: 1.15,  speed: 7.0 },
    { type: 'ferry', len: 36, x: 115,  z: 5690, heading: -2.05, speed: 6.2 },
    { type: 'ferry', len: 32, x: 24,   z: 5340, heading: 0.25,  speed: 7.8 },
    { type: 'ferry', len: 38, x: -335, z: 5645, heading: 0.95,  speed: 6.5 },

    // 12 Sleek Luxury Superyachts
    { type: 'yacht', len: 28, x: 48,   z: 5645, heading: -0.55, speed: 5.2 },
    { type: 'yacht', len: 24, x: -95,  z: 5695, heading: 1.85,  speed: 4.8 },
    { type: 'yacht', len: 32, x: 148,  z: 5575, heading: -0.95, speed: 5.4 },
    { type: 'yacht', len: 22, x: -255, z: 5720, heading: 1.55,  speed: 4.2 },
    { type: 'yacht', len: 26, x: -48,  z: 5495, heading: -0.25, speed: 6.0 },
    { type: 'yacht', len: 30, x: 56,   z: 5265, heading: 0.42,  speed: 5.6 },
    { type: 'yacht', len: 24, x: -115, z: 5190, heading: 1.25,  speed: 5.0 },
    { type: 'yacht', len: 28, x: 285,  z: 5365, heading: -1.65, speed: 4.6 },
    { type: 'yacht', len: 22, x: -425, z: 5480, heading: 0.35,  speed: 4.4 },
    { type: 'yacht', len: 26, x: 395,  z: 5685, heading: -2.45, speed: 4.5 },
    { type: 'yacht', len: 30, x: 18,   z: 5040, heading: -0.32, speed: 6.2 },
    { type: 'yacht', len: 25, x: -185, z: 5085, heading: 0.78,  speed: 5.5 },

    // 5 Sunset-lit Graceful Sailboats
    { type: 'sail', len: 18, x: 74,   z: 5395, heading: -1.15, speed: 3.4 },
    { type: 'sail', len: 16, x: -64,  z: 5310, heading: 0.92,  speed: 3.2 },
    { type: 'sail', len: 20, x: 152,  z: 5235, heading: -0.68, speed: 3.8 },
    { type: 'sail', len: 17, x: -295, z: 5625, heading: 1.32,  speed: 3.0 },
    { type: 'sail', len: 19, x: 295,  z: 5765, heading: -1.92, speed: 3.1 }
  ];

  const tRef = 41.5;
  const vessels = [];

  for (let i = 0; i < vesselSpecs.length; i++) {
    const sp = vesselSpecs[i];
    let built;
    if (sp.type === 'cargo') built = buildContainerShip(sp.len, mats, rng);
    else if (sp.type === 'ferry') built = buildFerry(sp.len, mats);
    else if (sp.type === 'yacht') built = buildYacht(sp.len, mats);
    else built = buildSailboat(sp.len, mats);

    addWake(built.group, built.wakeW, built.wakeL, built.sternZ, wakeMat);
    root.add(built.group);

    vessels.push({
      group: built.group,
      x0: sp.x,
      z0: sp.z,
      vx: Math.sin(sp.heading) * sp.speed,
      vz: Math.cos(sp.heading) * sp.speed,
      heading: sp.heading,
      phase: i * 1.37 + rng() * 2.0,
      bobAmp: sp.type === 'cargo' ? 0.16 : 0.34,
      rollAmp: sp.type === 'cargo' ? 0.012 : (sp.type === 'sail' ? 0.11 : 0.042)
    });
  }

  function update(t) {
    wakeMat.uniforms.uTime.value = t;
    const dt = t - tRef;
    for (let i = 0; i < vessels.length; i++) {
      const v = vessels[i];
      const dtClamped = Math.max(-18, Math.min(8, dt));
      v.group.position.set(
        v.x0 + v.vx * dtClamped,
        Math.sin(t * 1.25 + v.phase) * v.bobAmp,
        v.z0 + v.vz * dtClamped
      );
      v.group.rotation.order = 'YXZ';
      v.group.rotation.y = v.heading;
      v.group.rotation.x = Math.cos(t * 0.92 + v.phase) * (v.rollAmp * 0.55);
      v.group.rotation.z = Math.sin(t * 1.08 + v.phase * 1.3) * v.rollAmp;
    }
  }

  update(tRef);
  return { root, update, vesselCount: vessels.length };
}
