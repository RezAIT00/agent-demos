// ───────────────────────────── waterfalls ─────────────────────────────
function fallMaterial(layer) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uLayer: { value: layer } },
    vertexShader: `
      attribute vec2 aFlow; attribute float aWidth;
      varying vec2 vUv; varying vec2 vFlow; varying float vWidth;
      void main() { vUv = uv; vFlow = aFlow; vWidth = aWidth; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uLayer;
      varying vec2 vUv; varying vec2 vFlow; varying float vWidth;
      float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      void main() {
        float u = vUv.x, v = vUv.y;
        float col = floor(vFlow.x / 0.85);
        // time-of-fall coordinate: streaks stretch as the water accelerates
        float s = pow(v, 0.58) * vFlow.y;
        const float P = 48.0;
        float k1 = 3.0 + uLayer + floor(h(vec2(col, 7.0)) * 2.0);
        float c1 = floor(s * 0.55 + h(vec2(col, 1.0)) * 17.0 - uTime / 12.0 * P * k1);
        float c2 = floor(s * 1.35 + h(vec2(col, 2.0)) * 31.0 - uTime / 12.0 * P * (k1 + 4.0));
        float n1 = h(vec2(col, mod(c1, P))), n2 = h(vec2(col + 61.0, mod(c2, P)));
        float streak = smoothstep(0.52, 0.9, n1 * 0.68 + n2 * 0.46);
        vec3 deep = vec3(0.10, 0.52, 0.62), light = vec3(0.50, 0.88, 0.92), white = vec3(1.22, 1.16, 1.14);
        vec3 c = mix(deep, light, smoothstep(0.0, 0.55, v) * 0.7 + n2 * 0.3);
        c = mix(c, white, clamp(streak + smoothstep(0.35, 0.95, v) * 0.55, 0.0, 1.0));
        float lip = 1.0 - smoothstep(0.0, 0.045, v);
        c = mix(c, white * 1.05, lip * (0.55 + 0.45 * n2));
        float edge = min(u, 1.0 - u) * vWidth;
        float ragged = smoothstep(0.0, 1.6, edge + (n1 - 0.55) * 1.9);
        float a = (uLayer < 0.5 ? 0.9 : 0.55 * smoothstep(0.35, 0.7, n1)) * ragged;
        a *= 1.0 - smoothstep(0.56, 0.99, v + (n2 - 0.5) * 0.22);
        a *= mix(1.0, 0.62 + 0.38 * step(0.34, n1), smoothstep(0.25, 0.8, v));
        if (a < 0.01) discard;
        // warm sunlight raking in from the left
        c *= mix(vec3(0.86, 0.88, 1.04), vec3(1.10, 0.99, 0.9), 1.0 - u * 0.7);
        gl_FragColor = vec4(c, a);
      }`,
  });
}

/** lip(u) -> {p: Vector3, n: Vector3 outward}  ->  ribbon mesh + sampler for spray */
function makeFall({ lip, width, drop, throwOut, spread = 0.3, seed = 1 }) {
  const NU = 26, NV = 56;
  const point = (u, v, layer = 0, out = new THREE.Vector3()) => {
    const L = lip(u);
    const reach = throwOut * ((1 - Math.exp(-3.4 * v)) / (1 - Math.exp(-3.4))) + layer * (0.35 + v * 1.6) + Math.sin(u * 19 + seed + v * 7) * 0.55 * v;
    const tx = -L.n.z, tz = L.n.x;
    const side = (u - 0.5) * width * spread * v;
    return out.set(L.p.x + L.n.x * reach + tx * side, L.p.y - drop * Math.pow(v, 1.75) + (v < 0.001 ? 0.04 : 0), L.p.z + L.n.z * reach + tz * side);
  };
  const group = new THREE.Group();
  for (const layer of [0, 1]) {
    const pos = [], uv = [], flow = [], wd = [], idx = [];
    const p = new THREE.Vector3();
    for (let j = 0; j <= NV; j++) {
      const v = Math.pow(j / NV, 1.25);
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        point(layer ? 0.08 + u * 0.84 : u, v, layer, p);
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
        flow.push(u * width + layer * 3.3, drop * 0.62);
        wd.push(width * (1 + spread * v));
      }
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i; idx.push(a, a + NU + 1, a + 1, a + 1, a + NU + 1, a + NU + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
    g.setAttribute('aWidth', new THREE.Float32BufferAttribute(wd, 1));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, fallMaterial(layer));
    m.frustumCulled = false;
    m.renderOrder = 1 + layer;
    group.add(m);
  }
  return { group, point };
}

