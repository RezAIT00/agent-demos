// ═══════════════════════════════════════════════════════════════════════════
//  The room around the globe (world coordinates; globe rests at the origin)
// ═══════════════════════════════════════════════════════════════════════════
const SILL = -1.298;
const WIN_Z = -2.75;
const REF = { target: V3(0, 0.12, 0), dist: 12.5, el: 19.0 * PI / 180, fov: 26 };
const REF_CAM = (() => {
  const pos = V3(0, Math.sin(REF.el) * REF.dist, Math.cos(REF.el) * REF.dist).add(REF.target);
  const f = V3().subVectors(REF.target, pos).normalize();
  const r = V3().crossVectors(f, V3(0, 1, 0)).normalize();
  const u = V3().crossVectors(r, f);
  const hv = Math.tan((REF.fov * PI / 180) / 2), hh = hv * 9 / 16;
  return { pos, dir: (sx, sy) => V3().copy(f).addScaledVector(r, (sx * 2 - 1) * hh).addScaledVector(u, (1 - sy * 2) * hv) };
})();
// world point on the plane z = Z that appears at screen fraction (sx, sy)
const atZ = (sx, sy, Z) => { const d = REF_CAM.dir(sx, sy); return V3().copy(REF_CAM.pos).addScaledVector(d, (Z - REF_CAM.pos.z) / d.z); };

const BOKEH = [];   // {p, color, size, phase, rate, tw}
const addBokeh = (p, color, intensity, size, tw = 0.25, rate = 2) => BOKEH.push({ p: p.clone(), color: COL(color).multiplyScalar(intensity), size, phase: BOKEH.length * 2.399, rate: rate * (0.6 + 0.8 * ((BOKEH.length * 0.618) % 1)), tw });

DETAILS.leather = [`{ float m = sgFbm(vObj * 9.0); float c = sgNoise(vObj * 70.0);
   diffuseColor.rgb *= 0.62 + 0.55 * m + 0.2 * c;
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.8, 1.55, 1.2), smoothstep(0.62, 0.82, sgFbm(vObj * 4.5 + 3.0))); }`, 'sgNoise(vObj * 75.0)', 0.0042];
DETAILS.knit = ['diffuseColor.rgb *= 0.82 + 0.3 * sgNoise(vObj * 120.0) + 0.12 * sgNoise(vObj * 310.0);', 'sgNoise(vObj * 150.0)', 0.003];
DETAILS.cone = ['diffuseColor.rgb *= 0.7 + 0.55 * sgFbm(vObj * 55.0);', 'sgNoise(vObj * 80.0)', 0.003];
DETAILS.wax = ['diffuseColor.rgb *= 0.95 + 0.09 * sgFbm(vObj * 18.0);', 'sgFbm(vObj * 24.0)', 0.003];

