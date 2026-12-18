import * as THREE from 'three';
import { clamp, smoothstep, fbm2, noise2, noise3, GLSL_REEF_COMMON } from './noise.js';
import { CORAL_S_START, CORAL_S_END } from './terrain.js';

// Lightweight deterministic geometry merger (position, normal, uv, color, swayFactor)
function mergeGeos(list) {
  let totalVerts = 0;
  const nonIndexed = list.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (!ni.attributes.normal) ni.computeVertexNormals();
    if (!ni.attributes.uv) {
      ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ni.attributes.position.count * 2), 2));
    }
    if (!ni.attributes.color) {
      const c = new Float32Array(ni.attributes.position.count * 3);
      c.fill(1);
      ni.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    if (!ni.attributes.aSway) {
      ni.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(ni.attributes.position.count), 1));
    }
    totalVerts += ni.attributes.position.count;
    return ni;
  });

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);
  const sway = new Float32Array(totalVerts);

  let off = 0;
  for (const g of nonIndexed) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, off * 3);
    nrm.set(g.attributes.normal.array, off * 3);
    uv.set(g.attributes.uv.array, off * 2);
    col.set(g.attributes.color.array, off * 3);
    sway.set(g.attributes.aSway.array, off);
    off += n;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
  out.computeBoundingSphere();
  return out;
}

// Helper: paint vertex color gradient + sway weight onto a BufferGeometry
function paintGeo(geo, colorFn, swayFn) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const col = new Float32Array(n * 3);
  const sway = new Float32Array(n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    colorFn(x, y, z, c, i);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    sway[i] = swayFn ? swayFn(x, y, z, i) : 0;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
  return geo;
}

// Create a tapered curved branch segment between two 3D points with rounded tip option
function makeBranchSegment(p0, p1, r0, r1, radialSegs = 6, bendVec = null, tipCap = false, baseTipBias = 0, tipEndBias = 1) {
  const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5);
  if (bendVec) mid.add(bendVec);
  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
  const tubularSegs = 4;
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false);
  const pos = geo.attributes.position;
  const ringStride = radialSegs + 1;
  const cPt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const ri = Math.floor(i / ringStride);
    const u = ri / tubularSegs;
    curve.getPointAt(u, cPt);
    v.fromBufferAttribute(pos, i).sub(cPt);
    const rad = r0 + (r1 - r0) * u;
    v.multiplyScalar(rad).add(cPt);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  paintGeo(geo, (x, y, z, c) => {
    const d0 = Math.hypot(x - p0.x, y - p0.y, z - p0.z);
    const len = Math.max(0.05, p0.distanceTo(p1));
    const u = clamp(d0 / len, 0, 1);
    const g = baseTipBias + (tipEndBias - baseTipBias) * u;
    // Darker rich base transitioning to pale sunlit luminous growth tip
    c.setRGB(
      0.56 + 0.62 * g,
      0.46 + 0.60 * g,
      0.48 + 0.64 * g
    );
  });
  const parts = [geo];
  if (tipCap) {
    const cap = new THREE.SphereGeometry(r1 * 1.02, 6, 4);
    cap.translate(p1.x, p1.y, p1.z);
    paintGeo(cap, (x, y, z, c) => {
      c.setRGB(1.18, 1.08, 1.12);
    });
    parts.push(cap);
  }
  return parts;
}

