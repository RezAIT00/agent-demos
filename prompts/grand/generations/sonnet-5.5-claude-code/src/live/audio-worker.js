// Off the main thread: the film's whole soundtrack, and the sound of each played note.
// Bundled to a string (`?worker`) and started from a Blob URL by sound.js.
import { renderAudio } from '../audio/index.js';
import { synthNote, synthPedal } from './synth.js';

const STEP = 100; // camera samples per second, as the soundtrack's perspective track uses

self.onmessage = async ({ data: msg }) => {
  try {
    if (msg.type === 'film') {
      self.postMessage({ type: 'started', id: msg.id });
      const p = msg.camera;
      const n = p.length / 3;
      // the same camera the picture uses, sampled on the main thread
      const cameraAt = (t) => {
        const i = ((Math.round(t * STEP) % n) + n) % n;
        return { position: [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]] };
      };
      const started = performance.now();
      const out = await renderAudio({ cameraAt });
      const ms = Math.round(performance.now() - started);
      self.postMessage({ type: 'film', id: msg.id, ms, sampleRate: out.sampleRate, left: out.left, right: out.right },
        [out.left.buffer, out.right.buffer]);
      return;
    }
    const r = msg.type === 'note' ? synthNote(msg.params) : synthPedal(msg.params);
    self.postMessage({ type: msg.type, id: msg.id, ...r }, r.data.map((c) => c.buffer));
  } catch (e) {
    self.postMessage({ type: 'error', id: msg.id, error: String((e && e.stack) || e) });
  }
};