function woodTexture(seed, base, dark, light) {
  const rnd = mulberry32(seed);
  return canvasTex(2048, 512, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      const y = rnd() * H, h = 8 + rnd() * 60;
      const gr = g.createLinearGradient(0, y - h, 0, y + h);
      const c = rnd() > 0.5 ? light : dark;
      gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.5, `rgba(${c},${0.12 + rnd() * 0.2})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(0, y - h, W, h * 2);
    }
    const knots = Array.from({ length: 5 }, () => [rnd() * W, rnd() * H, 14 + rnd() * 26]);
    for (let i = 0; i < 380; i++) {
      const y0 = rnd() * H, amp = 2 + rnd() * 10, fr = 0.002 + rnd() * 0.006, ph = rnd() * 9;
      g.strokeStyle = `rgba(${rnd() > 0.28 ? dark : light},${0.1 + rnd() * 0.38})`;
      g.lineWidth = 0.6 + rnd() * rnd() * 4.5;
      g.beginPath();
      for (let x = -10; x <= W + 10; x += 14) {
        let y = y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 3.7 + ph * 2) * amp * 0.25;
        for (const [kx, ky, kr] of knots) { const dx = (x - kx) / (kr * 3.4), dy = y0 - ky; if (Math.abs(dx) < 2) y += Math.sign(dy || 1) * kr * Math.exp(-dx * dx) * Math.exp(-Math.abs(dy) / (kr * 2.2)); }
        x <= -10 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    for (const [kx, ky, kr] of knots) for (let k = 5; k > 0; k--) { g.fillStyle = `rgba(${dark},${0.17})`; g.beginPath(); g.ellipse(kx, ky, kr * k * 0.34, kr * k * 0.17, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${dark},${rnd() * 0.35})`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 9, 1); }
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${light},${0.06 + rnd() * 0.14})`; g.lineWidth = 0.8; g.beginPath(); const x = rnd() * W, y = rnd() * H; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 220, y + (rnd() - 0.5) * 24); g.stroke(); }
  }, { repeat: true });
}

const FROST_U = { tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.5 }, uFar: { value: 90 }, uBias: { value: 0.9 }, uGlow: { value: 1 } };
function buildRoom(env) {
  reseed(2025);
  const frostScene = new THREE.Scene();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010208);
  const anim = [];
  const std = (opts, o = {}, envI = 0.35) => sgMaterial(Object.assign({ envMap: env, envMapIntensity: envI }, opts), Object.assign({ warp: false }, o));
  const mats = {
    paint: std({ roughness: 0.55, metalness: 0 }, { detail: 'wood', key: 'r-paint' }, 0.3),
    darkwood: std({ roughness: 0.6, metalness: 0 }, { detail: 'wood', key: 'r-dark' }, 0.35),
    matte: std({ roughness: 0.92 }, { detail: 'grain', key: 'r-matte' }, 0.25),
    snowR: std({ roughness: 0.8 }, { detail: 'snow', key: 'r-snow' }, 0.3),
    brass: std({ roughness: 0.28, metalness: 1.0 }, { detail: 'none', key: 'r-brass' }, 1.3),
    leather: std({ roughness: 0.55, metalness: 0.02 }, { detail: 'leather', key: 'r-leather' }, 0.45),
    gloss: std({ roughness: 0.3, metalness: 0.02 }, { detail: 'none', key: 'r-gloss' }, 0.6),
    knit: std({ roughness: 1.0 }, { detail: 'knit', key: 'r-knit' }, 0.15),
    wax: std({ roughness: 0.5, emissive: 0x3a1c08, emissiveIntensity: 0.5 }, { detail: 'wax', key: 'r-wax' }, 0.3),
    needles: std({ roughness: 0.75, side: THREE.DoubleSide }, { detail: 'none', key: 'r-needles' }, 0.3),
    cone: std({ roughness: 0.82 }, { detail: 'cone', key: 'r-cone' }, 0.3),
    mallow: std({ roughness: 0.92, emissive: 0x2a1c14, emissiveIntensity: 0.5 }, { detail: 'grain', key: 'r-mallow' }, 0.3),
    iron: std({ roughness: 0.5, metalness: 0.7 }, { detail: 'grain', key: 'r-iron' }, 0.6),
  };
  const B = new Builder();

  // ── the deep wooden sill ──
  const sillTex = woodTexture(31, '#6e4222', '30,13,4', '192,138,80');
  const sillMat = new THREE.MeshPhysicalMaterial({ map: sillTex, roughness: 0.46, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.28, envMap: env, envMapIntensity: 0.45, bumpMap: sillTex, bumpScale: 0.7 });
  const planks = [[1.46, 1.08, 0], [0.37, 1.08, 1], [-0.72, 1.08, 2], [-1.81, 1.08, 3]];
  for (const [z, d, k] of planks) {
    const g = new RoundedBoxGeometry(13, 0.2, d, 3, 0.03);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6.5 + k * 0.37, (p.getZ(i) + p.getY(i) * 0.7) / 2.3 + k * 0.29);
    const m = new THREE.Mesh(g, sillMat);
    m.position.set(0, SILL - 0.1, z); m.receiveShadow = true; m.castShadow = false;
    scene.add(m);
  }
  {
    const nose = new THREE.CylinderGeometry(0.085, 0.085, 13, 24, 1);
    const p = nose.attributes.position, uv = nose.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getY(i) / 6.5, Math.atan2(p.getZ(i), p.getX(i)) * 0.06);
    const m = new THREE.Mesh(nose, sillMat);
    m.rotation.z = PI / 2; m.position.set(0, SILL - 0.1, 2.02); m.receiveShadow = true; scene.add(m);
  }
  // apron, mouldings and panelled wall under the sill
  B.add('darkwood', Gbox(13, 0.16, 0.12, 0.03), 0x3a2013, M4([0, SILL - 0.27, 1.9]));
  B.add('darkwood', Gbox(13, 0.07, 0.09, 0.03), 0x4a2a18, M4([0, SILL - 0.39, 1.9]));
  B.add('darkwood', Gbox(13, 4, 0.1), 0x1c0f09, M4([0, SILL - 2.4, 1.76]));
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.12 + 0.35;
    B.add('darkwood', Gbox(0.9, 0.07, 0.07, 0.025), 0x35200f, M4([x, SILL - 0.55, 1.84]));
    for (const s of [-1, 1]) B.add('darkwood', Gbox(0.07, 1.5, 0.07, 0.025), 0x35200f, M4([x + s * 0.42, SILL - 1.28, 1.84]));
  }

  // ── window frame, mullions and frosted panes ──
  const frame = 0x694732;
  const yBot = SILL + 0.2, yTop = atZ(0.5, 0.025, WIN_Z).y;
  const yMid = atZ(0.5, 0.222, WIN_Z).y;
  const vx = [-1.5, 1.5], outer = 2.72;
  const yLow = atZ(0.5, 0.435, WIN_Z).y;
  const hbar = (y, h, d = 0.12) => {
    B.add('paint', Gbox(outer * 2, h, d, 0.02), frame, M4([0, y, WIN_Z]), 0.04);
    B.add('paint', Gbox(outer * 2, h * 0.38, d * 0.55, 0.016), 0x805a40, M4([0, y, WIN_Z + d * 0.55]), 0.04);
  };
  hbar(yBot - 0.02, 0.17, 0.2); hbar(yLow, 0.062); hbar(yMid, 0.1); hbar(yTop, 0.062); hbar(yTop + 1.55, 0.2);
  for (const x of vx) {
    B.add('paint', Gbox(0.095, 6.6, 0.13, 0.02), frame, M4([x, yBot + 3.2, WIN_Z]), 0.04);
    B.add('paint', Gbox(0.035, 6.6, 0.075, 0.014), 0x805a40, M4([x, yBot + 3.2, WIN_Z + 0.08]), 0.04);
  }
  for (const s of [-1, 1]) B.add('paint', Gbox(0.24, 7, 0.28, 0.04), 0x5f3f2a, M4([s * outer, yBot + 3.3, WIN_Z + 0.04]), 0.04);
  // latch
  B.add('brass', Gcyl(0.045, 0.045, 0.025, 24), 0xc99a48, M4([vx[1], 0.05, WIN_Z + 0.14], [PI / 2, 0, 0]));
  B.add('brass', Gbox(0.032, 0.2, 0.025, 0.012), 0xd5a852, M4([vx[1] + 0.012, -0.02, WIN_Z + 0.165], [0, 0, 0.5]));
  B.add('brass', Gsph(0.03, 16, 12), 0xe0b660, M4([vx[1] + 0.058, -0.105, WIN_Z + 0.165]));
  // outer ledge with a bank of snow against the glass
  B.add('darkwood', Gbox(outer * 2, 0.12, 0.34, 0.03), 0x1a1220, M4([0, yBot - 0.06, WIN_Z - 0.22]));
  const bank = Gsurf((u, v, o) => {
    const x = lerp(-outer, outer, u);
    const near = Math.min(...[...vx, -outer, outer].map((q) => Math.abs(x - q)));
    const h = 0.12 + 0.2 * Math.exp(-near * near / 0.12) + 0.07 * fbm(x * 2.3, 1.1, 0.4, 3);
    o.set(x, yBot + 0.035 + Math.sin(v * PI / 2) * h, WIN_Z - 0.06 - v * v * 0.3);
  }, 300, 12, true);
  B.add('snowR', bank, 0x9fb4e8, null);

  // frost on each pane
  const paneEdges = [-outer, vx[0], vx[1], outer];
  const rows = [[yBot + 0.07, yLow - 0.035], [yLow + 0.035, yMid - 0.05], [yMid + 0.05, yTop - 0.035], [yTop + 0.035, yTop + 1.45]];
  const frostTex = [0, 1, 2, 3].map((k) => {
    const rnd = mulberry32(600 + k * 7);
    return canvasTex(768, 768, (g) => {
      g.save(); drawFrost(g, 768, 768, rnd, k < 2 ? 0.74 : 0.6, 1.4); g.restore();
    });
  });
  let fk = 0;
  rows.forEach(([y0, y1], ri_) => {
    for (let c = 0; c < 3; c++) {
      const x0 = paneEdges[c] + 0.05, x1 = paneEdges[c + 1] - 0.05;
      const w = x1 - x0, h = y1 - y0;
      const mat = new THREE.ShaderMaterial({
        uniforms: Object.assign({ tFrost: { value: frostTex[(fk++) % 4] }, uOp: { value: ri_ === 0 ? 0.62 : 0.43 }, uFlip: { value: (c + ri_) % 2 } }, FROST_U),
        transparent: true, depthTest: false, depthWrite: false,
        vertexShader: 'uniform float uFlip; varying vec2 vUv; varying float vZ; void main(){ vUv = vec2(mix(uv.x, 1.0 - uv.x, uFlip), uv.y); vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: /* glsl */`
          uniform sampler2D tFrost, tDepth; uniform vec2 uRes; uniform float uNear, uFar, uOp, uBias, uGlow;
          varying vec2 vUv; varying float vZ;
          void main() {
            float z = texture2D(tDepth, gl_FragCoord.xy / uRes).x * 2.0 - 1.0;
            float sceneZ = 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
            float vis = smoothstep(vZ - 0.5, vZ - 0.12, sceneZ);
            vec4 t = texture2D(tFrost, vUv, uBias);
            // moonlit ice, warmed a little where the room light reaches it
            vec3 col = mix(vec3(0.07, 0.13, 0.30), vec3(0.30, 0.42, 0.72), smoothstep(0.25, 0.95, t.a));
            col += vec3(0.16, 0.07, 0.02) * (1.0 - vUv.y) * uGlow;
            gl_FragColor = vec4(col, t.a * uOp * vis);
          }`,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WIN_Z - 0.03);
      frostScene.add(m);
    }
  });

  // walls and velvet curtains
  const wallTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#24161a'; g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(120,70,50,0.16)'; g.fillRect(x, 0, 26, 512); g.fillStyle = 'rgba(200,150,90,0.1)'; g.fillRect(x + 30, 0, 3, 512); }
    for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(190,140,86,0.16)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + 13 + Math.cos(k) * 7, y + 32 + (y % 128 ? 20 : 0) + Math.sin(k) * 9, 3, 8, k, 0, TAU); g.fill(); } }
  }, { repeat: true });
  wallTex.repeat.set(3, 5);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 11), wallMat);
    m.position.set(s * (outer + 3.05), 2, WIN_Z + 0.02); m.receiveShadow = true; scene.add(m);
  }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(outer * 2 + 0.3, 4), wallMat); m.position.set(0, yTop + 3.6, WIN_Z + 0.02); scene.add(m); }
  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x4c0c12, roughness: 0.9, sheen: 1.0, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xd2564a), side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.25 });
  for (const s of [-1, 1]) {
    const cur = Gsurf((u, v, o) => {
      const y = lerp(SILL + 0.02, yTop + 1.7, v);
      const tie = Math.exp(-(((y - 0.05) / 0.62) ** 2));
      const inner = lerp(2.02, 2.5, tie) - 0.2 * sstep(0.6, 3.5, y) - 0.12 * sstep(-0.3, -1.3, y);
      const x = lerp(inner, 3.5, u);
      const fold = Math.sin(u * 31 + Math.sin(v * 5) * 0.8) * (0.085 - tie * 0.045) + Math.sin(u * 67 + v * 3) * 0.018;
      o.set(s * x, y, WIN_Z + 0.3 + fold + tie * 0.08);
    }, 150, 90, s > 0);
    const m = new THREE.Mesh(cur, velvet); m.receiveShadow = true; m.castShadow = true; scene.add(m);
    B.add('brass', Gtorus(0.34, 0.032, 8, 40, PI * 1.25), 0xc08c38, M4([s * 2.86, 0.07, WIN_Z + 0.42], [PI / 2.25, 0, s > 0 ? PI * 0.62 : -PI * 0.12], [1.25, 0.55, 1]));
    B.add('brass', Gsph(0.075, 18, 14), 0xc99a48, M4([s * 2.52, -0.12, WIN_Z + 0.62]));
    for (let k = 0; k < 18; k++) B.add('brass', Gcyl(0.006, 0.004, 0.3, 5), 0xb07c2c, M4([s * 2.52 + Math.cos(k) * 0.035, -0.32, WIN_Z + 0.62 + Math.sin(k) * 0.035], [Math.sin(k) * 0.1, 0, Math.cos(k) * 0.1]));
  }

  buildOutside(scene, anim);
  buildBlanket(scene, mats);
  buildMug(scene, B, env, anim);
  buildCandle(scene, B, anim);
  buildBooks(scene, B);
  buildSillDecor(scene, B);
  buildFairyLights(B);

  // the rest of the room, only ever seen reflected in the glass and brass
  const backMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uFlick: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vP; uniform float uFlick;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vP);
        if (d.z < 0.28 && abs(d.x) < 0.94) discard;
        vec3 c = mix(vec3(0.030,0.016,0.012), vec3(0.022,0.018,0.028), smoothstep(-0.4, 0.6, d.y));
        vec2 s = vec2(atan(d.x, d.z) * 9.0, d.y * 11.0);
        c += vec3(0.10,0.05,0.025) * step(0.62, h(floor(s))) * smoothstep(0.7, 0.1, abs(d.y + 0.05)) * step(0.2, d.z);
        c += vec3(1.5,0.55,0.15) * uFlick * exp(-pow(distance(d, normalize(vec3(-0.97,-0.12,0.22))) / 0.2, 2.0)) * 1.6;
        c += vec3(1.0,0.66,0.34) * exp(-pow(distance(d, normalize(vec3(0.62,0.22,0.75))) / 0.075, 2.0)) * 2.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const back = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), backMat);
  back.frustumCulled = false;
  scene.add(back);
  anim.push((t, f) => { backMat.uniforms.uFlick.value = f.fire; });

  const built = B.build(mats);
  scene.add(built);
  ensureAO(scene);
  scene.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) {
      if (o.material.transparent || o.material.isShaderMaterial || o.material.isMeshBasicMaterial) return;
      o.castShadow = o.castShadow || o.geometry.boundingSphere === null || true;
      if (o.material === sillMat) o.castShadow = false;
      o.receiveShadow = true;
    }
  });
  const lens = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), BOKEH.length);
  BOKEH.forEach((b, i) => { const near = b.p.z > -4 ? 1.25 : 1.6; lens.setMatrixAt(i, M4([b.p.x, b.p.y, b.p.z], [0, 0, 0], b.size * near)); lens.setColorAt(i, b.color.clone().multiplyScalar(1.9)); });
  lens.frustumCulled = false; lens.visible = false; lens.userData.noShadow = true;
  scene.add(lens);
  return { scene, anim, mats, frostScene, lens };
}

// ── outside: moonlit valley, distant village, falling snow ───────────────────
function buildOutside(scene, anim) {
  const sky = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uMoon: { value: atZ(0.79, 0.087, -58) } }, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vP; uniform vec3 uMoon; uniform float uT;
      ${GLSL_NOISE}
      void main() {
        float h = vP.y - uMoon.y + 5.0;
        vec3 c = mix(vec3(0.026,0.062,0.150), vec3(0.008,0.020,0.072), smoothstep(-7.0, 2.0, h));
        c = mix(c, vec3(0.002,0.005,0.024), smoothstep(2.0, 10.0, h));
        vec2 md = vP.xy - uMoon.xy;
        float r = length(md);
        float cl = sgFbm(vec3(vP.x * 0.14 + uT * 0.025, vP.y * 0.36, 1.0)) * sgFbm(vec3(vP.x * 0.4, vP.y * 0.8, 4.0));
        c += vec3(0.034,0.064,0.140) * smoothstep(0.18, 0.5, cl) * (0.45 + 2.0 * exp(-r / 2.6));
        c += vec3(0.30,0.46,0.85) * (exp(-r * r / 1.9) * 0.20 + exp(-r / 2.8) * 0.06);
        vec3 cell = floor(vP * 7.0);
        float st = step(0.9935, sgHash(cell));
        float sd = length(fract(vP.xy * 7.0) - 0.5);
        c += vec3(0.8,0.88,1.0) * st * smoothstep(0.42, 0.05, sd) * (0.5 + 0.5 * sin(uT * 2.0 + sgHash(cell + 3.0) * 20.0)) * 0.9;
        float disc = smoothstep(0.66, 0.60, r);
        float maria = sgFbm(vec3(md * 3.4, 2.0));
        c = mix(c, vec3(1.0,0.95,0.84) * (2.9 - 1.5 * smoothstep(0.46, 0.68, maria)), disc);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), sky);
  skyMesh.position.set(0, 0, -58.2); skyMesh.renderOrder = -10;
  scene.add(skyMesh);
  anim.push((t) => { sky.uniforms.uT.value = t; });

  reseed(2100);
  const outMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const OB = new Builder();
  const ridges = [
    { z: -40, sy: 0.298, amp: 0.034, top: 0x27447c, bot: 0x172a58, f: 0.21, pines: 90, ph: 0.3 },
    { z: -30, sy: 0.372, amp: 0.034, top: 0x45689f, bot: 0x14244e, f: 0.27, pines: 95, ph: 2.9 },
    { z: -21, sy: 0.468, amp: 0.032, top: 0x5a7db4, bot: 0x101e44, f: 0.37, pines: 52, ph: 5.2 },
    { z: -13, sy: 0.585, amp: 0.026, top: 0x567aae, bot: 0x0c1636, f: 0.6, pines: 14, ph: 1.7 },
  ];
  const ridgeY = (R, x) => {
    const ref = atZ(0.5, R.sy, R.z).y, scale = ref - atZ(0.5, R.sy + R.amp, R.z).y;
    return ref + ((fbm(x * R.f + R.ph, 0.7, R.ph, 4) - 0.47) * 3.4) * scale;
  };
  for (const R of ridges) {
    const g = Gsurf((u, v, o) => {
      const x = lerp(-19, 19, u);
      const yt = ridgeY(R, x);
      o.set(x, yt - Math.pow(v, 1.6) * 16, R.z + v * 1.2);
    }, 260, 40, true);
    const top = COL(R.top), bot = COL(R.bot);
    paintBy(g, (c, x, y) => {
      const d = clamp((ridgeY(R, x) - y) / 3.4, 0, 1);
      c.copy(top).lerp(bot, Math.pow(d, 0.7));
      c.multiplyScalar(0.82 + 0.4 * fbm(x * 0.9, y * 1.7, R.z, 3));
      c.multiplyScalar(1.0 + 0.24 * Math.exp(-d * 14));
    });
    OB.add('o', g, null, null);
    for (let i = 0; i < R.pines; i++) {
      const x = rr(-14, 14);
      const clump = vnoise(x * 0.55 + R.ph, 3.3, 0.5);
      if (clump < 0.4) continue;
      const y = ridgeY(R, x) - rr(-0.05, 1.5) * (i % 3 === 0 ? 1.6 : 0.4);
      const h = rr(0.35, 0.85) * (R.z < -25 ? 1.1 : 0.9);
      const dk = COL(0x08122a).lerp(COL(R.bot), R.z < -25 ? 0.55 : 0.15);
      for (let k = 0; k < 3; k++) {
        OB.add('o', Gcone(h * (0.26 - k * 0.055), h * 0.48, 7), dk, M4([x, y + h * (0.2 + k * 0.24), R.z + 0.35 + i * 0.002]), 0.15);
        OB.add('o', Gcone(h * (0.13 - k * 0.03), h * 0.17, 7), COL(R.top).multiplyScalar(1.1), M4([x, y + h * (0.38 + k * 0.24), R.z + 0.37 + i * 0.002]), 0.15);
      }
    }
  }
  // the village across the valley
  const houses = [
    [0.055, 0.405, -29], [0.13, 0.428, -29], [0.2, 0.402, -29.5], [0.9, 0.43, -29], [0.965, 0.405, -29.4], [0.78, 0.4, -29.5], [0.31, 0.388, -29.6], [0.66, 0.392, -29.6],
    [0.085, 0.515, -20.2], [0.175, 0.545, -20.4], [0.03, 0.558, -20.3], [0.87, 0.525, -20.2], [0.955, 0.55, -20.4], [0.79, 0.502, -20.6], [0.25, 0.495, -20.6],
    [0.1, 0.63, -12.4], [0.91, 0.615, -12.4], [0.43, 0.43, -29.2], [0.57, 0.505, -20.5],
  ];
  houses.forEach(([sx, sy, z], i) => {
    const p = atZ(sx, sy, z + 0.9);
    const s = rr(0.34, 0.52) * (z < -25 ? 1.05 : 0.9);
    const yaw = rr(-0.5, 0.5);
    const H = M4([p.x, p.y, p.z], [0, yaw, 0], s);
    OB.add('o', Gbox(1.1, 0.7, 0.7), 0x0b1128, mm(H, M4([0, 0, 0])));
    OB.add('o', Gprism([[-0.64, 0], [0.64, 0], [0, 0.52]], 0.82), 0x47609a, mm(H, M4([0, 0.35, 0])), 0.1);
    OB.add('o', Gbox(0.14, 0.4, 0.14), 0x0b1128, mm(H, M4([0.28, 0.72, 0])));
    OB.add('o', Gbox(0.2, 0.08, 0.2), 0x6e88c0, mm(H, M4([0.28, 0.95, 0])));
    const nw = ri(2, 4);
    for (let k = 0; k < nw; k++) {
      const wx = -0.38 + k * (0.76 / Math.max(1, nw - 1));
      const warm = pick([0xffb054, 0xffa23a, 0xffc87a, 0xff8f2a]);
      OB.add('o', new THREE.PlaneGeometry(0.15, 0.2), COL(warm).multiplyScalar(4.2), mm(H, M4([wx, -0.02, 0.362])));
      const wp = V3(wx, -0.02, 0.39).applyMatrix4(H);
      if (k % 2 === 0 || nw < 3) addBokeh(wp, warm, rr(2.6, 4.6), 0.034, 0.08, 1.1);
    }
    if (i % 3 === 0) { const lp = V3(0.85, -0.15, 0.5).applyMatrix4(H); addBokeh(lp, 0xffd9a0, 2.6, 0.022, 0.1, 1.3); }
  });
  // a distant church
  {
    const p = atZ(0.86, 0.375, -29.2);
    const H = M4([p.x, p.y, p.z], [0, -0.3, 0], 0.62);
    OB.add('o', Gbox(0.5, 1.7, 0.5), 0x101938, H);
    OB.add('o', Gcone(0.42, 1.3, 4), 0x3d558c, mm(H, M4([0, 1.5, 0], [0, PI / 4, 0])));
    OB.add('o', Gbox(1.4, 0.8, 0.6), 0x0e1630, mm(H, M4([-0.85, -0.45, 0])));
    OB.add('o', Gprism([[-0.36, 0], [0.36, 0], [0, 0.45]], 1.45), 0x415a92, mm(H, M4([-0.85, -0.05, 0], [0, PI / 2, 0])));
    OB.add('o', new THREE.CircleGeometry(0.13, 18), COL(0xffdd9a).multiplyScalar(3.4), mm(H, M4([0, 0.45, 0.26])));
    addBokeh(V3(0, 0.45, 0.3).applyMatrix4(H), 0xffdd9a, 1.8, 0.03, 0.04);
  }
  // street lamps strung along the valley road
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const sx = 0.5 + side * rr(0.31, 0.52), sy = rr(0.45, 0.665);
    addBokeh(atZ(sx, sy, -rr(12, 19)), pick([0xffc070, 0xffa040, 0xffe2b0, 0xff9a50]), rr(1.4, 3.8), rr(0.016, 0.028), 0.18, 1.7);
  }
  const og = OB.build({ o: outMat }, { cast: false, receive: false });
  og.traverse((o) => { o.userData.noShadow = true; });
  scene.add(og);

  // falling snow beyond the glass (pure function of time)
  const N = 1100;
  const flakes = [];
  for (let i = 0; i < N; i++) flakes.push({ x: rr(-6.5, 6.5), y: rr(0, 15), z: -3.25 - Math.pow(RND(), 1.25) * 13, v: rr(0.32, 0.72), a: rr(0.05, 0.3), f: rr(0.4, 1.5), p: rr(0, TAU), s: rr(0.006, 0.017), b: rr(0.25, 1.0) });
  scene.userData.outSnow = flakes;
}

// ── knitted blanket: every stitch is its own pair of yarn loops ──────────────
function buildBlanket(scene, mats) {
  const path = new THREE.CatmullRomCurve3([[-0.72, 0.015], [-0.42, 0.15], [0.05, 0.075], [0.55, 0.19], [1.05, 0.085], [1.55, 0.15], [1.93, 0.1], [2.11, 0.045], [2.16, -0.12], [2.14, -0.5], [2.2, -1.05], [2.17, -1.55]].map(([z, y]) => V3(0, SILL + y, z)), false, 'centripetal');
  const L = path.getLength();
  const surf = (a, v, o) => {
    const c = path.getPointAt(clamp(v, 0, 1));
    const front = sstep(0.4, 0.85, v);
    const xr = -1.17 - 0.11 * Math.sin(v * 8.4 + 0.7) - 0.05 * Math.sin(v * 19) + 0.34 * sstep(0.38, 0.62, v) - 0.1 * sstep(0.72, 1, v);
    const xl = -3.1 + 0.1 * Math.sin(v * 6.1);
    const x = lerp(xl, xr, a);
    const edge = sstep(1.0, 0.9, a);
    const over = 1 - sstep(0.66, 0.74, v);
    const fold = (Math.sin(x * 6.1 + v * 7.5) * 0.045 + Math.sin(x * 12.7 - v * 13) * 0.017 + 0.05 * Math.exp(-(((a - 0.86) / 0.07) ** 2)));
    o.set(x, c.y + (fold * 0.9 + 0.045) * edge * over + (fold * 0.15 + 0.03) * (1 - over) - (1 - edge) * 0.02 * over, c.z + fold * front * (1 - over) * 1.6 - (1 - edge) * 0.04 * (1 - over));
    if (v < 0.66 && o.y < SILL + 0.022) o.y = SILL + 0.022 + (o.y - SILL - 0.022) * 0.1;
  };
  const under = Gsurf((u, v, o) => { surf(u, v, o); o.y -= 0.014 * (1 - sstep(0.66, 0.74, v)); o.z -= 0.016 * sstep(0.68, 0.75, v); }, 110, 150, true);
  colorize(under, 0x9a8b72);
  under.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(under.attributes.position.count).fill(0.7), 1));
  const um = new THREE.Mesh(under, mats.knit); um.castShadow = um.receiveShadow = true; scene.add(um);
  // one stitch: two plump yarn legs forming a V
  const leg = (s) => Gtube([V3(s * 0.46, 0.62, 0.08), V3(s * 0.36, 0.2, 0.34), V3(s * 0.16, -0.22, 0.34), V3(s * 0.04, -0.58, 0.06)], (u) => 0.1 + 0.17 * Math.sin(PI * clamp(u * 0.86 + 0.07, 0, 1)), 8, 8);
  const lg = [leg(-1), leg(1)];
  for (const g of lg) normalizeAttrs(g);
  const stitch = mergeGeometries(lg, false);
  const sp = stitch.attributes.position;
  const sc = new Float32Array(sp.count * 3), sao = new Float32Array(sp.count);
  for (let i = 0; i < sp.count; i++) {
    const z = sp.getZ(i);
    const k = 0.9 + 0.16 * Math.sin(sp.getY(i) * 21 + sp.getX(i) * 15);
    sc[i * 3] = sc[i * 3 + 1] = sc[i * 3 + 2] = k;
    sao[i] = clamp(0.42 + z * 1.5, 0.3, 1);
  }
  stitch.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  stitch.setAttribute('aAO', new THREE.BufferAttribute(sao, 1));
  const SW = 0.052, SH = 0.043;
  const ncol = Math.round(1.95 / SW), nrow = Math.round(L / SH);
  const inst = new THREE.InstancedMesh(stitch, mats.knit, ncol * nrow);
  const P = V3(), Pa = V3(), Pv = V3(), X = V3(), Y = V3(), Zv = V3(), M = new THREE.Matrix4();
  const cream = COL(0xd8c9a9), red = COL(0x8e1a1c), green = COL(0x244a33), navy = COL(0x1d2c4c);
  // fair-isle chart, repeated along the blanket
  const flake = ['....#.....#.....', '.#..#..#..#.....', '..#.#.#...#.....', '...###..#####...', '#########.#.####', '...###..#####...', '..#.#.#...#.....', '.#..#..#..#.....', '....#.....#.....'];
  const colourAt = (c, r) => {
    const m = ((r % 34) + 34) % 34;
    if (m === 2 || m === 3) return red;
    if (m === 5) return green;
    if (m >= 8 && m <= 16) return flake[m - 8][c % 16] === '#' ? red : cream;
    if (m === 19) return green;
    if (m === 21 || m === 22) return red;
    if (m >= 25 && m <= 29) return (Math.abs(((c + 3) % 8) - 4) + Math.abs(m - 27) * 1.4) < 3.2 ? cream : green;
    return cream;
  };
  let n = 0;
  for (let r = 0; r < nrow; r++) for (let c = 0; c < ncol; c++) {
    const a = (c + 0.5) / ncol, v = (r + 0.5) / nrow;
    surf(a, v, P); surf(Math.min(1, a + 0.004), v, Pa); X.subVectors(Pa, P);
    if (a + 0.004 > 1) X.set(1, 0, 0);
    const wid = X.length() / 0.004 / ncol;
    surf(a, Math.min(1, v + 0.003), Pv); Y.subVectors(Pv, P).normalize();
    X.normalize(); Zv.crossVectors(Y, X).normalize();
    if (Zv.y + Zv.z * sstep(0.66, 0.72, v) < 0) Zv.negate();
    Y.crossVectors(Zv, X).normalize();
    M.makeBasis(X, Y, Zv).scale(V3(wid * 1.05, SH * 1.04, 0.043)).setPosition(P.addScaledVector(Zv, 0.001));
    if (M.determinant() < 0) { Y.negate(); M.makeBasis(X, Y, Zv).scale(V3(wid * 1.05, SH * 1.04, 0.043)).setPosition(P); }
    inst.setMatrixAt(n, M);
    inst.setColorAt(n, colourAt(c, r).clone().multiplyScalar(0.94 + hash3(c, r, 4) * 0.12));
    n++;
  }
  inst.castShadow = true; inst.receiveShadow = true; inst.frustumCulled = false;
  scene.add(inst);
  // tassels along the hanging hem
  const T = new Builder();
  for (let k = 0; k < 24; k++) {
    surf((k + 0.5) / 24, 1, P);
    T.add('knit', Gsph(0.026, 10, 8), 0xd8c9a9, M4([P.x, P.y - 0.015, P.z + 0.02]));
    for (let s = 0; s < 7; s++) T.add('knit', Gtube([V3(P.x, P.y - 0.02, P.z + 0.02), V3(P.x + (s - 3) * 0.008, P.y - 0.12, P.z + 0.03 + Math.cos(s) * 0.012), V3(P.x + (s - 3) * 0.016, P.y - 0.23, P.z + 0.022 + Math.sin(s * 2) * 0.016)], 0.0065, 8, 4), s % 3 ? 0xd8c9a9 : 0x8e1a1c, null);
  }
  scene.add(T.build(mats));
}

// ── mug of hot cocoa ─────────────────────────────────────────────────────────
function buildMug(scene, B, env, anim) {
  const pos = V3(1.075, SILL, 0.9);
  const M = M4([pos.x, pos.y, pos.z], [0, 0.6, 0]);
  const band = canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = '#8f1516'; g.fillRect(0, 0, W, H);
    const rnd = mulberry32(12);
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,170,140' : '40,0,0'},${rnd() * 0.14})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
    const cell = 12;
    const dot = (cx, cy) => { g.fillStyle = '#efe4cb'; g.beginPath(); g.moveTo(cx * cell + 6, cy * cell); g.lineTo(cx * cell + 11, cy * cell + 6); g.lineTo(cx * cell + 6, cy * cell + 12); g.lineTo(cx * cell + 1, cy * cell + 6); g.fill(); };
    const cols = Math.floor(W / cell);
    for (let x = 0; x < cols; x++) {
      dot(x, 11); if (x % 2 === 0) dot(x, 13); dot(x, 29); if (x % 2) dot(x, 27);
      for (let y = 15; y <= 25; y++) {
        const mx = (x % 14) - 6, my = y - 20;
        const ax = Math.abs(mx), ay = Math.abs(my);
        if ((ax === ay && ax < 6) || (mx === 0 && ay < 6) || (my === 0 && ax < 6) || (ax === 4 && ay === 2) || (ax === 2 && ay === 4) || (x % 14 === 13 && ay < 2)) dot(x, y);
      }
      if (x % 4 < 2) dot(x, 7); else dot(x, 33);
    }
  });
  const ceramic = new THREE.MeshPhysicalMaterial({ map: band, roughness: 0.3, clearcoat: 1.0, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.75 });
  const inner = new THREE.MeshPhysicalMaterial({ color: 0xeadfca, roughness: 0.28, clearcoat: 1.0, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.6 });
  const H = 0.5, R = 0.235;
  const outer = Glathe([[0.0001, 0.004], [0.19, 0.004], [0.213, 0.0], [0.229, 0.016], [R, 0.07], [R + 0.006, 0.25], [R + 0.008, 0.46], [R + 0.01, H - 0.008]], 96);
  { const p = outer.attributes.position, uv = outer.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / H); }
  const m1 = new THREE.Mesh(outer, ceramic);
  const m2 = new THREE.Mesh(Glathe([[R + 0.01, H - 0.008], [R + 0.004, H + 0.006], [R - 0.012, H + 0.008], [R - 0.021, H - 0.004], [R - 0.022, 0.3], [R - 0.03, 0.12], [0.0001, 0.1]], 96), inner);
  const handle = new THREE.Mesh(Gtube([V3(R - 0.008, 0.41, 0), V3(R + 0.095, 0.425, 0), V3(R + 0.155, 0.31, 0), V3(R + 0.13, 0.17, 0), V3(R + 0.055, 0.115, 0), V3(R - 0.014, 0.11, 0)], 0.034, 40, 16), new THREE.MeshPhysicalMaterial({ color: 0x8f1516, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.75 }));
  const g = new THREE.Group(); g.add(m1, m2, handle); g.position.copy(pos); g.rotation.y = 0.6;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  const cocoaTex = canvasTex(512, 512, (c) => {
    const gr = c.createRadialGradient(256, 256, 20, 256, 256, 256); gr.addColorStop(0, '#5a2c14'); gr.addColorStop(0.7, '#6e3a1c'); gr.addColorStop(0.93, '#b07a4a'); gr.addColorStop(1, '#8a5430');
    c.fillStyle = gr; c.fillRect(0, 0, 512, 512);
    const rnd = mulberry32(55);
    for (let i = 0; i < 1400; i++) {
      const a = rnd() * TAU, r = i < 1000 ? 205 + rnd() * 46 : rnd() * 200, s = 1.5 + rnd() * (i < 1000 ? 7 : 3);
      c.fillStyle = `rgba(226,185,140,${0.2 + rnd() * 0.6})`; c.beginPath(); c.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, s, 0, TAU); c.fill();
      c.fillStyle = 'rgba(70,32,12,0.5)'; c.beginPath(); c.arc(256 + Math.cos(a) * r + 1, 256 + Math.sin(a) * r + 1, s * 0.45, 0, TAU); c.fill();
    }
  });
  const cocoa = new THREE.Mesh(new THREE.CircleGeometry(R - 0.021, 64), new THREE.MeshStandardMaterial({ map: cocoaTex, roughness: 0.42 }));
  cocoa.rotation.x = -PI / 2; cocoa.position.set(pos.x, pos.y + H - 0.04, pos.z); cocoa.receiveShadow = true; scene.add(cocoa);
  const CT = H - 0.032;
  for (const [x, z, rx, rz, ry, s] of [[-0.065, 0.02, 0.2, -0.14, 0.4, 1], [0.045, 0.075, -0.24, 0.1, 1.3, 0.9], [0.02, -0.055, 0.1, 0.3, 2.4, 1.05], [0.1, -0.02, 0.5, -0.1, 0.9, 0.82], [-0.04, 0.11, -0.1, -0.35, 2.0, 0.75]]) {
    B.add('mallow', new RoundedBoxGeometry(0.092 * s, 0.07 * s, 0.092 * s, 5, 0.03 * s), 0xf7efe2, mm(M, M4([x, CT + 0.008, z], [rx, ry, rz])));
  }
  for (let i = 0; i < 60; i++) B.add('matte', Gsph(0.004 + hash3(i, 2, 8) * 0.004, 5, 4), 0x3a1a08, mm(M, M4([(hash3(i, 1, 1) - 0.5) * 0.28, CT + 0.003, (hash3(i, 2, 2) - 0.5) * 0.28])));
  const cane = Gtube([V3(-0.09, CT - 0.08, -0.08), V3(-0.15, CT + 0.14, -0.13), V3(-0.185, CT + 0.27, -0.16), V3(-0.15, CT + 0.34, -0.14), V3(-0.095, CT + 0.31, -0.11), V3(-0.085, CT + 0.25, -0.1)], 0.021, 90, 20);
  { const uv = cane.attributes.uv, col = new Float32Array(uv.count * 3); const a = COL(0xc4141a), b = COL(0xf3ece0); for (let i = 0; i < uv.count; i++) { const q = ((uv.getX(i) * 15 + uv.getY(i)) % 1 + 1) % 1; const c = q < 0.45 ? a : b; col.set([c.r, c.g, c.b], i * 3); } cane.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  B.add('gloss', cane, null, mm(M, M4([0, 0, 0], [0, -2.76, 0])));
  // rising steam
  const steamMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uT; attribute float aSeed; varying vec2 vUv; varying float vSeed;
      void main() {
        vUv = uv; vSeed = aSeed;
        vec3 p = position;
        float h = uv.y;
        p.x += sin(h * 5.0 - uT * 1.3 + aSeed * 7.0) * 0.07 * h + sin(h * 11.0 - uT * 2.1 + aSeed * 3.0) * 0.025 * h + (aSeed - 1.0) * 0.05;
        p.x *= 0.5 + h * 1.0;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xyz += vec3(p.x, p.y, p.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uT; varying vec2 vUv; varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        float n = sgFbm(vec3(vUv.x * 3.2 + vSeed * 4.0, vUv.y * 3.4 - uT * 0.62, uT * 0.17 + vSeed));
        float n2 = sgNoise(vec3(vUv.x * 8.0, vUv.y * 7.0 - uT * 1.1, vSeed * 9.0));
        float edge = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);
        float rise = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
        float a = smoothstep(0.42, 0.78, n + (n2 - 0.5) * 0.18) * edge * rise * 0.40;
        gl_FragColor = vec4(vec3(0.95, 0.82, 0.72) * 0.72, a);
      }`,
  });
  for (let k = 0; k < 3; k++) {
    const sg = new THREE.PlaneGeometry(0.34, 0.95, 4, 40); sg.translate(0, 0.475, 0);
    sg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(sg.attributes.position.count).fill(k), 1));
    const s = new THREE.Mesh(sg, steamMat);
    s.position.set(pos.x + (k - 1) * 0.04, pos.y + H, pos.z + (k - 1) * 0.03);
    s.renderOrder = 5; s.frustumCulled = false; s.userData.noShadow = true;
    scene.add(s);
  }
  anim.push((t) => { steamMat.uniforms.uT.value = t; });
}