// 1. Branching Staghorn Coral (Acropora) — lush 3D forked antler colony
function buildStaghornGeometry(rng, variant = 0) {
  const parts = [];
  // Holdfast limestone-coral base disk
  const base = new THREE.CylinderGeometry(0.18, 0.34, 0.24, 7);
  base.translate(0, 0.08, 0);
  paintGeo(base, (x, y, z, c) => c.setRGB(0.45, 0.36, 0.38));
  parts.push(base);

  const mainCount = variant === 0 ? 6 : 5;
  const maxDepth = variant === 0 ? 2 : 3;

  function grow(origin, dir, len, rad, depth) {
    const bend = new THREE.Vector3((rng() - 0.5) * 0.22 * len, 0.14 * len, (rng() - 0.5) * 0.22 * len);
    const end = origin.clone().addScaledVector(dir, len).addScaledVector(bend, 0.35);
    const rEnd = depth === maxDepth ? rad * 0.42 : rad * 0.68;
    const baseBias = clamp(1 - depth / (maxDepth + 1) * 0.7 - 0.3, 0, 1);
    const tipBias = clamp((depth + 1) / (maxDepth + 1), 0.3, 1.0);
    parts.push(...makeBranchSegment(origin, end, rad, rEnd, depth === 0 ? 6 : 5, bend.multiplyScalar(0.5), depth === maxDepth, baseBias * 0.7, tipBias));

    if (depth < maxDepth) {
      const forks = depth === 0 ? 3 : 2;
      for (let f = 0; f < forks; f++) {
        const az = (f / forks) * Math.PI * 2 + rng() * 1.1;
        const spread = variant === 0 ? (0.48 + rng() * 0.34) : (0.34 + rng() * 0.28);
        const childDir = dir.clone()
          .add(new THREE.Vector3(Math.cos(az) * spread, 0.36 + rng() * 0.25, Math.sin(az) * spread))
          .normalize();
        const childLen = len * (0.62 + rng() * 0.24);
        grow(end, childDir, childLen, rEnd * 0.94, depth + 1);
      }
    }
  }

  for (let m = 0; m < mainCount; m++) {
    const ang = (m / mainCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const tilt = variant === 0 ? (0.42 + rng() * 0.35) : (0.24 + rng() * 0.24);
    const dir = new THREE.Vector3(Math.cos(ang) * Math.sin(tilt), Math.cos(tilt), Math.sin(ang) * Math.sin(tilt)).normalize();
    grow(new THREE.Vector3(Math.cos(ang) * 0.08, 0.14, Math.sin(ang) * 0.08), dir, 0.78 + rng() * 0.32, 0.115, 0);
  }
  return mergeGeos(parts);
}

// 2. Sculpted Table Coral (Acropora hyacinthus) — scalloped ruffled canopy platters
function buildTableCoralGeometry(rng, dualTier = false) {
  const parts = [];
  const tiers = dualTier
    ? [{ y: 0.72, rx: 1.55, rz: 1.38, ox: 0.0, oz: 0.0, thick: 0.22 }, { y: 1.24, rx: 1.05, rz: 0.96, ox: 0.36, oz: -0.22, thick: 0.18 }]
    : [{ y: 0.85, rx: 1.72, rz: 1.54, ox: 0.0, oz: 0.0, thick: 0.24 }];

  // Flared fluted pedestal stalk
  const stalkH = tiers[0].y;
  const stalk = new THREE.CylinderGeometry(0.32, 0.52, stalkH + 0.2, 10, 4);
  stalk.translate(0, stalkH * 0.42, 0);
  const sp = stalk.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    const ang = Math.atan2(z, x);
    const flute = 1 + Math.sin(ang * 5 + y * 2.5) * 0.14;
    sp.setXYZ(i, x * flute, y, z * flute);
  }
  stalk.computeVertexNormals();
  paintGeo(stalk, (x, y, z, c) => c.setRGB(0.46, 0.40, 0.36));
  parts.push(stalk);

  if (dualTier) {
    const link = new THREE.CylinderGeometry(0.18, 0.26, 0.65, 8);
    link.translate(0.22, 0.95, -0.14);
    link.rotateZ(-0.26);
    paintGeo(link, (x, y, z, c) => c.setRGB(0.55, 0.48, 0.42));
    parts.push(link);
  }

  for (const tier of tiers) {
    // High-res sculpted plate disk using flattened sphere with scalloped wavy rim
    const disk = new THREE.CylinderGeometry(1.0, 0.48, tier.thick, 28, 4);
    const dp = disk.attributes.position;
    const ph = rng() * 10;
    for (let i = 0; i < dp.count; i++) {
      const x = dp.getX(i), y = dp.getY(i), z = dp.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const scallop = 1.0 + Math.sin(ang * 7 + ph) * 0.11 + Math.sin(ang * 13 - ph * 1.4) * 0.055;
      const nx = x * tier.rx * scallop + tier.ox;
      const nz = z * tier.rz * scallop + tier.oz;
      // Upturned cupped reef plate with radial corallite ripples on top surface
      const cup = Math.pow(clamp(r, 0, 1.2), 1.8) * 0.22;
      const wave = Math.sin(ang * 9 + r * 3.5 + ph) * 0.055 * clamp(r, 0, 1);
      const bumps = y > 0 ? Math.abs(Math.sin(r * 16 + ang * 6)) * 0.045 : 0;
      const ny = tier.y + y * (1.0 - r * 0.45) + cup + wave + bumps;
      dp.setXYZ(i, nx, ny, nz);
    }
    disk.computeVertexNormals();
    paintGeo(disk, (x, y, z, c) => {
      const rNorm = clamp(Math.hypot(x - tier.ox, z - tier.oz) / tier.rx, 0, 1.15);
      const isTop = y > tier.y + 0.01 ? 1.0 : 0.42;
      // Dark interior underneath, sunlit bright colorful edge rim!
      c.setRGB(
        (0.58 + 0.60 * rNorm) * isTop,
        (0.54 + 0.64 * rNorm) * isTop,
        (0.50 + 0.56 * rNorm) * isTop
      );
    });
    parts.push(disk);
  }
  return mergeGeos(parts);
}

// 3. Grooved Brain Coral (Diploria / Lobophyllia) — deep meandering labyrinthine ridges
function buildBrainCoralGeometry(seedVal, multiLobe = false) {
  const lobes = multiLobe
    ? [
        { ox: 0.0, oy: 0.05, oz: 0.0, rx: 0.92, ry: 0.85, rz: 0.86 },
        { ox: 0.68, oy: -0.05, oz: 0.25, rx: 0.58, ry: 0.62, rz: 0.58 },
        { ox: -0.58, oy: -0.02, oz: -0.34, rx: 0.64, ry: 0.68, rz: 0.60 }
      ]
    : [{ ox: 0.0, oy: 0.0, oz: 0.0, rx: 1.15, ry: 0.94, rz: 1.08 }];

  const parts = [];
  for (let l = 0; l < lobes.length; l++) {
    const lb = lobes[l];
    const geo = new THREE.SphereGeometry(1.0, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const pos = geo.attributes.position;
    const ridgeVals = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      // Domain-warped labyrinthine maze wave (unmistakable brain coral grooves!)
      const warp = noise3(vx * 2.1 + seedVal + l * 3, vy * 2.1, vz * 2.1 - seedVal) * 2.6;
      const maze = Math.sin((vx * 8.5 + vz * 5.2) + warp * 2.2) * 0.6 + Math.sin((vz * 7.8 - vy * 6.5) - warp * 1.9) * 0.4;
      // Plump rounded ridges and sharp dark narrow grooves
      const groove = Math.pow(0.5 + 0.5 * maze, 0.55);
      ridgeVals[i] = groove;
      const disp = 0.86 + groove * 0.16;
      pos.setXYZ(i, lb.ox + vx * lb.rx * disp, lb.oy + vy * lb.ry * disp - 0.08, lb.oz + vz * lb.rz * disp);
    }
    geo.computeVertexNormals();
    paintGeo(geo, (x, y, z, c, idx) => {
      const g = ridgeVals[idx];
      // Strong valley-to-crest contrast so grooves read vividly even at 40m!
      const shade = 0.24 + 0.94 * Math.pow(g, 1.35);
      c.setRGB(shade, shade * (0.94 + 0.12 * g), shade * (0.86 + 0.22 * g));
    });
    parts.push(geo);
  }
  return mergeGeos(parts);
}

