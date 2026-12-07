// WAV helpers shared by the audio and capture tools.
import fs from 'node:fs';

export async function fetchAudio(page, buffers) {
  await page.evaluate(async () => {
    const [l, r] = await window.renderAudio();
    await fetch('/save?name=audioL', { method: 'POST', body: new Uint8Array(l.buffer, l.byteOffset, l.byteLength) });
    await fetch('/save?name=audioR', { method: 'POST', body: new Uint8Array(r.buffer, r.byteOffset, r.byteLength) });
  });
  const f32 = name => { const b = buffers.get(name); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  return { left: f32('audioL'), right: f32('audioR') };
}

export function writeWav(file, left, right, rate = 48000) {
  const n = left.length, data = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) { data.writeFloatLE(left[i], i * 8); data.writeFloatLE(right[i], i * 8 + 4); }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}
