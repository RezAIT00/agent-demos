/* the world: sets the light for a moment in time, poses every part, and exposes the frame */
const World = (() => {
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

  async function create(core, story, { samples = 24, progress = () => {}, width, height } = {}) {
    const { THREE, renderer, model } = core;
    const W = width || renderer.domElement.width, H = height || renderer.domElement.height;
    const dir = Director.create(THREE, story, model);
    dir.peel = Peel.create(THREE, dir);
    const K = dir.K;
    const shared = Shade.uniforms(THREE);
    shared.uDawnAmt = { value: 0 };
    const sheets = Sheets.create(core, dir, shared); await U.yieldFrame();
    const tree = Tree.create(core, dir, shared);
    const letters = Letters.create(core, dir, shared, tree); await U.yieldFrame();
    const pixels = Pixels.create(core, dir, shared, sheets);
    const creatures = Creatures.create(core, dir, shared, sheets); await U.yieldFrame();
    const extras = Extras.create(core, dir, shared, sheets, story);
    const gridPart = model.parts.find(p => p.kind === 'grid');
    const sky = Sky.create(THREE, shared, gridPart ? gridPart.step : 56);
    const post = Post.create(core, W, H);
    sheets.res.value.set(W, H);
    sheets.behind.value = post.behind.texture;
    sky.waterU.uRefl.value = post.refl.texture;
    sky.waterU.uRes.value.set(W, H);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, V.w / V.h, 24, 90000);
    const mirror = new THREE.PerspectiveCamera(30, V.w / V.h, 24, 90000);
    mirror.matrixAutoUpdate = false; mirror.matrixWorldAutoUpdate = false;
    const solid = [sky.water, creatures.moons, tree.mesh, ...letters.meshes, creatures.tubes];
    const clear = [sheets.towers, sheets.slabs, sheets.sprites, sheets.underside, sheets.frame, creatures.skins, pixels.mesh, ...extras.meshes];
    for (const m of clear) m.layers.set(1);
    for (const m of [...solid, ...clear]) scene.add(m);

    /* ---------- light at time t ---------- */
    const v3 = h => new THREE.Vector3(...U.hexLin(h));
    const night = { zen: v3('#04041a'), mid: v3('#0b0a28'), hor: v3('#1d174e'), below: v3('#030309') };
    const dawn = { zen: v3('#0b0930'), mid: v3('#31207e'), hor: v3('#e8685c'), below: v3('#150c2e') };
    const deep = { zen: v3('#030313'), mid: v3('#070628'), hor: v3('#09072c'), below: v3('#05041c') };
    const sun = v3('#ffb26a'), fogMix = new THREE.Vector3();
    const aur = [v3('#10b9a6'), v3('#8b5cf6'), v3('#f45ba0')];
    const curColor = v3('#ffbf52');
    const tmpCam = new THREE.PerspectiveCamera(30, V.w / V.h, 24, 90000);
    const curPos = new THREE.Vector3(), tmp = new THREE.Vector3();

    function light(t) {
      const st = dir.at(t);
      const d = st.dawn;
      shared.uZenith.value.lerpVectors(night.zen, dawn.zen, d);
      shared.uMid.value.lerpVectors(night.mid, dawn.mid, d);
      shared.uHorizon.value.lerpVectors(night.hor, dawn.hor, d);
      shared.uBelow.value.lerpVectors(night.below, dawn.below, d);
      // the flower opens against deep space: the sky steps back so that every part can shine
      shared.uZenith.value.lerp(deep.zen, st.night);
      shared.uMid.value.lerp(deep.mid, st.night);
      shared.uHorizon.value.lerp(deep.hor, st.night);
      shared.uBelow.value.lerp(deep.below, st.night);
      shared.uStars.value = st.stars;
      shared.uSunDir.value.set(0.2, U.lerp(-0.05, 0.036, U.smooth(K.tOut + 2, K.tWorld + 9, t)), -1).normalize();
      shared.uSunColor.value.copy(sun).multiplyScalar((0.05 + 0.85 * d) * (1 - 0.96 * st.night));
      shared.uFogColor.value.copy(fogMix.lerpVectors(shared.uMid.value, shared.uHorizon.value, 0.35));
      shared.uAurA.value.copy(aur[0]); shared.uAurB.value.copy(aur[1]); shared.uAurC.value.copy(aur[2]);
      shared.uSkyMix.value = st.space;
      shared.uAurora.value = st.aurora * (1 - 0.4 * d) * (1 - 0.93 * st.night);
      shared.uTime.value = t;
      shared.uLit.value = st.lit;
      shared.uFog.value = st.fog;
      shared.uDawnAmt.value = d;

      tmpCam.position.copy(st.eye); tmpCam.fov = st.fov; tmpCam.lookAt(st.look); tmpCam.updateMatrixWorld();
      const c = story.cursorAt(t), lag = story.cursorAt(t - 0.45);
      extras.onRay(tmpCam, c.x, c.y, st.focus * 0.9, curPos);
      st.curPos = curPos;
      st.curLean = lag.present ? [U.clamp(lag.x / (V.w / 2) - 1, -1, 1), U.clamp(1 - lag.y / (V.h / 2), -1, 1)] : [0, 0];
      st.cursorGlow = lag.present ? story.at(story.trace.att, t, 3, 2) * st.world : 0;
      shared.uCurPos.value.copy(curPos);
      shared.uCurColor.value.copy(curColor);
      shared.uCurI.value = (c.present ? 1.15 : 0) * st.lit;
      shared.uHalo.value = st.night * 0.6;
      shared.uHaloDir.value.set(...dir.BLOOM).sub(st.eye).normalize();
      shared.uCamPos.value.copy(st.eye);
      sky.waterU.uGround.value = st.ground;
      sky.water.visible = st.ground > 0.001;
      return st;
    }

    function pose(t, st) {
      letters.visible(t);
      sheets.update(t, st);
      tree.update(t, st);
      if (t > K.tIn + 1.9) letters.update(t, st);
      creatures.update(t, st);
      pixels.update(t, st, H / (2 * Math.tan(st.fov * Math.PI / 360)));
      sheets.footprints(sky.waterU.uTowers.value);
    }

    function aim(st, jitterX, jitterY, ax, ay) {
      camera.position.copy(st.eye);
      camera.fov = st.fov;
      camera.lookAt(st.look);
      camera.updateMatrixWorld();
      if (st.aperture > 0.01 && (ax || ay)) {
        // move the eye across the aperture while the focal point stays put
        tmp.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(st.focus).add(st.eye);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        camera.position.addScaledVector(right, ax * st.aperture).addScaledVector(up, ay * st.aperture);
        camera.lookAt(tmp);
      }
      camera.setViewOffset(W, H, jitterX, jitterY, W, H);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }

    const invVP = new THREE.Matrix4(), vp = new THREE.Matrix4(), R = new THREE.Matrix4();
    const invert = cam => invVP.copy(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).invert();

    function drawReflection(st) {
      const g = dir.GROUND - 5;
      R.set(1, 0, 0, 0, 0, -1, 0, 2 * g, 0, 0, 1, 0, 0, 0, 0, 1);
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      mirror.matrixWorld.multiplyMatrices(R, camera.matrixWorld);
      mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert();
      const eye = shared.uCamPos.value;
      eye.y = 2 * g - eye.y;
      invert(mirror);
      sky.aurora(renderer, invVP, true);
      sky.draw(renderer, invVP, post.refl, true);
      post.grabBehind(post.refl);
      sheets.view.value.copy(mirror.matrixWorldInverse);
      const hidden = [sky.water, sheets.slabs, sheets.sprites, sheets.underside, sheets.frame, pixels.mesh, ...extras.meshes].map(m => [m, m.visible]);
      hidden.forEach(([m]) => m.visible = false);
      renderer.setRenderTarget(post.refl);
      renderer.clearDepth();
      mirror.layers.set(0); renderer.render(scene, mirror);
      mirror.layers.set(1); renderer.render(scene, mirror);
      hidden.forEach(([m, was]) => m.visible = was);
      eye.copy(st.eye);
    }

    function drawScene(st) {
      sheets.view.value.copy(camera.matrixWorldInverse);
      invert(camera);
      sky.draw(renderer, invVP, post.sub, false);
      renderer.setRenderTarget(post.sub);
      renderer.clearDepth();
      camera.layers.set(0);
      renderer.render(scene, camera);
      post.grabBehind(post.sub);
      renderer.setRenderTarget(post.sub);
      camera.layers.set(1);
      renderer.render(scene, camera);
    }

    // sample pattern: shuffled times, jittered pixel, a disc of aperture
    function pattern(n) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const j = (i * 7 + 3) % n;
        const r = Math.sqrt((j + 0.5) / n), a = j * 2.39996323;
        out.push({ time: (i + 0.5) / n - 0.5, jx: n > 1 ? halton(i + 1, 2) - 0.5 : 0, jy: n > 1 ? halton(i + 1, 3) - 0.5 : 0, ax: n > 1 ? r * Math.cos(a) : 0, ay: n > 1 ? r * Math.sin(a) : 0 });
      }
      return out;
    }
    let pat = pattern(samples);
    const sunScreen = new THREE.Vector2();
    const sunColorNow = new THREE.Vector3();

    function frame(t, { target = null, flatMix = 0, flatFrame = null, shutter = 1 / 120 } = {}) {
      const n = pat.length;
      if (flatMix > 0 && flatFrame) flatFrame(Math.min(t, 30.5), post.flat);
      if (flatMix >= 1) { flatFrame(t, target); return; }

      // once per frame: aurora and the reflection in the water
      let st = light(t);
      pose(t, st);
      aim(st, 0, 0, 0, 0);
      extras.update(t, st, camera);
      invert(camera);
      sky.aurora(renderer, invVP, false);
      if (st.ground > 0.001) drawReflection(st);
      else { sky.aurora(renderer, invVP, true); }

      sky.waterU.uDither.value = n > 1 ? 1 : 0;
      post.begin();
      for (let i = 0; i < n; i++) {
        const s = pat[i];
        const ts = t + s.time * shutter;
        st = light(ts);
        pose(ts, st);
        aim(st, s.jx, s.jy, s.ax, s.ay);
        extras.update(ts, st, camera);
        sky.waterU.uSample.value = i;
        sky.water.material.depthWrite = n > 1 || st.ground > 0.999;
        drawScene(st);
        post.accumulate(1 / n);
        // wait for the GPU after every sub-frame, so no single submission can come near the driver's 2 s limit
        if (n > 1) renderer.getContext().finish();
      }
      st = light(t);
      aim(st, 0, 0, 0, 0);
      tmp.copy(shared.uSunDir.value).multiplyScalar(50000).add(st.eye).project(camera);
      sunScreen.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5);
      const facing = shared.uSunDir.value.dot(tmp.set(0, 0, -1).applyQuaternion(camera.quaternion));
      sunColorNow.copy(shared.uSunColor.value);
      post.finish({ uFlatMix: flatMix, uGlow: st.glow, uCine: st.cine, uExposure: st.exposure, uShafts: facing > 0.3 ? st.shafts : 0, uFrame: Math.round(t * 60), uSun: sunScreen, uSunColor: sunColorNow }, target);
    }

    // the film: flat page, a dissolve into depth, the world, and the dissolve home
    function render(t, { flatFrame }) {
      if (t < K.x0) { flatFrame(t, null); return; }
      if (t >= K.back1) { flatFrame(Math.max(t, 31), null); return; }
      const flatMix = t < K.x1 ? 1 - U.smooth(K.x0, K.x1, t) : t > K.back0 ? U.smooth(K.back0, K.back1, t) : 0;
      const ff = t > 31 ? (_, target) => flatFrame(Math.max(t, 31), target) : flatFrame;
      frame(t, { flatMix, flatFrame: ff });
    }

    progress(0.7);
    // the flock and the pollen live once, ahead of time, so any moment can be revisited
    let cacheT = null, cacheState = null;
    const pageV = new THREE.Vector3(), cached = { matrix: new THREE.Matrix4(), spread: 0, roll: 0, rollFront: 0 };
    await letters.simulate(story.cursorAt, (i, t, out) => {
      if (t !== cacheT) { cacheT = t; const s = dir.at(t); cached.t = t; cached.matrix.copy(s.matrix); cached.spread = s.spread; cached.roll = s.roll; cached.rollFront = s.rollFront; }
      letters.pageLocal(i, cached, pageV);
      out[0] = pageV.x; out[1] = pageV.y; out[2] = pageV.z;
    });
    progress(0.85);
    await pixels.simulate();
    progress(1);

    return { render, frame, dir, post, sheets, tree, letters, pixels, creatures, extras, sky, scene, camera, setSamples: n => { pat = pattern(n); } };
  }
  return { create };
})();
