// ============================================================================
// The film: renderAt(t) poses everything and renders exactly one frame, with
// deterministic sub-frame motion blur, lens blur and anti-aliasing.
// ============================================================================
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

const nextTask = (() => {
  const ch = new MessageChannel(), q = [];
  ch.port1.onmessage = () => q.shift()?.();
  return () => new Promise((res) => { q.push(res); ch.port2.postMessage(0); });
})();

// keep each GPU submission short: wait for the card between samples
async function gpuSync(gl) {
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  for (;;) {
    const r = gl.clientWaitSync(s, 0, 0);
    if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED || r === gl.WAIT_FAILED) break;
    await nextTask();
  }
  gl.deleteSync(s);
}

class Overlay {
  constructor(w = 1920, h = 1080) {
    this.cv = document.createElement('canvas');
    this.cv.width = w; this.cv.height = h;
    this.ctx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.premultiplyAlpha = true;
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    this.key = '';
  }
  static label(t) {
    const f = 1 / TM.rate(t);
    if (f < 1.05) return 'real time';
    const digits = Math.pow(10, Math.max(0, Math.floor(Math.log10(f)) - 1));
    const v = f > 9900 ? 10000 : f < 10 ? Math.round(f * 10) / 10 : Math.round(f / digits) * digits;
    return `${v.toLocaleString('en-US')}× slow motion`;
  }
  // returns the texture to composite, or null when nothing is on screen
  draw(t) {
    const cap = 1 - U.smooth(2.42, 2.95, t);
    const slow = (1 - U.smooth(50.7, 51.5, t));
    const text = Overlay.label(t);
    if (cap <= 0 && slow <= 0) return null;
    const key = `${cap.toFixed(3)}|${slow.toFixed(3)}|${text}`;
    if (key !== this.key) {
      this.key = key;
      const c = this.ctx, W = this.cv.width, H = this.cv.height, k = W / 1920;
      c.clearRect(0, 0, W, H);
      const font = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
      if (cap > 0) {
        c.save();
        c.globalAlpha = cap;
        c.font = `600 ${Math.round(86 * k)}px ${font}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#fff';
        c.shadowColor = 'rgba(0,0,0,0.78)'; c.shadowBlur = 28 * k; c.shadowOffsetY = 3 * k;
        c.fillText('This canyon is a song.', W / 2, H * 0.19);
        c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 8 * k; c.shadowOffsetY = 2 * k;
        c.fillText('This canyon is a song.', W / 2, H * 0.19);
        c.restore();
      }
      if (slow > 0) {
        c.save();
        c.globalAlpha = 0.86 * slow;
        c.font = `400 ${Math.round(27 * k)}px ${font}`;
        c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        c.fillStyle = '#f4ede2';
        c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 8 * k; c.shadowOffsetY = 1.5 * k;
        c.fillText(text, 56 * k, H - 52 * k);
        c.restore();
      }
      this.tex.needsUpdate = true;
    }
    return this.tex;
  }
}

class Film {
  constructor(renderer, pipeline, stage) {
    this.r = renderer;
    this.p = pipeline;
    this.stage = stage;
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 1, 6e6);
    this.cam._reversedDepth = renderer.state.buffers.depth.getReversed() || renderer.capabilities.reversedDepthBuffer;
    this.overlay = new Overlay();
  }

  setCamera(pose, jx, jy, lensX = 0, lensY = 0, focusDist = 1) {
    const c = this.cam;
    c.fov = pose.fov; c.near = pose.near; c.far = pose.far;
    c.position.copy(pose.pos);
    c.up.set(0, 1, 0);
    c.lookAt(pose.target);
    c.updateMatrixWorld(true);
    if (lensX || lensY) {
      const e = c.matrixWorld.elements;
      c.position.x += e[0] * lensX + e[4] * lensY;
      c.position.y += e[1] * lensX + e[5] * lensY;
      c.position.z += e[2] * lensX + e[6] * lensY;
      c.updateMatrixWorld(true);
    }
    c.updateProjectionMatrix();
    const m = c.projectionMatrix.elements;
    m[8] += (2 * jx) / this.p.size.x - (m[0] * lensX) / focusDist;
    m[9] += (2 * jy) / this.p.size.y - (m[5] * lensY) / focusDist;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  // how far (in output pixels) the picture moves while the shutter is open
  motion(t, shutter) {
    const a = Cam.pose(t - shutter / 2), b = Cam.pose(t + shutter / 2);
    const fpx = 540 / Math.tan((a.fov * Math.PI) / 360);
    const da = a.target.clone().sub(a.pos).normalize(), db = b.target.clone().sub(b.pos).normalize();
    const rot = Math.acos(U.clamp(da.dot(db), -1, 1));
    const dist = Math.max(8, Math.min(a.pos.distanceTo(a.target), Math.abs(a.pos.y) * 2.5 + 12));
    const trans = a.pos.distanceTo(b.pos) / dist;
    // the record under a camera that does not ride it
    const w = 1 - Cam.recWeight(t);
    const needleDist = Math.max(30, a.pos.length() * 0.8);
    const rec = (w * Math.abs(World.recordAngle(t + shutter / 2) - World.recordAngle(t - shutter / 2)) * World.r0) / needleDist;
    return fpx * (rot + trans * 0.5 + rec);
  }

  sampleCount(t, shutter) {
    const m = this.motion(t, shutter);
    let n = Math.ceil(m / 2.4);
    n = U.clamp(n, 4, 24);
    if (t > 18.6 && t < 28.2) n = Math.max(n, 20);      // walls five metres away
    // the dive: lanterns cross hundreds of pixels per frame, and too few
    // sub-frames break their streaks into dots that jump from frame to frame
    if (t > 19.0 && t < 21.6) n = Math.max(n, 44);
    if (t > 28.2 && t < 31.5) n = Math.max(n, 20);      // fine city detail streaming past
    if (t > 31.5 && t < 41.5) n = Math.max(n, 16);
    if (t > 35.8 && t < 39.4) n = Math.max(n, 30);      // the lens swings close past rigging
    if (t > 41.5 && t < 51) n = Math.max(n, 12);
    // the city moves hundreds of metres per frame here: many sub-frames, or it strobes
    if (t > 43.0 && t < 51.5) n = Math.max(n, Math.round(U.lerp(14, 40, U.smooth(43.0, 45.5, t))));
    const ap = Cam.lens(t).aperture;
    if (ap > 300) n = Math.max(n, Math.round(U.lerp(8, 28, U.sat(ap / 4000))));
    return n;
  }

  shutter(t) {
    // 180 degrees, opening to 360 while time accelerates so streaks stay continuous
    const crisp = U.smooth(28.0, 30.5, t) * (1 - U.smooth(39.5, 41.0, t));      // the city streams past here
    const skim = U.smooth(21.0, 21.7, t) * (1 - U.smooth(26.6, 28.0, t));      // keep the ripples sharp
    const dive = U.smooth(18.9, 19.7, t) * (1 - U.smooth(20.9, 21.5, t));      // the fast dive smears into streaks
    return (1 / 120) * (1 - 0.3 * crisp) * (1 - 0.4 * skim) * (1 + 0.9 * dive) * (1 + U.smooth(40.5, 43.0, t) * (1 - U.smooth(50.0, 52.5, t)));
  }

  // One live frame: a few jittered sub-frames, then temporal anti-aliasing with
  // the history reprojected along with the turning record.
  //   o: { pose(ts), info(ts), samples, shutter, text, motion }
  async renderLive(t, o) {
    const p = this.p, gl = this.r.getContext();
    const N = o.samples, k = (this.liveFrame = (this.liveFrame || 0) + 1);
    p.clearAcc();
    let ride = true;
    for (let i = 0; i < N; i++) {
      const ts = N > 1 ? t + ((i + 0.5) / N - 0.5) * o.shutter : t;
      const pose = o.pose(ts);
      const j = ((k * N + i) % 16) + 1;
      this.setCamera(pose, halton(j, 2) - 0.5, halton(j, 3) - 0.5);
      const info = { sample: i, samples: N, frame: k, seed: (k % 997) * 0.01 + i * 0.7131, ...o.info(ts) };
      const r = this.stage.update(ts, this.cam, pose, info);
      r.cityShadows = r.cityShadows && i === 0;
      r.roomShadows = r.roomShadows && i === 0;
      p.renderSample(this.stage.world, this.cam, r);
      p.accumulate(1 / N);
      if (N > 1) await gpuSync(gl);
    }
    ride = this.stage.look.roomMix < 0.5;
    const vp = new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    const rec = this.stage.record.matrix;
    const prev = new THREE.Matrix4();
    if (this.prevVP) {
      prev.copy(this.prevVP);
      if (ride) prev.multiply(this.prevRec).multiply(rec.clone().invert());
    }
    const blend = this.prevVP && !o.cut ? U.clamp(0.14 + (o.motion || 0) / 45, 0.14, 0.9) : 1;
    const hist = p.taa(this.cam, prev, blend, p.acc);
    this.prevVP = vp;
    this.prevRec = (this.prevRec || new THREE.Matrix4()).copy(rec);
    p.present(hist, { grainSeed: (k % 4093) * 0.001 + 0.17, bloom: this.stage.look.bloom }, o.text || null);
    await gpuSync(gl);
  }

  async renderAt(t, opt = {}) {
    t = U.clamp(t, 0, K.FILM);
    const p = this.p, gl = this.r.getContext();
    const frame = Math.round(t * 60);
    const sh = this.shutter(t);
    const N = opt.samples || this.sampleCount(t, sh);
    const lens = Cam.lens(t);
    p.clearAcc();
    for (let i = 0; i < N; i++) {
      const ts = N > 1 ? t + (halton(i + 1, 5) * 0 + (i + 0.5) / N - 0.5) * sh : t;
      const tc = Math.max(0, ts);
      const pose = opt.pose ? opt.pose(tc) : Cam.pose(tc);
      let lx = 0, ly = 0, focus = 1;
      if (lens.aperture > 1) {
        const k = ((i * 7) % N + 0.5) / N, rr = Math.sqrt(k) * lens.aperture, th = i * 2.39996;
        lx = Math.cos(th) * rr; ly = Math.sin(th) * rr;
        focus = pose.pos.distanceTo(lens.focus);
      }
      this.setCamera(pose, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, lx, ly, focus);
      const o = this.stage.update(tc, this.cam, pose, { sample: i, samples: N, frame, seed: (frame % 997) * 0.01 + i * 0.7131 });
      o.cityShadows = o.cityShadows && i === 0;
      o.roomShadows = o.roomShadows && i === 0;
      p.renderSample(this.stage.world, this.cam, o);
      p.accumulate(1 / N);
      await gpuSync(gl);
    }
    p.present(p.acc, { grainSeed: (frame % 4093) * 0.001 + 0.17, bloom: this.stage.look.bloom }, opt.noText ? null : this.overlay.draw(t));
    await gpuSync(gl);
    return N;
  }
}
