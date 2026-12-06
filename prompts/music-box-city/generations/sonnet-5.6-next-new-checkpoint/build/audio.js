// Renders the soundtrack through window.renderAudio() to build/audio.wav and
// writes ../score.json from the same page.   node audio.js
const fs = require('fs');
const path = require('path');
const { open, ROOT } = require('./lib');

(async () => {
  const wav = path.join(__dirname, 'audio.wav');
  const s = await open({
    render: true, width: 640, height: 360, quiet: true,
    onPost: (req, res) => {
      const out = fs.createWriteStream(wav);
      req.pipe(out);
      out.on('finish', () => { res.writeHead(200); res.end('ok'); });
    },
  });
  const t0 = Date.now();
  const info = await s.page.evaluate(async () => {
    const buf = await window.renderAudio();
    await fetch('/audio', { method: 'POST', body: buf });
    return { bytes: buf.byteLength };
  });
  console.log('audio rendered', info.bytes, 'bytes in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  const score = await s.page.evaluate(() => window.scoreJSON());
  fs.writeFileSync(path.join(ROOT, 'score.json'), JSON.stringify(score, null, 1));
  console.log('notes', score.notes.length, 'towers', new Set(score.notes.map(n => n.towerId)).size,
    'teeth used', new Set(score.notes.map(n => n.tooth)).size, 'bpm', score.tempoBPM);
  await s.close();
})().catch(e => { console.error(e); process.exit(1); });
