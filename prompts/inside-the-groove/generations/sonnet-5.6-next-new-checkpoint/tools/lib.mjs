// Load the page's shared audio/record sources into node (same code, no copies).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = path.join(ROOT, 'src');

export async function loadAudioLib(files = ['00_core.js', '20_song.js', '21_synth.js', '22_record.js'], names = ['K', 'U', 'TM', 'Song', 'DSP', 'Synth', 'Rec']) {
  const code = files.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') + `\nexport { ${names.join(', ')} };\n`;
  const tmp = path.join(ROOT, '.tmp', `lib_${process.pid}.mjs`);
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, code);
  try {
    return await import(pathToFileURL(tmp).href);
  } finally {
    fs.unlinkSync(tmp);
  }
}

export function writeWav(file, channels, sr = 48000, bits = 24) {
  const n = channels[0].length, nc = channels.length, bytes = bits / 8;
  const buf = Buffer.alloc(44 + n * nc * bytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * nc * bytes, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(bits === 32 ? 3 : 1, 20); buf.writeUInt16LE(nc, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * nc * bytes, 28);
  buf.writeUInt16LE(nc * bytes, 32); buf.writeUInt16LE(bits, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * nc * bytes, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nc; c++) {
      const v = channels[c][i];
      if (bits === 32) buf.writeFloatLE(v, o);
      else if (bits === 24) buf.writeIntLE(Math.max(-8388608, Math.min(8388607, Math.round(v * 8388607))), o, 3);
      else buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o);
      o += bytes;
    }
  }
  fs.writeFileSync(file, buf);
}
