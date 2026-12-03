// ===================== SKY: golden-hour gradient, dipped horizon over a cloud sea, orbital ring, station, moon =====================
const HORIZON_DIP = -11.5 * DEG;
const MOON_DIR = new THREE.Vector3(-0.5, -0.045, -0.86).normalize();
// the orbital ring seen from inside its plane's offset: a small circle on the sky (centre below the horizon)
const RING_N = new THREE.Vector3(Math.sin(-24 * DEG) * Math.cos(-38 * DEG), Math.sin(-38 * DEG), -Math.cos(-24 * DEG) * Math.cos(-38 * DEG)).normalize();
const RING_COS = Math.cos(44 * DEG);
const STATION_DIR = (() => {
  const U = new THREE.Vector3().crossVectors(RING_N, new THREE.Vector3(0, 1, 0)).normalize(), V = new THREE.Vector3().crossVectors(U, RING_N).normalize();
  let best = null, bd = 1e9;
  for (let k = 0; k < 720; k++) {
    const p = k / 720 * TAU, d = RING_N.clone().multiplyScalar(RING_COS).addScaledVector(U, Math.sin(44 * DEG) * Math.cos(p)).addScaledVector(V, Math.sin(44 * DEG) * Math.sin(p));
    const az = Math.atan2(d.x, -d.z) / DEG;
    if (d.y > -0.02 && Math.abs(az + 36) < bd) { bd = Math.abs(az + 36); best = d; }
  }
  return best.normalize();
})();
const skyUniforms = {
  uSun: { value: SUN_DIR }, uMoon: { value: MOON_DIR }, uRingN: { value: RING_N }, uStation: { value: STATION_DIR },
  uDip: { value: Math.sin(HORIZON_DIP) }, uTime: U_TIME, uEnv: { value: 0 }, uRingCos: { value: RING_COS },
};
const SKY_FRAG = `
  uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uRingN; uniform vec3 uStation; uniform float uDip; uniform float uTime; uniform float uEnv; uniform float uRingCos;
  varying vec3 vDir;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
  void main(){
    vec3 d = normalize(vDir);
    float e = d.y - uDip;                       // height above the dipped horizon
    float sunA = max(dot(d, uSun), 0.0);
    float az = atan(d.x, -d.z);
    vec3 zen = vec3(0.075, 0.20, 0.56), mid = vec3(0.30, 0.50, 0.88), hor = vec3(1.0, 0.64, 0.40), gold = vec3(1.0, 0.70, 0.30);
    vec3 col;
    if (e >= 0.0) {
      col = mix(hor, mid, smoothstep(0.0, 0.13, e));
      col = mix(col, zen, smoothstep(0.10, 0.42, e));
      col = mix(col, vec3(1.0, 0.55, 0.52), 0.25 * smoothstep(0.09, 0.0, e) * (1.0 - sunA));  // rosy belt
      col += gold * pow(sunA, 5.0) * 0.9 * (1.0 - smoothstep(0.0, 0.35, e));
      col += vec3(1.0, 0.85, 0.6) * pow(sunA, 900.0) * 30.0 + vec3(1.0, 0.75, 0.45) * pow(sunA, 60.0) * 0.8;
      // orbital ring: thin sunlit band on a great circle, faint and segmented
      float rd = dot(d, uRingN) - uRingCos;
      float band = smoothstep(0.011, 0.004, abs(rd + 0.0015)) * 0.5 + smoothstep(0.0042, 0.0016, abs(rd)) * 0.5;
      float gap = smoothstep(0.0009, 0.0002, abs(rd - 0.0024));
      float along = atan(dot(d, cross(uRingN, uStation)), dot(d, uStation));
      float seg = 0.8 + 0.2 * step(0.5, fract(along * 90.0));
      float lit = 0.6 + 0.4 * smoothstep(-0.2, 0.6, dot(normalize(d - uRingN * dot(d, uRingN)), uSun));
      float fadeH = smoothstep(0.0, 0.06, e) * (1.0 - smoothstep(0.25, 0.5, e) * 0.5);
      col = mix(col, vec3(1.0, 0.94, 0.84) * lit, band * 0.55 * seg * (1.0 - gap * 0.8) * fadeH);
      // space station on the ring: bright sunlit hub with solar wings
      float sd = acos(clamp(dot(d, uStation), -1.0, 1.0));
      col += vec3(1.0, 0.9, 0.7) * (smoothstep(0.006, 0.0, sd) * 3.0 + smoothstep(0.03, 0.0, sd) * 0.35) * fadeH;
      vec3 sx = normalize(cross(uRingN, uStation));
      float wing = smoothstep(0.0016, 0.0, abs(dot(d - uStation, normalize(uStation - uRingN * uRingCos)))) * smoothstep(0.016, 0.004, abs(dot(d - uStation, sx)));
      col += vec3(0.7, 0.85, 1.0) * wing * 1.2 * fadeH;
      // pale daytime moon
      float md = acos(clamp(dot(d, uMoon), -1.0, 1.0));
      float disc = smoothstep(0.03, 0.027, md);
      vec2 mp = vec2(dot(d, normalize(cross(uMoon, vec3(0,1,0)))), d.y - uMoon.y) * 60.0;
      float crater = 0.82 + 0.18 * fbm(mp * 1.5);
      float phase = smoothstep(-0.2, 0.5, dot(normalize(d - uMoon * dot(d, uMoon) + uSun * 0.02), uSun) + 0.3);
      col = mix(col, vec3(0.98, 0.96, 0.94) * crater * (0.8 + 0.3 * phase), disc * 0.42);
      // high wispy cirrus
      vec2 cp = vec2(az * 2.2, e * 9.0);
      float ci = smoothstep(0.55, 0.9, fbm(cp * vec2(3.0, 6.0) + vec2(uTime / 16.0 * 0.0, 0.0)));
      col = mix(col, vec3(1.0, 0.86, 0.78), ci * 0.22 * smoothstep(0.02, 0.12, e) * (1.0 - smoothstep(0.25, 0.5, e)));
    } else {
      // cloud sea far below, lit gold from the low sun, lavender in the hollows
      float k = -e;
      vec2 p = d.xz / max(k, 0.012) * 0.9;
      float T = uTime / 16.0 * 6.2831853;
      vec2 drift = vec2(cos(T), sin(T)) * 0.35;
      float c = fbm(p * 0.8 + drift + 3.0);
      float c2 = fbm(p * 2.6 - drift * 2.0);
      float tops = smoothstep(0.35, 0.75, c * 0.75 + c2 * 0.35);
      vec3 low = vec3(0.40, 0.40, 0.66), lit = vec3(1.05, 0.80, 0.62), haze = vec3(1.0, 0.66, 0.50);
      col = mix(low, lit, tops);
      col += gold * pow(sunA, 4.0) * 0.5 * tops;
      col = mix(col, haze, exp(-k * 7.0));
      col = mix(col, vec3(0.50, 0.50, 0.75), smoothstep(0.35, 0.9, k) * 0.5);
      if (uEnv > 0.5) col *= 0.42;
    }
    gl_FragColor = vec4(col, 1.0);
  }`;
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: SKY_FRAG,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(10000, 64, 32), skyMat);
sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noAO = true;
scene.add(sky);
onFrame(() => sky.position.copy(camera.position));
// environment for reflections (gold, glass, ceramic, water)
{
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), skyMat);
  envScene.add(envSky);
  const pm = new THREE.PMREMGenerator(renderer);
  skyUniforms.uEnv.value = 1;
  const rt = pm.fromScene(envScene, 0.0, 1, 500);
  skyUniforms.uEnv.value = 0;
  scene.environment = rt.texture;
  scene.environmentIntensity = 0.42;
  pm.dispose();
}
HAZE.setRGB(0.96, 0.66, 0.48);
scene.fog.color.copy(HAZE);
onFrame(() => SUN_VIEW.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse));