// ── candle in a brass chamberstick ───────────────────────────────────────────
const CANDLE = V3(1.35, SILL, -0.8);
const FLAME = V3(CANDLE.x, SILL + 0.915, CANDLE.z);
function buildCandle(scene, B, anim) {
  reseed(3100);
  const M = M4([CANDLE.x, CANDLE.y, CANDLE.z]);
  B.add('brass', Glathe([[0.0001, 0], [0.24, 0], [0.27, 0.012], [0.286, 0.048], [0.276, 0.06], [0.263, 0.05], [0.245, 0.03], [0.12, 0.028], [0.074, 0.05], [0.052, 0.1], [0.06, 0.135], [0.094, 0.16], [0.106, 0.2], [0.098, 0.214], [0.084, 0.212], [0.0001, 0.205]], 72), 0xd5a34a, M);
  B.add('brass', Gtorus(0.272, 0.011, 8, 80), 0xe5b85e, mm(M, M4([0, 0.055, 0], [PI / 2, 0, 0])));
  B.add('brass', Gtorus(0.082, 0.019, 12, 40), 0xd5a34a, mm(M, M4([0.32, 0.085, 0.03], [PI / 2 - 0.25, 0, 0])));
  B.add('brass', Gbox(0.11, 0.012, 0.045, 0.005), 0xd5a34a, mm(M, M4([0.34, 0.115, 0.03], [0, 0, 0.1])));
  B.add('brass', Gtorus(0.095, 0.01, 8, 48), 0xe5b85e, mm(M, M4([0, 0.19, 0], [PI / 2, 0, 0])));
  const wax = Glathe([[0.084, 0.2], [0.086, 0.4], [0.085, 0.7], [0.087, 0.77], [0.081, 0.79], [0.068, 0.785], [0.055, 0.77], [0.02, 0.762], [0.0001, 0.762]], 64);
  const p = wax.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i); if (y > 0.74 && Math.hypot(p.getX(i), p.getZ(i)) > 0.05) p.setY(i, y + (fbm(a * 2.2, 1.3, 0.4, 3) - 0.47) * 0.05); }
  wax.computeVertexNormals();
  B.add('wax', wax, 0xe9d6ae, M);
  for (let k = 0; k < 7; k++) {
    const a = rr(0, TAU), len = rr(0.09, 0.34);
    const pts = [0, 0.35, 0.7, 1].map((u) => V3(Math.cos(a + u * 0.08) * 0.086, 0.775 - u * len, Math.sin(a + u * 0.08) * 0.086));
    B.add('wax', Gtube(pts, (u) => 0.0085 + 0.007 * Math.pow(u, 3), 16, 8), 0xf0dfba, M);
    B.add('wax', Gsph(0.017, 10, 8), 0xf0dfba, mm(M, M4([pts[3].x, pts[3].y, pts[3].z], [0, 0, 0], [0.9, 1.25, 0.9])));
  }
  B.add('matte', Gtube([V3(0, 0.76, 0), V3(0.004, 0.8, 0), V3(0.016, 0.832, 0.004)], 0.006, 12, 6), 0x150c06, M);
  B.add('wax', new THREE.CircleGeometry(0.05, 32), 0xfff0cc, mm(M, M4([0, 0.766, 0], [-PI / 2, 0, 0])));
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uF: { value: 1 } }, transparent: true, depthWrite: true, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uT; uniform float uF; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = uv.y;
        p.y *= 0.9 + 0.14 * uF;
        p.x += (sin(uT * 9.3) * 0.011 + sin(uT * 23.0 + h * 5.0) * 0.005 + sin(uT * 4.1) * 0.008) * h * h;
        vec3 c = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
        vec3 f = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z));
        vec3 r = vec3(f.z, 0.0, -f.x);
        vec3 w = c + r * p.x + vec3(0.0, p.y, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uT;
      void main() {
        vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y);
        float w = 0.62 * sqrt(max(0.0, q.y * 3.6)) * pow(max(0.0, 1.0 - q.y), 0.9);
        if (q.y > 1.0) discard;
        float d = abs(q.x) / max(w, 0.001);
        float a = smoothstep(1.15, 0.45, d) * smoothstep(0.0, 0.07, q.y) * smoothstep(1.0, 0.8, q.y);
        vec3 col = mix(vec3(1.0, 0.30, 0.03) * 3.5, vec3(1.0, 0.82, 0.42) * 14.0, smoothstep(0.95, 0.1, d) * smoothstep(0.8, 0.2, q.y));
        col = mix(col, vec3(0.12, 0.28, 1.0) * 2.2, smoothstep(0.24, 0.05, q.y) * smoothstep(0.2, 0.7, d + (0.2 - q.y)));
        col *= 1.0 - 0.6 * exp(-pow(distance(vec2(q.x * 0.5, q.y), vec2(0.0, 0.17)) / 0.1, 2.0));
        if (a < 0.04) discard;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const fg = new THREE.PlaneGeometry(0.115, 0.26, 2, 24); fg.translate(0, 0.13, 0);
  const flame = new THREE.Mesh(fg, flameMat);
  flame.position.set(CANDLE.x + 0.014, SILL + 0.815, CANDLE.z); flame.frustumCulled = false; flame.userData.noShadow = true; flame.renderOrder = 6;
  scene.add(flame);
  anim.push((t, f) => { flameMat.uniforms.uT.value = t; flameMat.uniforms.uF.value = f.candle; });
}

