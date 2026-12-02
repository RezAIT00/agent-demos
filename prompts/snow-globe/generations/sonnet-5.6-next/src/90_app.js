// ═══════════════════════════════════════════════════════════════════════════
//  Application: scenes, lights, interactive toy, and window.renderAt(t)
// ═══════════════════════════════════════════════════════════════════════════
const PARAMS = new URLSearchParams(location.search);
const CAPTURE = PARAMS.has('capture');

// softer, rotated Vogel-disk filtering for every PCF-soft shadow
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/,
  `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      float phi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
      shadow = 0.0;
      for ( int vi = 0; vi < 16; vi ++ ) {
        float rr = sqrt( ( float( vi ) + 0.5 ) / 16.0 ) * max( shadowRadius, 1.0 );
        float th = float( vi ) * 2.39996323 + phi;
        shadow += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( th ), sin( th ) ) * rr * texelSize, shadowCoord.z );
      }
      shadow /= 16.0;
    #elif defined( SHADOWMAP_TYPE_VSM )`);

const App = {};
const INVERTED_TILT = 0.46;

function boot() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.sortObjects = true;
  document.body.appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  const env = makeStudioEnv(renderer);

  // ── interior of the globe ──
  const interiorScene = new THREE.Scene();
  const village = buildVillage(env);
  interiorScene.add(village);
  const sim = new SnowSim();
  const flakes = new FlakeRenderer(sim);
  village.add(flakes.mesh);

  const pipeline = new Pipeline(renderer);
  const bubbleMat = makeBubbleMaterial(pipeline.cubeRT.texture);
  bubbleMat.fragmentShader = bubbleMat.fragmentShader.replace('textureCube(uEnv, vec3(-R.x, R.y, R.z))', 'textureCube(uEnv, R)');
  const bubbles = [BUBBLE_R, 0.016, 0.012, 0.0095, 0.008].map((r) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), bubbleMat);
    m.frustumCulled = false; m.renderOrder = 7;
    village.add(m);
    return m;
  });

  const iHemi = new THREE.HemisphereLight(0x4c6cc4, 0x413a58, 0.44);
  const iKey = new THREE.DirectionalLight(0xffdcbc, 0.98);
  iKey.position.set(-0.74, 0.6, 0.42).normalize().multiplyScalar(4);
  iKey.castShadow = true;
  iKey.shadow.mapSize.set(3072, 3072);
  Object.assign(iKey.shadow.camera, { left: -1.12, right: 1.12, top: 1.12, bottom: -1.12, near: 2, far: 6.4 });
  iKey.shadow.bias = -0.00035; iKey.shadow.normalBias = 0.0045; iKey.shadow.radius = 3.6;
  const iMoon = new THREE.DirectionalLight(0x668cff, 1.4);
  iMoon.position.set(0.66, 0.55, -0.52).multiplyScalar(4);
  const iFire = new THREE.DirectionalLight(0xff8434, 0.42);
  iFire.position.set(-0.92, 0.14, 0.34).multiplyScalar(4);
  const iFill = new THREE.DirectionalLight(0xc4d2ff, 0);
  iFill.position.set(-0.2, -0.45, 0.9).normalize().multiplyScalar(4);
  interiorScene.add(iHemi, iKey, iKey.target, iMoon, iMoon.target, iFire, iFire.target, iFill, iFill.target);

  const PL = [
    ['cottageFront', 0xff9a30, 0.052, 0.66], ['cottageSide', 0xff922c, 0.034, 0.54], ['cottageDoor', 0xffa040, 0.012, 0.3], ['chapelDoor', 0xffac50, 0.026, 0.48],
    ['chapelSide', 0xffa444, 0.018, 0.4], ['lantern', 0xff8c24, 0.042, 0.62], ['xmas', 0xffb060, 0.022, 0.44], ['headlamp', 0xffd08c, 0.012, 0.36],
  ].map(([name, color, intensity, dist]) => {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    village.add(l);
    return { name, l, intensity, dist };
  });

  // ── globe base ──
  const baseScene = new THREE.Scene();
  const globeBase = buildGlobeBase(env);
  baseScene.add(globeBase);

  // ── the room ──
  const room = buildRoom(env);
  const roomScene = room.scene;
  // invisible stand-in so the globe shadows the sill
  const proxy = new THREE.Group();
  const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const pm = new THREE.Mesh(Glathe([[0.001, -1.29], [0.97, -1.29], [0.95, -1.2], [0.9, -1.0], [0.88, -0.82], [0.79, -0.65], [0.001, -0.64]], 64), proxyMat);
  pm.castShadow = true; pm.userData.noShadow = true;
  proxy.add(pm);
  roomScene.add(proxy);
  // contact shadow and the warm caustic a ball of water throws on the wood
  const decalU = { uC: { value: new THREE.Vector2() }, uH: { value: 0 }, uF: { value: 1 } };
  const decal = (frag, blending) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 4.5), new THREE.ShaderMaterial({
      uniforms: decalU, transparent: true, depthWrite: false, blending,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec2 uC; uniform float uH, uF; varying vec3 vW;' + frag,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    m.rotation.x = -PI / 2; m.position.set(0, SILL + 0.0035, -0.2);
    m.userData.noShadow = true; m.renderOrder = 2;
    roomScene.add(m);
    return m;
  };
  decal(`void main(){
      vec2 p = (vW.xz - uC) / (1.0 + uH * 0.42);
      float r = length(p * vec2(1.0, 1.06));
      float contact = smoothstep(1.16, 0.9, r) * smoothstep(0.35, 0.0, uH);
      float soft = exp(-pow(max(r - 0.55, 0.0) / 0.62, 2.0));
      float a = clamp(contact * 0.74 + soft * 0.56 / (1.0 + uH * 0.55), 0.0, 0.86);
      if (vW.z > 2.0) discard;
      gl_FragColor = vec4(0.008, 0.004, 0.003, a);
    }`, THREE.NormalBlending);
  decal(`void main(){
      vec2 p = vW.xz - uC - vec2(-0.78, 0.92) * (1.0 + uH * 0.5);
      p = mat2(0.76, 0.65, -0.65, 0.76) * p;
      float k = exp(-pow((length(p * vec2(0.9, 2.2)) - 0.34) / 0.12, 2.0)) * smoothstep(0.25, -0.3, p.y) + 0.4 * exp(-dot(p * vec2(2.0, 4.5), p * vec2(2.0, 4.5)));
      float halo = exp(-pow((length(vW.xz - uC) - 1.18) / 0.26, 2.0));
      vec3 c = vec3(1.0, 0.55, 0.22) * k * 0.34 + vec3(1.0, 0.6, 0.3) * halo * 0.035;
      if (vW.z > 2.0) discard;
      gl_FragColor = vec4(c * uF / (1.0 + uH * 2.6), 1.0);
    }`, THREE.AdditiveBlending);

  // lights shared in spirit by the room and the globe's base
  const addRoomLights = (scene, shadows) => {
    const hemi = new THREE.HemisphereLight(0x2e3a62, 0x40240f, 0.55);
    const moon = new THREE.DirectionalLight(0x6f8fff, 0.78);
    moon.position.set(2.6, 5.4, -7.6);
    const fire = new THREE.DirectionalLight(0xff8230, 1.25);
    fire.position.set(-7.0, 2.4, 3.4);
    const fill = new THREE.DirectionalLight(0xffd4ac, 0.40);
    fill.position.set(3.5, 4.2, 7.5);
    const candle = new THREE.PointLight(0xff9534, 3.4, 9, 1.7);
    candle.position.copy(FLAME).add(V3(-0.03, 0.04, 0.03));
    const glow = new THREE.PointLight(0xffa050, 0.5, 3.6, 1.8);
    glow.position.set(-0.15, -0.55, 1.25);
    if (shadows) {
      for (const [l, size, ext] of [[moon, 2048, 4.6], [fire, 2048, 4.2]]) {
        l.castShadow = true; l.shadow.mapSize.set(size, size);
        Object.assign(l.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 20 });
        l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.radius = l === fire ? 7 : 4;
      }
      candle.castShadow = true; candle.shadow.mapSize.set(768, 768); candle.shadow.bias = -0.004; candle.shadow.radius = 3; candle.shadow.camera.near = 0.12;
    }
    scene.add(hemi, moon, fire, fill, candle, glow);
    return { fire, candle, glow };
  };
  const roomL = addRoomLights(roomScene, true);
  const baseL = addRoomLights(baseScene, false);
  const baseRim = new THREE.DirectionalLight(0x86a4ff, 0.34); baseRim.position.set(4, 2.2, -2.5); baseScene.add(baseRim);

  const camera = new THREE.PerspectiveCamera(26, 9 / 16, 0.5, 90);

  // ── per-frame posing ──
  const globePos = V3(), globeQuat = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4(), camLocal = V3(), tmpV = V3();
  function renderScene(t, focus, live = false) {
    const flick = flickerAt(t);
    for (const g of [village, globeBase, proxy]) { g.position.copy(globePos); g.quaternion.copy(globeQuat); g.updateMatrixWorld(true); }
    globeBase.userData.keySpin.rotation.x = t * 0.85;
    for (const fn of ANIM) fn(t, sim);
    for (const fn of room.anim) fn(t, flick);
    PLACE.lamp.pivot.quaternion.setFromUnitVectors(tmpV.set(0, -1, 0), sim.pend);
    VLIGHTS.lantern.copy(sim.pend).multiplyScalar(0.04).add(PLACE.lamp.pivot.position);
    // bubbles
    bubbles[0].position.copy(sim.bub).multiplyScalar(R_IN - BUBBLE_R * 0.86);
    for (let i = 0; i < 4; i++) bubbles[i + 1].position.copy(sim.micro[i].p);
    // lamps in the village
    const U = flakes.uniforms;
    PL.forEach((p, i) => {
      const v = VLIGHTS[p.name];
      if (v) p.l.position.copy(v);
      const k = p.name.startsWith('cottage') ? flick.window : p.name === 'lantern' ? flick.candle : p.name === 'xmas' ? 1 + 0.12 * Math.sin(t * 3.1) + 0.07 * Math.sin(t * 7.3) : 1;
      p.l.intensity = p.intensity * k;
      tmpV.copy(p.l.position).applyMatrix4(village.matrixWorld);
      U.uPL.value[i].set(tmpV.x, tmpV.y, tmpV.z, p.dist);
      U.uPLc.value[i].copy(p.l.color).multiplyScalar(p.intensity * k * 26);
    });
    // upside down the platform would shade the whole village: let light through from the sides
    const inverted = sstep(0.35, -0.75, tmpV.set(0, 1, 0).applyQuaternion(globeQuat).y);
    iKey.shadow.intensity = 1 - 0.72 * inverted;
    iHemi.intensity = 0.44 + 0.34 * inverted;
    iFill.intensity = 0.62 * inverted;
    MATS.winglow.color.setScalar(2.45 * flick.window);
    MATS.stained.color.setScalar(2.25 * (1 + (flick.window - 1) * 0.5));
    iFire.intensity = 0.42 * flick.fire;
    roomL.fire.intensity = baseL.fire.intensity = 1.2 * flick.fire;
    roomL.candle.intensity = baseL.candle.intensity = 3.9 * flick.candle;
    decalU.uC.value.set(globePos.x, globePos.z);
    decalU.uH.value = Math.max(0, globePos.y);
    decalU.uF.value = flick.candle;
    roomL.glow.position.set(globePos.x - 0.15, globePos.y - 0.55, globePos.z + 1.25);
    baseL.glow.position.copy(roomL.glow.position);

    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    WARP.uWarpCam.value.copy(camera.position);
    WARP.uWarpCtr.value.copy(globePos);
    tmpM.copy(village.matrixWorld).invert();
    camLocal.copy(camera.position).applyMatrix4(tmpM);
    flakes.uniforms.uGlobe.value.copy(village.matrixWorld);
    flakes.uniforms.uViewH.value = pipeline.h;
    flakes.update(camLocal);

    pipeline.render({
      t, camera, focus, roomScene, frostScene: room.frostScene, lens: room.lens, baseScene, interiorScene, center: globePos, quat: globeQuat, flick,
      outSnow: roomScene.userData.outSnow, live,
    });
  }

  // ── deterministic cinematic ──
  let mode = null, cineStep = 0;
  function simTo(t) {
    const target = Math.max(0, Math.round(t / DT));
    if (mode !== 'cine' || target < cineStep) { sim.reset(); cineStep = 0; mode = 'cine'; }
    while (cineStep < target) { cineStep++; sim.step(cineKinematics(cineStep * DT)); }
  }
  function renderCine(t) {
    simTo(t);
    cinePose(t, globePos, globeQuat);
    camera.aspect = pipeline.outW / pipeline.outH;
    const fov = cineCamera(t, camera);
    // keep the 9:16 framing intact when previewed in a wider window
    camera.fov = camera.aspect > 9 / 16 ? 2 * Math.atan(Math.tan(fov * PI / 360) * Math.max(0.86, Math.pow((9 / 16) / camera.aspect, 0.12))) * 180 / PI : fov;
    renderScene(t, cineFocus(t, camera));
  }

  let liveRAF = 0;
  function sizeCanvas(w, h, ss, exact) {
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    pipeline.setSize(w, h, ss, exact);
  }

  window.renderAt = (t) => {
    if (liveRAF) { cancelAnimationFrame(liveRAF); liveRAF = 0; }
    App.liveStopped = true;
    document.getElementById('hint').classList.add('hidden');
    const w = Number(PARAMS.get('w')) || window.innerWidth, h = Number(PARAMS.get('h')) || window.innerHeight;
    sizeCanvas(w, h, Number(PARAMS.get('ss')) || (CAPTURE ? 2 : 1.5), true);
    if (!App.warm) { renderCine(Math.max(0, t)); App.warm = true; }
    renderCine(Math.max(0, t));
    return true;
  };

  // Read the finished frame back and ship it to the encoder. A worker does the upload (the
  // pixel buffer is transferred, not copied) so it overlaps with rendering the next frame;
  // up to three frames are in flight and the receiver reorders them by URL.
  const pool = [], inflight = new Map();
  let uploader = null, jobId = 0;
  const startUploader = () => {
    const src = "onmessage = async (e) => { const { id, url, buf } = e.data; let ok = false; try { ok = (await fetch(url, { method: 'POST', body: new Uint8Array(buf) })).ok; } catch (err) {} postMessage({ id, ok, buf }, [buf]); };";
    uploader = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    uploader.onmessage = (e) => { const job = inflight.get(e.data.id); inflight.delete(e.data.id); pool.push(e.data.buf); e.data.ok ? job.resolve() : job.reject(new Error('frame upload failed')); };
  };
  window.captureFrame = async (t, url) => {
    if (!uploader) startUploader();
    window.renderAt(t);
    const gl = renderer.getContext();
    const w = canvas.width, h = canvas.height;
    let ab = pool.pop();
    if (!ab || ab.byteLength !== w * h * 4) ab = new ArrayBuffer(w * h * 4);
    renderer.setRenderTarget(null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(ab));
    const id = ++jobId, job = {};
    job.done = new Promise((resolve, reject) => Object.assign(job, { resolve, reject }));
    inflight.set(id, job);
    uploader.postMessage({ id, url: new URL(url, location.href).href, buf: ab }, [ab]);
    while (inflight.size >= 3) await inflight.values().next().value.done;
    return [w, h];
  };
  window.captureFlush = async () => { while (inflight.size) await inflight.values().next().value.done; };

  window.gpuInfo = () => {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  };

  App.renderer = renderer; App.sim = sim; App.pipeline = pipeline; App.camera = camera;
  window.App_ = App;
  App.village = village; App.scenes = { roomScene, baseScene, interiorScene };

  // ═════ interactive toy ═════
  const toy = {
    pos: V3(), vel: V3(), quat: new THREE.Quaternion(), qTarget: new THREE.Quaternion(), w: V3(), acc: V3(),
    dragging: false, dragOff: V3(), lastX: 0, lastY: 0, mode: 'turn', flip: null, shakeT: -9, flipped: false,
  };
  const kinLive = { q: new THREE.Quaternion(), a: V3(), w: V3() };
  const lowestPoint = (q) => {
    const e = tmpM.makeRotationFromQuaternion(q).elements;
    return Math.min(-1.0, e[5] * -1.294 - 0.978 * Math.hypot(e[1], e[9]), e[5] * -0.79 - 0.8 * Math.hypot(e[1], e[9]));
  };
  let liveTime = 0;
  function stepToy() {
    liveTime += DT;
    if (toy.flip) {
      const u = clamp((liveTime - toy.flip.t0) / 1.35, 0, 1), s = u * u * u * (u * (u * 6 - 15) + 10);
      toy.qTarget.copy(toy.flip.from).slerp(toy.flip.to, s);
      if (u >= 1) toy.flip = null;
    }
    const goal = V3().copy(toy.dragOff);
    let lift = Math.max(0, -lowestPoint(toy.quat) - 1.294);
    const upness = V3(0, 1, 0).applyQuaternion(toy.quat).y;
    if (toy.dragging) lift += 0.34; else lift += (1 - upness) * 0.5 * 0.55;
    if (toy.flip) lift = Math.max(lift, 0.72 * Math.sin(PI * clamp((liveTime - toy.flip.t0) / 1.35, 0.12, 0.88)));
    goal.y = Math.max(goal.y + lift, lift);
    const st = liveTime - toy.shakeT;
    if (st < 1.9) {
      const e = sstep(0, 0.16, st) * (1 - sstep(1.35, 1.9, st));
      goal.y += e * 0.42; goal.x += e * 0.3 * Math.sin(TAU * 2.7 * st); goal.y += e * 0.2 * Math.sin(TAU * 3.5 * st + 1);
    }
    const K = toy.dragging ? 330 : st < 1.9 ? 520 : 95, C = toy.dragging ? 27 : st < 1.9 ? 30 : 15.5;
    toy.acc.copy(goal).sub(toy.pos).multiplyScalar(K).addScaledVector(toy.vel, -C).clampLength(0, 150);
    toy.vel.addScaledVector(toy.acc, DT);
    toy.pos.addScaledVector(toy.vel, DT);
    if (toy.pos.y < 0) { toy.pos.y = 0; if (toy.vel.y < 0) { toy.acc.y -= toy.vel.y / DT * 0.04; toy.vel.y *= -0.18; } }
    const prev = toy.quat.clone();
    toy.quat.slerp(toy.qTarget, 1 - Math.exp(-DT * (toy.flip ? 26 : 13)));
    const dq = toy.quat.clone().multiply(prev.invert());
    if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
    const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
    const wNew = s > 1e-7 ? V3(dq.x / s, dq.y / s, dq.z / s).multiplyScalar(2 * Math.atan2(s, dq.w) / DT) : V3();
    toy.w.lerp(wNew, 0.35);
    kinLive.q.copy(toy.quat); kinLive.a.copy(toy.acc); kinLive.w.copy(toy.w);
    sim.step(kinLive);
  }
  function resetToy() {
    toy.pos.set(0, 0, 0); toy.vel.set(0, 0, 0); toy.quat.identity(); toy.qTarget.identity(); toy.w.set(0, 0, 0); toy.dragOff.set(0, 0, 0); toy.flip = null; toy.shakeT = -9;
    sim.reset(); mode = 'live'; liveTime = 0;
  }

  const globeScreen = () => {
    const c = V3().copy(toy.pos).project(camera);
    const rect = canvas.getBoundingClientRect();
    const pxPerUnit = rect.height / (2 * camera.position.length() * Math.tan(camera.fov * PI / 360));
    return { x: (c.x * 0.5 + 0.5) * rect.width + rect.left, y: (-c.y * 0.5 + 0.5) * rect.height + rect.top, r: pxPerUnit };
  };
  canvas.addEventListener('pointerdown', (ev) => {
    if (App.liveStopped) return;
    toy.dragging = true; toy.flip = null; toy.lastX = ev.clientX; toy.lastY = ev.clientY;
    toy.mode = ev.button === 2 || ev.shiftKey ? 'move' : 'turn';
    canvas.setPointerCapture(ev.pointerId); canvas.classList.add('dragging');
    document.getElementById('hint').style.opacity = 0.25;
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!toy.dragging) return;
    const g = globeScreen();
    const dx = ev.clientX - toy.lastX, dy = ev.clientY - toy.lastY;
    toy.lastX = ev.clientX; toy.lastY = ev.clientY;
    // the globe follows the hand, so flinging it back and forth shakes it
    toy.dragOff.x = clamp(toy.dragOff.x + (dx / g.r) * 0.85, -1.15, 1.15);
    toy.dragOff.y = clamp(toy.dragOff.y - (dy / g.r) * 0.85, -0.35, 1.0);
    if (toy.mode === 'turn') {
      const qz = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -(dx / g.r) * 1.05);
      const qx = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), (dy / g.r) * 0.8);
      toy.qTarget.premultiply(qz).premultiply(qx).normalize();
    }
  });
  const endDrag = () => {
    if (!toy.dragging) return;
    toy.dragging = false; toy.dragOff.set(0, 0, 0); canvas.classList.remove('dragging');
    document.getElementById('hint').style.opacity = 1;
    // settle onto the base or the dome if it is nearly there
    const up = V3(0, 1, 0).applyQuaternion(toy.qTarget);
    if (Math.abs(up.y) > 0.8) {
      const rest = up.y > 0 ? V3(0, 1, 0) : V3(0, -Math.cos(INVERTED_TILT), Math.sin(INVERTED_TILT));
      const fix = new THREE.Quaternion().setFromUnitVectors(up, rest);
      toy.qTarget.premultiply(fix).normalize();
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (ev) => {
    if (App.liveStopped) return;
    const k = ev.key.toLowerCase();
    if (k === 'f') {
      toy.flipped = V3(0, 1, 0).applyQuaternion(toy.qTarget).y > 0;
      // upside down it rests tipped toward the viewer, so the hanging village stays in sight
      const to = toy.flipped ? new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), INVERTED_TILT).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), PI * 0.9999)) : new THREE.Quaternion();
      toy.flip = { t0: liveTime, from: toy.qTarget.clone(), to };
    } else if (k === 's') toy.shakeT = liveTime;
    else if (k === 'r') resetToy();
  });

  // live camera: the globe stays framed in any window shape
  function liveCamera() {
    const asp = window.innerWidth / window.innerHeight;
    camera.aspect = asp;
    const dist = 12.6;
    const needH = asp < 0.75 ? Math.max(5.5, 3.1 / asp) : 4.35;
    camera.fov = 2 * Math.atan(needH / 2 / dist) * 180 / PI;
    const target = V3(0, asp < 0.75 ? 0.14 : 0.2, 0);
    const el = REF.el;
    camera.position.set(0, Math.sin(el), Math.cos(el)).multiplyScalar(dist).add(target);
    camera.lookAt(target);
  }
  let last = null, acc = 0, quality = Math.min(window.devicePixelRatio || 1, 1.25), slow = 0, frames = 0;
  function liveFrame(now) {
    liveRAF = requestAnimationFrame(liveFrame);
    if (last === null) last = now;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 4) { stepToy(); acc -= DT; n++; }
    if (n === 4) acc = 0;
    const w = Math.round(window.innerWidth * quality), h = Math.round(window.innerHeight * quality);
    sizeCanvas(w, h, 1);
    liveCamera();
    globePos.copy(toy.pos); globeQuat.copy(toy.quat);
    renderScene(liveTime + 2.0, camera.position.distanceTo(tmpV.set(toy.pos.x * 0.3, toy.pos.y * 0.3 + 0.1, 0.55)), true);
    // gently trade resolution for frame rate on slower machines
    slow = slow * 0.95 + dt * 0.05; frames++;
    if (frames > 40 && slow > 0.025 && quality > 0.55) { quality = Math.max(0.55, quality * 0.82); frames = 0; slow = 0.018; }
  }

  if (!CAPTURE) {
    // draw the first live frame (which compiles every shader) while the loading note is still up
    resetToy();
    sizeCanvas(Math.round(window.innerWidth * quality), Math.round(window.innerHeight * quality), 1);
    liveCamera();
    renderScene(2.0, camera.position.distanceTo(tmpV.set(0, 0.1, 0.55)), true);
    renderer.getContext().finish();
    document.getElementById('hint').classList.remove('hidden');
    if (!App.liveStopped) liveRAF = requestAnimationFrame(liveFrame);
  }
  document.getElementById('loading').classList.add('hidden');
  window.snowglobeReady = true;
}

window.snowglobeBoot = new Promise((resolve) => requestAnimationFrame(() => setTimeout(() => {
  const t0 = performance.now();
  boot();
  window.bootMs = Math.round(performance.now() - t0);
  resolve(true);
}, 30)));