// 4. Swaying Gorgonian Sea Fan (Subergorgia) — sinuous dendritic branching lace plume (zero polygonal straight struts!)
function buildSeaFanGeometry(rng, ribbon = false) {
  const parts = [];
  const hold = new THREE.CylinderGeometry(0.10, 0.24, 0.30, 7);
  hold.translate(0, 0.10, 0);
  paintGeo(hold, (x, y, z, c) => c.setRGB(0.32, 0.18, 0.26), () => 0);
  parts.push(hold);

  // Recursive organic curved branching plume flattened into a swaying coral fan plane
  function growFan(p0, dir, len, rad, depth) {
    const curveBend = new THREE.Vector3(
      (rng() - 0.5) * 0.34 * len,
      0.08 * len,
      (rng() - 0.5) * (ribbon ? 0.42 : 0.18) * len
    );
    const mid = p0.clone().addScaledVector(dir, len * 0.5).add(curveBend);
    const p1 = p0.clone().addScaledVector(dir, len).addScaledVector(curveBend, 0.4);
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const rSegs = depth === 0 ? 5 : 4;
    const tSegs = depth === 0 ? 4 : 3;
    const tube = new THREE.TubeGeometry(curve, tSegs, 1.0, rSegs, false);
    const tp = tube.attributes.position;
    const cPt = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < tp.count; i++) {
      const ri = Math.floor(i / (rSegs + 1));
      const u = ri / tSegs;
      curve.getPointAt(u, cPt);
      v.fromBufferAttribute(tp, i).sub(cPt);
      const rNow = rad * (1.0 - 0.36 * u);
      v.multiplyScalar(rNow).add(cPt);
      tp.setXYZ(i, v.x, v.y, v.z);
    }
    tube.computeVertexNormals();
    paintGeo(tube, (x, y, z, c) => {
      const g = clamp(y / 2.25, 0, 1);
      c.setRGB(0.48 + 0.68 * g, 0.32 + 0.72 * g, 0.44 + 0.68 * g);
    }, (x, y) => Math.pow(clamp(y / 2.25, 0, 1), 1.35));
    parts.push(tube);

    if (depth < 3) {
      const children = depth === 0 ? 2 : (depth === 1 ? 2 : (rng() < 0.72 ? 2 : 1));
      for (let k = 0; k < children; k++) {
        const sideSign = k === 0 ? -1 : 1;
        const spread = (depth === 0 ? 0.56 : 0.42 + rng() * 0.25) * sideSign + (rng() - 0.5) * 0.18;
        const cDir = new THREE.Vector3(
          dir.x + spread * 0.85,
          Math.max(0.28, dir.y * 0.92 + (rng() - 0.3) * 0.2),
          dir.z + (rng() - 0.5) * (ribbon ? 0.32 : 0.12)
        ).normalize();
        const origin = k === 0 ? p1 : curve.getPointAt(0.72 + rng() * 0.24);
        growFan(origin, cDir, len * (0.68 + rng() * 0.16), rad * 0.68, depth + 1);
      }
    }
  }

  // Main sweeping primary stems fanning out from the holdfast
  const stems = ribbon ? 3 : 4;
  for (let s = 0; s < stems; s++) {
    const f = stems === 1 ? 0 : (s / (stems - 1)) * 2 - 1;
    const ang = f * (ribbon ? 0.55 : 0.78);
    const dir = new THREE.Vector3(Math.sin(ang), Math.cos(ang), (rng() - 0.5) * 0.12).normalize();
    growFan(new THREE.Vector3(f * 0.06, 0.16, 0), dir, 0.78 + rng() * 0.18, 0.068, 0);
  }
  return mergeGeos(parts);
}

