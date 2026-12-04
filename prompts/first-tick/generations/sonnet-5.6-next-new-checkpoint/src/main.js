// ---- main.js : set-up and the public render API -------------------------------
import { buildMovement } from './movement.js';
import { FilmRenderer } from './renderer.js';
import { cameraAt, shotAt } from './shots.js';
import * as K from './kinematics.js';
import { addProps } from './props.js';
import { renderSoundtrack, encodeWav, tickSchedule, buildSchedule } from './audio.js';

const params = new URLSearchParams(location.search);
const W = +params.get('w') || 1920;
const H = +params.get('h') || 1080;
const SAMPLES = +params.get('spp') || 48;

const canvas = document.getElementById('view');
const reg = buildMovement();
K.phases();
const film = new FilmRenderer(canvas, reg, { width: W, height: H, samples: SAMPLES });
addProps(film, reg);

// optional camera override for development stills
let override = null;
const cam = (ts, t) => {
  const c = cameraAt(ts, t);
  return override ? override(c, ts, t) : c;
};

window.renderAt = (t) => {
  const time = Math.min(59.9999, Math.max(0, +t));
  film.render(time, cam, Math.round(time * 30));
  film.finish();
  return true;
};
window.renderAudio = async () => encodeWav(await renderSoundtrack(reg));
if (!params.has('capture')) startLive();
window.__film = { film, reg, shotAt, setOverride: (fn) => { override = fn; }, cameraAt, tickSchedule, buildSchedule: () => buildSchedule(reg) };
window.__renderer = film.rendererName;
window.__SCENE_READY__ = true;

// ---- live playback : click once, then follow the audio clock and loop ---------
function startLive() {
  const button = document.createElement('button');
  button.id = 'start';
  button.textContent = 'Click to start';
  button.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;cursor:pointer;background:rgba(0,0,0,.55);color:#d9d2c4;font:300 20px/1.4 system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase';
  document.body.appendChild(button);
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Preparing sound';
    const audioContext = new AudioContext({ sampleRate: 48000 });
    await audioContext.resume();
    const soundtrack = await renderSoundtrack(reg);
    button.remove();
    // live playback trades samples for frame rate; renderAt() stays full quality
    const w = Math.min(1600, Math.max(960, Math.round(Math.min(innerWidth, innerHeight * 16 / 9) * devicePixelRatio / 16) * 16));
    const h = Math.round(w * 9 / 16);
    let samples = 6, interval = 33, last = performance.now(), held = 0;
    film.setQuality(w, h, samples);
    const liveCamera = (ts, t) => { const c = cam(ts, t); c.aperture *= Math.min(1, 0.35 + samples / 20); return c; };
    const source = audioContext.createBufferSource();
    source.buffer = soundtrack;
    source.loop = true;
    source.connect(audioContext.destination);
    const startAt = audioContext.currentTime + 0.1;
    source.start(startAt);
    const frame = (now) => {
      const t = Math.max(0, audioContext.currentTime - startAt - (audioContext.outputLatency || 0)) % 60;
      film.render(Math.min(59.9999, t), liveCamera, Math.round(t * 30));
      interval += (Math.min(200, now - last) - interval) * 0.08;
      last = now;
      if (++held > 40) {
        if (interval > 42 && samples > 2) { samples--; held = 0; film.setQuality(w, h, samples); }
        else if (interval < 22 && samples < 12) { samples++; held = 0; film.setQuality(w, h, samples); }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
