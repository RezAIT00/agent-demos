// renders the trailer sound track with the game's own synthesiser and writes work/audio_raw.f32 (interleaved stereo float32, 48 kHz)
const { open } = require('./harness');
const path = require('path'), fs = require('fs');
(async () => {
  const out = path.resolve(__dirname, '..', 'work');
  const { browser, page, logs } = await open({ width: 800, height: 450 });
  page.setDefaultTimeout(900000);
  const info = await page.evaluate(async () => {
    await PH_GAME.film.prepare();
    const r = await window.renderAudio();
    window.__aud = r;
    return { sr: r.sampleRate, n: r.left.length, offsets: PH_GAME.film.beatOffsets(), cuts: PH_GAME.film.cuts };
  });
  const bytes = info.n * 4, chunk = 3 * 1024 * 1024; // bytes per call (multiple of 4 and 3 for base64 alignment)
  const buf = Buffer.alloc(info.n * 8);
  for (const ch of [0, 1]) {
    const arr = Buffer.alloc(bytes);
    for (let off = 0; off < bytes; off += chunk) {
      const b64 = await page.evaluate(({ ch, off, len }) => {
        const f = ch ? window.__aud.right : window.__aud.left; const u8 = new Uint8Array(f.buffer, f.byteOffset + off, Math.min(len, f.byteLength - off));
        let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(u8.length, i + 32768))); return btoa(s);
      }, { ch, off, len: chunk });
      Buffer.from(b64, 'base64').copy(arr, off);
    }
    for (let i = 0; i < info.n; i++) buf.writeFloatLE(arr.readFloatLE(i * 4), (i * 2 + ch) * 4);
  }
  fs.writeFileSync(path.join(out, 'audio_raw.f32'), buf);
  fs.writeFileSync(path.join(out, 'audio_info.json'), JSON.stringify({ sr: info.sr, n: info.n, offsets: info.offsets }, null, 2));
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 5).join('\n').slice(0, 2000));
  console.log('audio samples', info.n, 'worst beat offset ms', Math.max(...info.offsets.map(o => o.ms)).toFixed(3));
  await browser.close();
})();