// 5. Glowing Sea Anemone (Heteractis / Bubble-tip) — fleshy column + 36 undulating tentacles
function buildAnemoneGeometry(rng) {
  const parts = [];
  // Pedal base disc / fluted fleshy bowl
  const cup = new THREE.CylinderGeometry(0.48, 0.40, 0.38, 12, 2);
  cup.translate(0, 0.16, 0);
  paintGeo(cup, (x, y, z, c) => c.setRGB(0.42, 0.26, 0.46), () => 0);
  parts.push(cup);

  const whorls = [
    { count: 16, rBase: 0.40, len: 1.05, spread: 0.92, bulb: 0.082 },
    { count: 12, rBase: 0.26, len: 0.92, spread: 0.56, bulb: 0.075 },
    { count: 8,  rBase: 0.13, len: 0.76, spread: 0.28, bulb: 0.068 }
  ];

  for (let w = 0; w < whorls.length; w++) {
    const wh = whorls[w];
    for (let k = 0; k < wh.count; k++) {
      const ang = (k / wh.count) * Math.PI * 2 + w * 0.42 + (rng() - 0.5) * 0.22;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      const p0 = new THREE.Vector3(dx * wh.rBase, 0.28, dz * wh.rBase);
      const p1 = new THREE.Vector3(
        dx * (wh.rBase + wh.spread * 0.46),
        0.28 + wh.len * 0.58,
        dz * (wh.rBase + wh.spread * 0.46)
      );
      const p2 = new THREE.Vector3(
        dx * (wh.rBase + wh.spread * 0.90),
        0.28 + wh.len * (0.88 + rng() * 0.20),
        dz * (wh.rBase + wh.spread * 0.90)
      );
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      const seg = new THREE.TubeGeometry(curve, 5, 0.052, 5, false);
      const sp = seg.attributes.position;
      const cPt = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i < sp.count; i++) {
        const ri = Math.floor(i / 6);
        const u = ri / 5;
        curve.getPointAt(u, cPt);
        v.fromBufferAttribute(sp, i).sub(cPt);
        // Taper with slight bubble-tip flare near u = 0.85
        const bulge = u > 0.72 ? 1.0 + Math.sin((u - 0.72) / 0.28 * Math.PI) * 0.72 : 1.0;
        const rad = (0.068 * (1 - u * 0.48)) * bulge;
        v.multiplyScalar(rad / 0.052).add(cPt);
        sp.setXYZ(i, v.x, v.y, v.z);
      }
      seg.computeVertexNormals();
      paintGeo(seg, (x, y, z, c) => {
        const hNorm = clamp((y - 0.26) / wh.len, 0, 1);
        // Luminous glowing tip encoded (> 1.0 brightness kicks subtle emissive pop in shader!)
        c.setRGB(
          0.52 + 0.85 * Math.pow(hNorm, 1.3),
          0.42 + 0.92 * Math.pow(hNorm, 1.2),
          0.62 + 0.90 * Math.pow(hNorm, 1.1)
        );
      }, (x, y) => Math.pow(clamp((y - 0.22) / wh.len, 0, 1), 1.35));
      parts.push(seg);

      const tip = new THREE.SphereGeometry(wh.bulb, 6, 5);
      tip.translate(p2.x, p2.y, p2.z);
      paintGeo(tip, (x, y, z, c) => c.setRGB(1.45, 1.48, 1.52), () => 1.0);
      parts.push(tip);
    }
  }
  return mergeGeos(parts);
}

// 6. Clustered Organ-Pipe Tube Sponges & Fluted Barrel Sponges
function buildTubeSpongeGeometry(rng, barrel = false) {
  const parts = [];
  if (barrel) {
    // Big ribbed hollow volcanic barrel sponge
    const outer = new THREE.CylinderGeometry(0.68, 0.56, 1.35, 16, 6, false);
    outer.translate(0, 0.62, 0);
    const op = outer.attributes.position;
    for (let i = 0; i < op.count; i++) {
      const x = op.getX(i), y = op.getY(i), z = op.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const ny = clamp(y / 1.35, 0, 1);
      // Hollow crater top
      if (y > 1.25 && r < 0.56) {
        op.setXYZ(i, x * 0.72, y - 0.42, z * 0.72);
        continue;
      }
      const belly = 1.0 + Math.sin(ny * Math.PI) * 0.22;
      const rib = 1.0 + Math.sin(ang * 9 + ny * 2.5) * 0.14 + noise2(ang * 2.2, ny * 6.0) * 0.08;
      op.setXYZ(i, x * belly * rib, y, z * belly * rib);
    }
    outer.computeVertexNormals();
    paintGeo(outer, (x, y, z, c) => {
      const r = Math.hypot(x, z);
      const darkHole = y > 0.75 && r < 0.48 ? 0.22 : 1.0;
      const h = clamp(y / 1.35, 0, 1);
      c.setRGB((0.56 + 0.55 * h) * darkHole, (0.50 + 0.55 * h) * darkHole, (0.48 + 0.45 * h) * darkHole);
    });
    parts.push(outer);
    return mergeGeos(parts);
  }

  // Cluster of 6 hollow curved organ-pipe tube sponges
  const tubeCount = 6;
  for (let t = 0; t < tubeCount; t++) {
    const ang = (t / tubeCount) * Math.PI * 2 + rng() * 0.5;
    const dist = t === 0 ? 0.0 : 0.22 + rng() * 0.24;
    const h = t === 0 ? 1.85 : 0.85 + rng() * 0.95;
    const rTop = 0.15 + rng() * 0.09;
    const lean = t === 0 ? 0.06 : 0.18 + rng() * 0.22;
    const tube = new THREE.CylinderGeometry(rTop, rTop * 0.72, h, 10, 5, false);
    const tp = tube.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
      const ny = clamp((y + h * 0.5) / h, 0, 1);
      const r = Math.hypot(x, z);
      if (ny > 0.96 && r < rTop * 0.82) {
        tp.setXYZ(i, x * 0.65, y - 0.18, z * 0.65);
        continue;
      }
      const ring = 1.0 + Math.sin(ny * 16 + t * 2) * 0.08;
      const bendX = Math.cos(ang) * Math.pow(ny, 1.4) * lean;
      const bendZ = Math.sin(ang) * Math.pow(ny, 1.4) * lean;
      tp.setXYZ(i, x * ring + bendX + Math.cos(ang) * dist, y + h * 0.45, z * ring + bendZ + Math.sin(ang) * dist);
    }
    tube.computeVertexNormals();
    paintGeo(tube, (x, y, z, c) => {
      const ny = clamp(y / h, 0, 1);
      const rimGlow = ny > 0.82 ? 1.15 : 0.55 + 0.55 * ny;
      c.setRGB(rimGlow, rimGlow * 0.98, rimGlow * 0.92);
    });
    parts.push(tube);
  }
  return mergeGeos(parts);
}

