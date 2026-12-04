// ---------------------------------------------------------------------------
// main.js — boot: build the engine and the battle, start the live player and
// expose renderAt(t) for the deterministic film capture.
// ---------------------------------------------------------------------------
const DURATION = 60;
const FILM_QUALITY = {
  width: 1920, height: 1080, scale: 1.5, samples: 8, shutter: 1 / 120,
  bgSteps: 26, aoSteps: 14, contact: true, shadow: 4096, fxaa: false, seedFrames: false,
};

// Temporal sub-samples per film frame, more where things cross the frame fast.
const FILM_SAMPLES = [[0, 8], [4.5, 10], [9, 14], [13.5, 12], [18, 14], [21, 24], [24, 28], [29.3, 40], [30.4, 28], [34, 20], [38, 18], [41.9, 40], [43, 14], [47, 24], [50, 16], [56, 12]];
function filmSamples(t) {
  let n = 12;
  for (const [t0, k] of FILM_SAMPLES) if (t >= t0) n = k;
  return n;
}

const App = {
  engine: null,
  battle: null,
  canvas: null,

  // render exactly one frame at time t with the given quality
  draw(t, q) {
    const e = this.engine;
    const w = q.width, h = q.height;
    if (this.canvas.width !== w || this.canvas.height !== h) renderer.setSize(w, h, false);
    e.setShadowSize(q.shadow);
    e.setSize(Math.round((w * q.scale) / 2) * 2, Math.round((h * q.scale) / 2) * 2);
    e.renderFrame(this.battle, clamp(t, 0, DURATION - 1e-4), q);
  },

  async boot(progress) {
    this.canvas = document.getElementById('view');
    const step = async (m) => {
      progress(m);
      await new Promise((r) => setTimeout(r, 0));
    };
    await step('igniting the star');
    this.engine = new Engine(this.canvas, { shadowSize: 4096 });
    this.renderer = renderer;
    await step('forging the fleets');
    this.battle = new Battle(this.engine, { progress: (m) => console.log('init ' + m) });
    this.battle.initPose();
  },
};

window.renderAt = (t, overrides = {}) => {
  const q = Object.assign({}, FILM_QUALITY, { samples: filmSamples(t) }, overrides);
  // film capture: stop the live loop and shoot with the director's camera
  Player.hold();
  Shots.override = null;
  App.draw(t, q);
  Shots.override = Player.override;
  return t;
};

(async () => {
  const loading = document.getElementById('loading');
  try {
    await App.boot((m) => {
      console.log('init ' + m);
      if (loading) loading.textContent = m;
    });
    Player.init(App);
    loading?.remove();
    window.__app = App;
    window.__player = Player;
    window.__ready = true;
  } catch (e) {
    window.__failed = String((e && e.stack) || e);
    if (loading) loading.textContent = 'This page needs WebGL 2 with floating point render targets. ' + (e?.message || e);
    console.error(e);
  }
})();