// ===================== voxel clouds =====================
const CLOUDS = [];
{
  const gb = new GB();
  const cubes = [];
  const cloud = (cx, cy, cz, s, seed) => {
    const r = mulberry32(seed);
    const n = 46 + Math.floor(r() * 20);
    const parts = [];
    const puffs = [];
    for (let k = 0; k < 4; k++) puffs.push([(k - 1.5) * s * 1.25 + (r() - 0.5) * s * 0.6, (r() - 0.5) * s * 0.8, s * (0.9 + r() * 0.7) * (k === 1 || k === 2 ? 1.3 : 0.9)]);
    for (let i = 0; i < n; i++) {
      const P = puffs[i % puffs.length];
      const a = r() * TAU, u = r() * 2 - 1, rr = Math.cbrt(r()) * P[2] * 0.85;
      const px = P[0] + Math.cos(a) * Math.sqrt(1 - u * u) * rr * 1.1, pz = P[1] + Math.sin(a) * Math.sqrt(1 - u * u) * rr * 0.75;
      const py = Math.max(0, u) * rr * 0.9 + (P[2] - s) * 0.6;
      const sz = Math.max(1, Math.round(s * (0.6 + 0.45 * (1 - rr / (P[2] * 0.85)))));
      parts.push([Math.round(px), Math.round(py + sz * 0.5), Math.round(pz), sz]);
    }
    return { cx, cy, cz, parts, ph: r(), amp: 3 + r() * 5 };
  };
  const spots = [[-250, 70, -80, 6], [230, 85, -110, 7], [-120, 120, -220, 9], [120, 128, -240, 8], [-300, -40, 60, 7], [290, -30, 30, 6],
    [-60, -95, 120, 6], [90, -110, 110, 7], [0, 150, -300, 10], [-210, 140, -260, 9], [260, 30, 120, 5], [-280, 20, 140, 5], [180, -70, -40, 6], [-170, -80, -60, 6]];
  spots.forEach(([x, y, z, s], i) => CLOUDS.push(cloud(x, y, z, s, 500 + i)));
  const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf8, roughness: 1, emissive: 0xffd2c0, emissiveIntensity: 0.07 });
  let total = 0; for (const c of CLOUDS) total += c.parts.length;
  const im = makeInst(cubeGeo, cloudMat, total, { cast: false });
  onFrame(t => {
    let k = 0;
    for (const c of CLOUDS) {
      const ox = c.amp * osc(t, 1, c.ph), oz = c.amp * 0.4 * osc(t, 1, c.ph + 0.25);
      for (const [px, py, pz, s] of c.parts) { _d.position.set(c.cx + px + ox, c.cy + py, c.cz + pz + oz); _d.rotation.set(0, 0, 0); _d.scale.set(s, s, s); _d.updateMatrix(); im.setMatrixAt(k++, _d.matrix); }
    }
    im.instanceMatrix.needsUpdate = true;
  });
}