// 7. Giant Tridacna Clam — fluted scalloped shell valves + electric iridescent wavy mantle!
function buildGiantClamGeometry() {
  const parts = [];
  for (let side = -1; side <= 1; side += 2) {
    const valve = new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI, 0, Math.PI * 0.55);
    const vp = valve.attributes.position;
    for (let i = 0; i < vp.count; i++) {
      let x = vp.getX(i), y = vp.getY(i), z = vp.getZ(i);
      const ang = Math.atan2(y, x);
      const flute = Math.sin(ang * 9) * 0.13;
      const sc = 1.0 + flute * 0.65;
      x *= 1.35 * sc;
      y = y * 0.85 + 0.08;
      z = side * (z * 0.52 + 0.12 + flute * 0.25);
      vp.setXYZ(i, x, y, z);
    }
    valve.computeVertexNormals();
    paintGeo(valve, (x, y, z, c) => {
      const edge = clamp(y / 0.85, 0, 1);
      // Warm ivory-cream scalloped calcareous shell
      c.setRGB(0.86 + 0.16 * edge, 0.82 + 0.14 * edge, 0.72 + 0.14 * edge);
    });
    parts.push(valve);
  }
  // Undulating electric turquoise-cobalt fleshy mantle peeking boldly between shells
  const mantle = new THREE.BoxGeometry(1.9, 0.26, 0.42, 16, 2, 4);
  const mp = mantle.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i);
    const ripple = Math.sin(x * 7.5) * 0.09;
    mp.setXYZ(i, x, y + 0.66 + Math.abs(ripple) * 0.5, z + ripple * (z >= 0 ? 1.1 : -1.1));
  }
  mantle.computeVertexNormals();
  paintGeo(mantle, (x, y, z, c) => {
    // High luminance cyan/electric blue mantle encoded directly into vertex colors (instance tinted white!)
    c.setRGB(0.18, 1.38, 1.55);
  });
  parts.push(mantle);
  return mergeGeos(parts);
}