// ── a stack of worn leather books ────────────────────────────────────────────
function buildBooks(scene, B) {
  reseed(3200);
  const base = V3(-1.52, SILL, -1.1);
  const books = [[0.92, 0.17, 0.66, 0x23432e, 0.22], [0.8, 0.135, 0.6, 0x6a1d17, 0.08], [0.7, 0.12, 0.52, 0x5a3718, 0.36]];
  let y = 0;
  for (const [w, h, d, c, yaw] of books) {
    const M = M4([base.x + rr(-0.04, 0.04), base.y + y + h / 2, base.z + rr(-0.03, 0.03)], [0, yaw, 0]);
    for (const s of [-1, 1]) B.add('leather', Gbox(w, 0.026, d, 0.011, 3), c, mm(M, M4([0, s * (h / 2 - 0.013), 0])));
    const spine = new THREE.CylinderGeometry(h / 2, h / 2, w, 24, 1, false, -PI / 2, PI);
    B.add('leather', spine, c, mm(M, M4([0, 0, d / 2 - 0.02], [0, 0, PI / 2], [1, 1, 0.5])));
    B.add('matte', Gbox(w - 0.035, h - 0.05, d - 0.05, 0.006), 0xdac79e, mm(M, M4([0, 0, -0.012])));
    for (let k = 0; k < 11; k++) {
      const yy = -h / 2 + 0.032 + k * (h - 0.064) / 10;
      B.add('matte', Gbox(w - 0.032, 0.0016, 0.002), 0x9a825a, mm(M, M4([0, yy, -d / 2 + 0.012])));
      for (const s of [-1, 1]) B.add('matte', Gbox(0.002, 0.0016, d - 0.052), 0x9a825a, mm(M, M4([s * (w / 2 - 0.0165), yy, -0.012])));
    }
    for (const u of [-0.4, -0.3, 0.3, 0.4]) {
      const band = new THREE.TorusGeometry(h / 2 + 0.002, 0.006, 6, 24, PI);
      B.add('brass', band, 0xb98f3c, mm(M, M4([u * w, 0, d / 2 - 0.02], [0, -PI / 2, -PI / 2], [0.52, 1, 1])));
    }
    B.add('brass', Gbox(w * 0.34, h * 0.36, 0.006, 0.002), 0x8a6a2a, mm(M, M4([0, 0, d / 2 + h * 0.25 - 0.019])));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add('brass', Gbox(0.07, 0.008, 0.07, 0.003), 0xa8823a, mm(M, M4([sx * (w / 2 - 0.04), h / 2 + 0.0012, sz * (d / 2 - 0.05)])));
    y += h;
  }
  // reading spectacles left on top
  const S = M4([base.x + 0.04, base.y + y + 0.012, base.z + 0.07], [0, -0.35, 0]);
  for (const s of [-1, 1]) {
    B.add('brass', Gtorus(0.105, 0.0075, 8, 48), 0xe0b45a, mm(S, M4([s * 0.13, 0, 0], [PI / 2, 0, 0], [1, 0.82, 1])));
    B.add('brass', Gtube([V3(s * 0.232, 0.004, 0), V3(s * 0.28, 0.012, -0.05), V3(s * 0.17, 0.014, -0.22), V3(s * 0.02 + s * 0.04, 0.004, -0.27)], 0.0065, 24, 6), 0xd5a852, S);
  }
  B.add('brass', Gtorus(0.03, 0.0065, 6, 20, PI), 0xe0b45a, mm(S, M4([0, 0.002, 0.012], [-0.4, 0, 0])));
}

