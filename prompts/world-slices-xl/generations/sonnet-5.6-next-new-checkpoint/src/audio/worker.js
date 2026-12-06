// The live page's loops and one-shots are synthesised here, off the main thread: some take over
// half a second each, which would freeze the picture. (The offline render computes them itself.)
import { LOOPS } from './loops.js';
import { CALLS } from './calls.js';

self.onmessage = (e) => {
  const { kind, name, v } = e.data;
  const channels = kind === 'loop' ? LOOPS[name]() : CALLS[name](v);
  self.postMessage({ kind, name, v, channels }, [...new Set(channels.map((c) => c.buffer))]);
};