// Create shared custom coral shader material with caustic dapple, subsurface backlight & optional sway!
function createCoralMaterial(uniforms, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.04,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: 0.75
  });
  const swayAmp = opts.swayAmp ?? 0.0;
  const swaySpeed = opts.swaySpeed ?? 1.4;
  const sssStrength = opts.sss ?? 0.42;
  const emissiveBoost = opts.emissiveBoost ?? 0.0;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uSwaySpeed = { value: swaySpeed };
    shader.uniforms.uSSS = { value: sssStrength };
    shader.uniforms.uEmissiveBoost = { value: emissiveBoost };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute float aSway;
        uniform float uTime;
        uniform float uSwayAmp;
        uniform float uSwaySpeed;
        varying vec3 vCoralWp;
        varying vec3 vCoralWn;
        varying float vCoralSway;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vCoralSway = aSway;
        if (uSwayAmp > 0.001 && aSway > 0.001) {
          float instPhase = 0.0;
          #ifdef USE_INSTANCING
            instPhase = instanceMatrix[3][0] * 0.11 + instanceMatrix[3][2] * 0.07 + instanceMatrix[3][1] * 0.09;
          #endif
          float ph = uTime * uSwaySpeed + instPhase;
          float wave1 = sin(ph + position.x * 1.9 + position.z * 1.4);
          float wave2 = cos(ph * 0.73 + position.y * 2.1 + position.x * 1.1);
          transformed.x += (wave1 * 0.75 + wave2 * 0.25) * uSwayAmp * aSway;
          transformed.z += (wave2 * 0.75 - wave1 * 0.20) * uSwayAmp * aSway * 0.85;
        }
        vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        cw = modelMatrix * cw;
        vCoralWp = cw.xyz;
        vec3 cn = objectNormal;
        #ifdef USE_INSTANCING
          cn = mat3(instanceMatrix) * cn;
        #endif
        vCoralWn = normalize(mat3(modelMatrix) * cn);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uSSS;
        uniform float uEmissiveBoost;
        varying vec3 vCoralWp;
        varying vec3 vCoralWn;
        varying float vCoralSway;
        ${GLSL_REEF_COMMON}
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        vec3 cN = normalize(vCoralWn);
        vec3 cV = normalize(cameraPosition - vCoralWp);
        float depth = max(0.0, -vCoralWp.y);
        float sunDepth = exp(-depth * 0.0115);

        // Caustic dapple sparkling across coral canopies
        vec3 cCaust = crCaustics(vCoralWp, cN, uTime);
        float distFade = smoothstep(460.0, 65.0, length(cameraPosition - vCoralWp));
        vec3 litCaust = cCaust * vec3(0.55, 1.08, 1.15) * (0.45 + 0.55 * distFade);
        totalEmissiveRadiance += diffuseColor.rgb * litCaust * 0.34;

        // Subsurface backlit translucency rim so corals glow vividly in tropical turquoise water
        float rim = pow(clamp(1.0 - abs(dot(cN, cV)), 0.0, 1.0), 2.3);
        float sssLight = (0.35 + 0.65 * clamp(cN.y * 0.5 + 0.5, 0.0, 1.0)) * sunDepth;
        totalEmissiveRadiance += diffuseColor.rgb * rim * uSSS * (0.45 + 0.85 * sssLight);

        // Extra tip/mantle glow for anemones & giant clams
        if (uEmissiveBoost > 0.001) {
          float tipMask = smoothstep(0.55, 1.0, max(vCoralSway, max(vColor.g, vColor.b) * 0.7));
          totalEmissiveRadiance += diffuseColor.rgb * tipMask * uEmissiveBoost * (0.62 + 0.38 * sin(uTime * 1.8 + vCoralWp.z * 0.08));
        }

        // Gentle warm-lift bounce so saturated coral colors never die murky under deep blue fog
        totalEmissiveRadiance += diffuseColor.rgb * (0.11 * (0.4 + 0.6 * sunDepth));
        `
      );
  };
  mat.customProgramCacheKey = () =>
    `coral-mat-sway${swayAmp.toFixed(2)}-sss${sssStrength.toFixed(2)}-em${emissiveBoost.toFixed(2)}-${opts.doubleSide ? 'd' : 's'}`;
  return mat;
}

// Curated saturated tropical reef color palettes
const PALETTES = {
  staghorn: [0xff6b7a, 0xff8b42, 0xe84a8d, 0xf7a26c, 0xd85ee0, 0xff546c, 0xf2b552],
  table:    [0xe8a73e, 0x22c7b5, 0xf77e56, 0x8cd147, 0xd9624c, 0xf092b0, 0x25b0d6],
  brain:    [0xe8b238, 0x20bfaa, 0xd94e8f, 0xf07f3c, 0x52c778, 0xa855d4, 0xf59d56],
  fan:      [0x9e3ce6, 0xe03a9b, 0xff9229, 0xeb3c56, 0xc74ef0, 0xff6b3d],
  anemone:  [0xb44fff, 0xff5ca8, 0x2fe3d8, 0xff8838, 0x62f57c, 0xe052e0],
  sponge:   [0xf2cc2e, 0x7c46d4, 0xe0642b, 0x24a6c2, 0xd94e88, 0xfa9634],
  clam:     [0xffffff] // shell + electric mantle encoded in vertex colors
};

export function buildCorals({ terrain, rng }) {
  const group = new THREE.Group();
  group.name = 'coral_flora';

  const { cache, sampleTerrain, coralHosts } = terrain;
  const uniforms = { uTime: { value: 0 } };

  // Build archetypes
  const specs = [
    {
      id: 'staghorn_a',
      geo: buildStaghornGeometry(rng, 0),
      mat: createCoralMaterial(uniforms, { roughness: 0.72, sss: 0.44 }),
      palette: PALETTES.staghorn,
      max: 1100,
      scale: [0.95, 2.55],
      upBlend: 0.62,
      embed: 0.24
    },
    {
      id: 'staghorn_b',
      geo: buildStaghornGeometry(rng, 1),
      mat: createCoralMaterial(uniforms, { roughness: 0.70, sss: 0.46 }),
      palette: PALETTES.staghorn,
      max: 860,
      scale: [1.05, 2.65],
      upBlend: 0.72,
      embed: 0.24
    },
    {
      id: 'table_a',
      geo: buildTableCoralGeometry(rng, false),
      mat: createCoralMaterial(uniforms, { roughness: 0.74, sss: 0.36, doubleSide: true }),
      palette: PALETTES.table,
      max: 720,
      scale: [1.10, 2.85],
      upBlend: 0.88,
      embed: 0.30
    },
    {
      id: 'table_b',
      geo: buildTableCoralGeometry(rng, true),
      mat: createCoralMaterial(uniforms, { roughness: 0.74, sss: 0.38, doubleSide: true }),
      palette: PALETTES.table,
      max: 520,
      scale: [1.10, 2.55],
      upBlend: 0.90,
      embed: 0.30
    },
    {
      id: 'brain_a',
      geo: buildBrainCoralGeometry(1.7, false),
      mat: createCoralMaterial(uniforms, { roughness: 0.66, sss: 0.30 }),
      palette: PALETTES.brain,
      max: 680,
      scale: [0.90, 2.40],
      upBlend: 0.35,
      embed: 0.26
    },
    {
      id: 'brain_b',
      geo: buildBrainCoralGeometry(7.3, true),
      mat: createCoralMaterial(uniforms, { roughness: 0.66, sss: 0.32 }),
      palette: PALETTES.brain,
      max: 520,
      scale: [0.95, 2.25],
      upBlend: 0.45,
      embed: 0.26
    },
    {
      id: 'fan_a',
      geo: buildSeaFanGeometry(rng, false),
      mat: createCoralMaterial(uniforms, { roughness: 0.60, sss: 0.82, swayAmp: 0.24, swaySpeed: 1.55, doubleSide: true }),
      palette: PALETTES.fan,
      max: 680,
      scale: [1.10, 2.75],
      upBlend: 0.30,
      faceCurrent: true,
      embed: 0.22
    },
    {
      id: 'fan_b',
      geo: buildSeaFanGeometry(rng, true),
      mat: createCoralMaterial(uniforms, { roughness: 0.60, sss: 0.85, swayAmp: 0.30, swaySpeed: 1.35, doubleSide: true }),
      palette: PALETTES.fan,
      max: 480,
      scale: [1.05, 2.55],
      upBlend: 0.28,
      faceCurrent: true,
      embed: 0.22
    },
    {
      id: 'anemone',
      geo: buildAnemoneGeometry(rng),
      mat: createCoralMaterial(uniforms, { roughness: 0.48, sss: 0.72, swayAmp: 0.22, swaySpeed: 1.95, emissiveBoost: 0.74 }),
      palette: PALETTES.anemone,
      max: 860,
      scale: [0.90, 2.05],
      upBlend: 0.50,
      embed: 0.24
    },
    {
      id: 'sponge_tube',
      geo: buildTubeSpongeGeometry(rng, false),
      mat: createCoralMaterial(uniforms, { roughness: 0.78, sss: 0.42, doubleSide: true }),
      palette: PALETTES.sponge,
      max: 520,
      scale: [0.95, 2.30],
      upBlend: 0.74,
      embed: 0.24
    },
    {
      id: 'sponge_barrel',
      geo: buildTubeSpongeGeometry(rng, true),
      mat: createCoralMaterial(uniforms, { roughness: 0.80, sss: 0.34, doubleSide: true }),
      palette: PALETTES.sponge,
      max: 360,
      scale: [1.00, 2.35],
      upBlend: 0.82,
      embed: 0.28
    },
    {
      id: 'clam',
      geo: buildGiantClamGeometry(),
      mat: createCoralMaterial(uniforms, { roughness: 0.60, sss: 0.38, emissiveBoost: 0.62 }),
      palette: PALETTES.clam,
      max: 140,
      scale: [1.00, 1.85],
      upBlend: 0.90,
      embed: 0.28
    }
  ];

  // Collect matrices and colors per species
  const buckets = specs.map((sp) => ({ spec: sp, mats: [], cols: [] }));
  const bucketById = Object.fromEntries(buckets.map((b) => [b.spec.id, b]));

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const yUp = new THREE.Vector3(0, 1, 0);
  const fCenter = new THREE.Vector3();
  const fRight = new THREE.Vector3();
  const fUp = new THREE.Vector3();
  const fTan = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const orientN = new THREE.Vector3();

  let minClearance = Infinity;

  function tryPush(bucket, pos, normal, s, sc, extraTan = null, force = false) {
    const sp = bucket.spec;
    if (bucket.mats.length >= sp.max) return false;
    if (pos.y > -7.2) return false; // stay strictly underwater

    cache.interp(s, fCenter, fRight, fUp, fTan);
    rel.copy(pos).sub(fCenter);
    const radialDist = Math.hypot(rel.dot(fRight), rel.dot(fUp));
    // Strict clearance check: keep coral + canopy tips strictly >= 16.2 m from track centerline!
    const clearanceNeed = 16.3 + sc * (sp.id.startsWith('table') ? 1.25 : 0.65);
    if (!force && radialDist < clearanceNeed) return false;
    if (radialDist < 16.2) return false;
    if (radialDist < minClearance) minClearance = radialDist;

    orientN.copy(normal).lerp(yUp, sp.upBlend).normalize();
    dummy.position.copy(pos).addScaledVector(normal, -sp.embed * sc);
    dummy.quaternion.setFromUnitVectors(yUp, orientN);

    if (sp.faceCurrent) {
      // Turn lacy sea fan perpendicular to track tangent so broad face silhouettes cleanly!
      const localZ = new THREE.Vector3(0, 0, 1).applyQuaternion(dummy.quaternion);
      const tProj = (extraTan || fTan).clone();
      tProj.addScaledVector(orientN, -tProj.dot(orientN));
      if (tProj.lengthSq() > 1e-4) {
        tProj.normalize();
        const dot = clamp(localZ.dot(tProj), -1, 1);
        const crossY = new THREE.Vector3().crossVectors(localZ, tProj).dot(orientN);
        dummy.rotateY(Math.atan2(crossY, dot) + (rng() - 0.5) * 0.55);
      }
    } else {
      dummy.rotateY(rng() * Math.PI * 2);
    }

    const sx = sc * (0.86 + rng() * 0.30);
    const sy = sc * (0.84 + rng() * 0.34);
    const sz = sc * (0.86 + rng() * 0.30);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    bucket.mats.push(dummy.matrix.clone());

    const hex = sp.palette[Math.floor(rng() * sp.palette.length)];
    cTmp.setHex(hex);
    if (sp.id !== 'clam') {
      // Subtle tropical color richness variation + cool shift near Zone 2 Kelp transition
      const coolShift = smoothstep(0.165, 0.215, s);
      const hsl = { h: 0, s: 0, l: 0 };
      cTmp.getHSL(hsl);
      cTmp.setHSL(
        (hsl.h + (rng() - 0.5) * 0.045 + 1) % 1,
        clamp(hsl.s * (0.94 + rng() * 0.14), 0, 1),
        clamp(hsl.l * (0.92 + rng() * 0.18 - coolShift * 0.14), 0.15, 0.85)
      );
    }
    bucket.cols.push(cTmp.clone());
    return true;
  }

  // Pass A: Decorate sculpted reef arches & coral bommies with cascading bouquets seated directly on vertices (ZERO floating!)
  const heroChoices = ['staghorn_a', 'staghorn_b', 'table_a', 'table_b', 'fan_a', 'fan_b', 'anemone', 'brain_a', 'sponge_tube', 'sponge_barrel'];
  for (const host of coralHosts) {
    const clusterN = host.kind === 'arch' ? 2 : 2;
    for (let k = 0; k < clusterN; k++) {
      const id = host.kind === 'bommie_side'
        ? (rng() < 0.45 ? (rng() < 0.5 ? 'fan_a' : 'fan_b') : (rng() < 0.5 ? 'anemone' : 'sponge_tube'))
        : heroChoices[Math.floor(rng() * heroChoices.length)];
      const bucket = bucketById[id];
      const sp = bucket.spec;
      const sc = (sp.scale[0] + rng() * (sp.scale[1] - sp.scale[0])) * (host.kind === 'arch' ? 1.15 : 1.05);
      // Tangential-only tiny offset (never push outward off rock!)
      const p = host.pos.clone().addScaledVector(host.normal, -0.32 * sc);
      tryPush(bucket, p, host.normal, host.s, sc);
    }
  }

  // Pass B: Dense lush coral gardens across benches, canyon walls, slopes, and rubble edges
  const gardenAttempts = 19000;
  const sSpan = CORAL_S_END - CORAL_S_START - 0.014;
  for (let a = 0; a < gardenAttempts; a++) {
    const s = CORAL_S_START + 0.008 + rng() * sSpan;
    // Slight fade past s = 0.195 into Zone 2 Kelp
    if (s > 0.195 && rng() < smoothstep(0.195, 0.228, s)) continue;

    // Bias placement toward terraced benches & flanking canyon walls (17 .. 66 m), leaving rippled central sand lane gleaming!
    const side = rng() < 0.5 ? -1 : 1;
    const band = rng();
    let absR;
    if (band < 0.16) absR = 16.8 + rng() * 6.5;       // inner sandy margin clusters & clams
    else if (band < 0.68) absR = 21.0 + rng() * 24.0; // dense main reef ledges & lower walls!
    else absR = 42.0 + rng() * 34.0;                  // lush upper canyon crest gardens

    const r = side * absR;

    // Organic coral-garden clustering via fBM so reefs form lush bouquets + sand clearings
    const cluster = fbm2(s * 95.0, r * 0.11, 3);
    if (cluster < -0.22 && band < 0.16) continue;
    if (cluster < -0.38) continue;

    const sample = sampleTerrain(s, r);
    if (sample.pos.y > -7.6) continue;

    // Keep central pure sand sparser so animated caustics shine dramatically across the floor!
    if (sample.sandWeight > 0.72 && rng() < 0.62) continue;

    // Pick species according to micro-habitat (slope, sand margin, terrace top)
    let id;
    const pick = rng();
    if (sample.sandWeight > 0.55) {
      if (pick < 0.24) id = 'clam';
      else if (pick < 0.52) id = 'anemone';
      else if (pick < 0.74) id = 'brain_a';
      else id = 'staghorn_a';
    } else if (sample.slope > 0.45) {
      // Steep canyon wall: dramatic protruding sea fans, sponges, table shelves, anemones!
      if (pick < 0.28) id = rng() < 0.58 ? 'fan_a' : 'fan_b';
      else if (pick < 0.50) id = rng() < 0.58 ? 'table_a' : 'table_b';
      else if (pick < 0.70) id = rng() < 0.58 ? 'sponge_tube' : 'sponge_barrel';
      else if (pick < 0.85) id = 'anemone';
      else id = 'brain_b';
    } else {
      // Sunlit horizontal shelves & terraces: lush mixed reef gardens!
      if (pick < 0.28) id = rng() < 0.55 ? 'staghorn_a' : 'staghorn_b';
      else if (pick < 0.45) id = rng() < 0.58 ? 'table_a' : 'table_b';
      else if (pick < 0.62) id = rng() < 0.56 ? 'brain_a' : 'brain_b';
      else if (pick < 0.74) id = 'anemone';
      else if (pick < 0.87) id = rng() < 0.58 ? 'fan_a' : 'fan_b';
      else id = rng() < 0.58 ? 'sponge_tube' : 'sponge_barrel';
    }

    const bucket = bucketById[id];
    const sp = bucket.spec;
    const sc = sp.scale[0] + Math.pow(rng(), 1.15) * (sp.scale[1] - sp.scale[0]);
    tryPush(bucket, sample.pos, sample.normal, s, sc);
  }

  // Finalize InstancedMeshes
  let totalCorals = 0;
  const speciesCounts = {};
  for (const b of buckets) {
    const cnt = b.mats.length;
    if (cnt === 0) continue;
    const mesh = new THREE.InstancedMesh(b.spec.geo, b.spec.mat, cnt);
    mesh.name = `coral_${b.spec.id}`;
    mesh.castShadow = false; // huge 60fps boost while arches/bommies still cast crisp shadows!
    mesh.receiveShadow = true;
    for (let i = 0; i < cnt; i++) {
      mesh.setMatrixAt(i, b.mats[i]);
      mesh.setColorAt(i, b.cols[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    totalCorals += cnt;
    speciesCounts[b.spec.id] = cnt;
  }

  return {
    group,
    update(t) {
      uniforms.uTime.value = t;
    },
    stats: {
      totalCorals,
      speciesCounts,
      minClearance: Number.isFinite(minClearance) ? Number(minClearance.toFixed(2)) : null
    }
  };
}