function buildWaterfalls() {
  const falls = [];
  FALLS.forEach((f, i) => {
    const wide = !!f.wide;
    const hw = f.hw * (wide ? 0.93 : 0.86);
    const lip = (u) => {
      const th = f.th + (u - 0.5) * 2 * hw;
      const [x, z] = rimPoint(th, 1.15);
      const nx = Math.cos(th) / ISL.A, nz = Math.sin(th) / ISL.B, l = Math.hypot(nx, nz);
      return { p: V3(x, WATER_Y + 0.05, z), n: V3(nx / l, 0, nz / l) };
    };
    const width = lip(0).p.distanceTo(lip(1).p);
    const drop = wide ? (i === 0 ? 118 : 112) : [0, 0, 74, 84, 78, 90][i];
    const fall = makeFall({ lip, width, drop, throwOut: wide ? 11 : 7.5, spread: wide ? 0.34 : 0.7, seed: i * 3 + 1 });
    fxScene.add(fall.group);
    falls.push({ ...fall, wide, width, seed: i, host: null, mist: wide ? 46 : 16, spray: wide ? 150 : 36, size: wide ? 1 : 0.55 });
  });
  // the flamingo pond spills off its own islet
  const pond = ISLETS.find((I) => I.spill);
  if (pond) {
    const lip = (u) => {
      const x = 4.2 + (u - 0.5) * 3.5;
      return { p: V3(x, -0.62, 13.4 - Math.abs(u - 0.5) * 0.9), n: V3(0.16, 0, 0.987) };
    };
    const fall = makeFall({ lip, width: 3.5, drop: 33, throwOut: 3.4, spread: 0.75, seed: 17 });
    const host = new THREE.Group();
    host.add(fall.group);
    fxScene.add(host);
    const channel = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 6.6), new THREE.MeshStandardMaterial({ color: 0x35cfc4, roughness: 0.12, metalness: 0.2, envMap: scene.environment, envMapIntensity: 0.9 }));
    channel.rotation.x = -Math.PI / 2;
    channel.position.set(3.6, -0.6, 10.3);
    pond.group.add(channel);
    falls.push({ ...fall, wide: false, width: 3.5, seed: 9, host, follow: pond.group, mist: 9, spray: 18, size: 0.34 });
  }

  const spray = new Billboards(900, 'puff');
  const mist = new Billboards(420, 'puff');
  spray.mesh.renderOrder = 3; mist.mesh.renderOrder = 4;
  fxScene.add(spray.mesh, mist.mesh);
  const p = new THREE.Vector3();
  onFrame((t) => {
    spray.begin(); mist.begin();
    for (const f of falls) {
      if (f.host) { f.host.position.copy(f.follow.position); f.host.rotation.copy(f.follow.rotation); f.host.scale.copy(f.follow.scale); f.host.updateMatrixWorld(true); }
      const world = () => { if (f.host) p.applyMatrix4(f.host.matrixWorld); };
      // falling clots of water
      for (let k = 0; k < f.spray; k++) {
        const a = hash2(k, f.seed + 11), b = hash2(k, f.seed + 23), c = hash2(k, f.seed + 37);
        const cycles = 5 + Math.floor(c * 3);
        const v = fract(a + (t / T_LOOP) * cycles);
        f.point(clamp(b * 1.16 - 0.08, 0, 1), Math.pow(v, 0.72), 0.6 + c * 1.6, p); world();
        spray.add(p.x + (c - 0.5) * 1.6, p.y, p.z + (a - 0.5) * 1.6, (0.28 + c * 0.5) * (0.6 + v) * (f.wide ? 1 : 0.75), 1.0, 1.04, 1.07, 0.85 * smooth(0, 0.08, v) * (1 - smooth(0.66, 1, v)), a);
      }
      // churn along the lip
      for (let k = 0; k < (f.wide ? 16 : 4); k++) {
        const a = hash2(k, f.seed + 91);
        f.point((k + 0.5) / (f.wide ? 16 : 4), 0.012 + 0.02 * a, 0.3, p); world();
        const pul = 0.5 + 0.5 * Math.sin(TAU * ((t / T_LOOP) * 11 + a));
        spray.add(p.x, p.y + 0.2 + pul * 0.5, p.z, (0.7 + pul * 0.5) * (f.host ? 0.4 : 1), 1.05, 1.06, 1.08, 0.5 + 0.3 * pul, a);
      }
      // billowing mist where the water dissolves into the sky
      for (let k = 0; k < f.mist; k++) {
        const a = hash2(k, f.seed + 41), b = hash2(k, f.seed + 53), c = hash2(k, f.seed + 67);
        const age = fract(c + (t / T_LOOP) * 3);
        f.point(a, 0.78 + b * 0.2, 0.5 + c, p); world();
        const s = f.size;
        const grow = 0.55 + age * 1.0;
        const warm = mix(0xfff0ee, 0xffd2d8, b);
        mist.add(
          p.x + (b - 0.5) * 14 * s * grow, p.y + (age * 9 - 4) * s + (c - 0.5) * 6 * s, p.z + (c - 0.5) * 12 * s * grow,
          (4.2 + b * 4.6) * s * grow, (warm >> 16) / 255, ((warm >> 8) & 255) / 255 * 0.97, (warm & 255) / 255,
          0.46 * Math.sin(Math.PI * age) * (f.wide ? 1 : 0.85), a);
      }
    }
    spray.end(); mist.end();
  });
}
BUILDERS.push(['waterfalls', buildWaterfalls]);