// ── pine sprig, cones, cinnamon and dried orange ─────────────────────────────
function pineCone(B, M, s, seed) {
  const rnd = mulberry32(seed);
  B.add('cone', Gblob(0.45 * s, 0.82 * s, 0.45 * s, { detail: 2, noise: 0.1 }), 0x2e1a0c, M);
  const scale = (() => {
    const g = Gsurf((u, v, o) => {
      const w = Math.sin(PI * Math.min(1, v * 0.82 + 0.1)) * 0.5 * (1 - Math.pow(v, 5) * 0.6);
      const a = (u - 0.5) * 2;
      o.set(a * w, (1 - a * a) * 0.13 * v + Math.pow(v, 4) * 0.2, v);
    }, 6, 6, false);
    return g;
  })();
  const under = scale.clone(); under.translate(0, -0.1, 0);
  const idx = under.index.array.slice(); for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
  under.setIndex(new THREE.BufferAttribute(idx, 1)); under.computeVertexNormals();
  const N = 96;
  for (let i = 0; i < N; i++) {
    const h = (i + 0.5) / N;
    const a = i * 2.399963;
    const prof = Math.sin(PI * Math.pow(h, 0.72) * 0.94 + 0.06);
    const y = (h - 0.48) * 1.7 * s;
    const r = 0.34 * s * prof;
    const len = s * (0.2 + 0.44 * prof) * (0.9 + rnd() * 0.2);
    const tilt = lerp(0.34, -0.75, h) + (rnd() - 0.5) * 0.12;
    const T = mm(M, mm(M4([Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]), M4([0, 0, 0], [tilt, 0, 0], [len * 0.92, len, len])));
    for (const src of [scale, under]) {
      const g = src.clone();
      paintBy(g, (c, px, py, pz) => { c.set(0x3a200e).lerp(COL(0xa8764a), Math.pow(clamp(pz, 0, 1), 2.6)); });
      B.add('cone', g, null, T);
    }
  }
}
function pineSprig(B, from, to, seed) {
  const rnd = mulberry32(seed);
  const mid = V3().lerpVectors(from, to, 0.5).add(V3(0, 0.07, 0));
  const main = [from, mid, to];
  const curve = new THREE.CatmullRomCurve3(main);
  B.add('darkwood', Gtube(main, (u) => 0.02 - u * 0.012, 24, 7), 0x4a3018, null);
  const needle = (p, dir, len) => {
    const tip = p.clone().addScaledVector(dir, len);
    B.add('needles', Gcyl(0.0012, 0.0042, len, 4, true), rnd() < 0.5 ? 0x24502f : 0x356a3a, M4Between(p, tip), 0.2);
  };
  const along = (cv, n, len) => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const p = cv.getPointAt(u), t = cv.getTangentAt(u);
      const side = V3().crossVectors(t, V3(0, 1, 0)).normalize();
      const upv = V3().crossVectors(side, t).normalize();
      const a = i * 2.4 + rnd();
      const dir = V3().copy(t).multiplyScalar(0.75).addScaledVector(side, Math.cos(a)).addScaledVector(upv, Math.sin(a) * 0.6 + 0.22).normalize();
      if (p.y + dir.y * len < SILL + 0.012) dir.y = Math.abs(dir.y) * 0.2;
      dir.normalize();
      needle(p, dir, len * (0.7 + rnd() * 0.5));
    }
  };
  along(curve, 150, 0.15);
  for (let k = 0; k < 5; k++) {
    const u = 0.18 + k * 0.16;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const side = V3().crossVectors(t, V3(0, 1, 0)).normalize().multiplyScalar(k % 2 ? 1 : -1);
    const end = p.clone().addScaledVector(t, 0.2).addScaledVector(side, 0.17 + rnd() * 0.1); end.y = SILL + 0.045 + rnd() * 0.06;
    const m = V3().lerpVectors(p, end, 0.5).add(V3(0, 0.035, 0));
    B.add('darkwood', Gtube([p, m, end], 0.0085, 12, 5), 0x4a3018, null);
    along(new THREE.CatmullRomCurve3([p, m, end]), 70, 0.12);
  }
}
function buildSillDecor(scene, B) {
  reseed(3300);
  pineSprig(B, V3(1.14, SILL + 0.06, 1.74), V3(0.14, SILL + 0.07, 1.56), 61);
  pineSprig(B, V3(1.18, SILL + 0.05, 1.7), V3(0.8, SILL + 0.07, 1.28), 62);
  pineCone(B, M4([0.76, SILL + 0.118, 1.68], [0.14, 0.5, PI / 2 - 0.12]), 0.195, 5);
  pineCone(B, M4([1.04, SILL + 0.112, 1.46], [PI / 2 - 0.15, 0, -0.9]), 0.175, 9);
  pineCone(B, M4([-0.56, SILL + 0.19, 1.78], [0.1, 1.2, 0.2]), 0.13, 13);
  pineCone(B, M4([-1.34, SILL + 0.17, -0.36], [0.05, 0.2, -0.06]), 0.17, 17);
  for (const [x, y, z] of [[0.56, 0.05, 1.77], [0.5, 0.045, 1.84], [0.61, 0.045, 1.86], [0.47, 0.045, 1.75]]) B.add('gloss', Gsph(0.044, 18, 14), 0x9c0a10, M4([x, SILL + y, z]));
  // cinnamon sticks tied with twine
  for (let k = 0; k < 3; k++) {
    const M = M4([1.62, SILL + 0.035 + (k === 2 ? 0.055 : 0), 1.35 + (k === 2 ? 0.03 : k * 0.064)], [0, 0.55 + k * 0.05, PI / 2]);
    B.add('darkwood', Gcyl(0.032, 0.032, 0.5, 16, true), 0x8a4a1e, M, 0.15);
    for (const s of [-1, 1]) for (const r of [0.027, 0.017, 0.008]) B.add('darkwood', Gtorus(r, 0.0045, 6, 20, 5.2), 0x9a5a28, mm(M, M4([0, s * 0.25, 0], [PI / 2, 0, r * 90])));
  }
  B.add('matte', Gtorus(0.075, 0.007, 6, 28), 0xc4a86c, M4([1.62, SILL + 0.062, 1.41], [0, 0.55 + PI / 2, 0], [1, 0.9, 1]));
  const orange = canvasTex(256, 256, (g) => {
    g.fillStyle = '#b8560c'; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
    g.fillStyle = '#f2c27a'; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.fill();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      const gr = g.createRadialGradient(128, 128, 14, 128, 128, 104); gr.addColorStop(0, '#d07a16'); gr.addColorStop(1, '#f29a26');
      g.fillStyle = gr; g.beginPath(); g.moveTo(128 + Math.cos(a + 0.31) * 16, 128 + Math.sin(a + 0.31) * 16); g.arc(128, 128, 103, a + 0.05, a + TAU / 10 - 0.05); g.closePath(); g.fill();
    }
    const rnd = mulberry32(3);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,214,130,${rnd() * 0.5})`; const a = rnd() * TAU, r = 18 + rnd() * 84; g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 5, 1.7, a, 0, TAU); g.fill(); }
  });
  const om = new THREE.MeshStandardMaterial({ map: orange, roughness: 0.55, emissive: 0xffffff, emissiveMap: orange, emissiveIntensity: 0.035 });
  for (const [x, y, z, rx, ry] of [[0.86, 0.17, 1.9, -0.18, 0.2], [1.38, 0.03, 1.78, -PI / 2 + 0.12, 0]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.025, 48), om);
    m.position.set(x, SILL + y, z); m.rotation.set(rx + PI / 2, ry, 0); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }
}

// ── fairy lights: along the window and drooping below the sill ────────────────
function buildFairyLights(B) {
  const strand = (pts, spacing, intensity, size, colors) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const len = curve.getLength(), n = Math.round(len / spacing);
    B.add('iron', Gtube(pts, 0.006, Math.min(260, n * 6), 4), 0x0c1410, null);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const q = p.clone().add(V3((hash3(i, 5, 1) - 0.5) * 0.05, -0.045 - hash3(i, 2, 9) * 0.05, (hash3(i, 7, 4) - 0.5) * 0.05));
      const c = colors[i % colors.length];
      B.add('iron', Gcyl(0.01, 0.01, 0.035, 6), 0x101c14, M4([q.x, q.y + 0.025, q.z]));
      addBokeh(q, c, intensity * (0.7 + 0.6 * hash3(i, 3, 3)), size, 0.32, 2.2);
    }
  };
  const warm = [0xffb45a, 0xffa63c, 0xffc47a];
  const Z = WIN_Z + 0.22;
  const swag = (a, b, drop) => [0, 0.25, 0.5, 0.75, 1].map((u) => V3().lerpVectors(a, b, u).add(V3(0, -drop * 4 * u * (1 - u), 0)));
  strand(swag(atZ(-0.06, 0.205, Z), atZ(0.36, 0.215, Z), 0.3), 0.2, 3.6, 0.018, warm);
  strand(swag(atZ(0.36, 0.215, Z), atZ(0.72, 0.2, Z), 0.26), 0.2, 3.2, 0.018, warm);
  strand(swag(atZ(0.72, 0.2, Z), atZ(1.08, 0.225, Z), 0.28), 0.2, 3.6, 0.018, warm);
  strand([atZ(0.035, 0.23, Z), atZ(0.075, 0.32, Z), atZ(0.025, 0.42, Z), atZ(0.07, 0.5, Z), atZ(0.04, 0.575, Z)], 0.21, 2.8, 0.017, warm);
  strand([atZ(0.965, 0.24, Z), atZ(0.935, 0.33, Z), atZ(0.985, 0.41, Z), atZ(0.94, 0.48, Z)], 0.21, 2.8, 0.017, warm);
  // below the sill, close to the lens: big soft discs
  const y0 = SILL - 0.115;
  strand([V3(-2.5, y0, 2.19), V3(-1.75, y0 - 0.3, 2.26), V3(-1.0, y0 - 0.02, 2.2), V3(-0.28, y0 - 0.34, 2.28), V3(0.44, y0 - 0.05, 2.2), V3(1.15, y0 - 0.31, 2.26), V3(1.85, y0 - 0.02, 2.2), V3(2.55, y0 - 0.27, 2.23)], 0.17, 3.4, 0.018, [0xffae50, 0xffa032, 0xffbe70, 0xff8a2a]);
}
