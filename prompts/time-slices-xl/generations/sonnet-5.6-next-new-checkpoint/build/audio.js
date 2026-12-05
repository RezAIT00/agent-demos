// The soundtrack capture: headless Chrome opens the page with ?render=1, calls
// window.renderAudio() (an OfflineAudioContext render) and posts the WAV back.
//   node audio.js [--html=time-slices-xl.html] [--out=audio/soundtrack.wav]
//                 [--twice]            render again and compare the two
//                 [--stems=scene,score] also save those layers to _work/audio/
// Run through the machine's GPU queue like every browser run (see NOTES.md).
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { serve, launchArgs, CHROME } = require('./common.js');

const root = path.resolve(__dirname, '..');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const html = args.html || 'time-slices-xl.html';
const out = path.resolve(root, args.out || 'audio/soundtrack.wav');
const stems = args.stems ? args.stems.split(',') : [];

(async () => {
  let target = out;
  const onPost = (req, res) => {
    const file = fs.createWriteStream(target);
    req.pipe(file);
    file.on('finish', () => { res.writeHead(200); res.end(); });
  };
  const { server, port } = await serve(root, onPost);
  const profile = path.join(root, '_work', `chrome-audio-${process.pid}`);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile, args: [...launchArgs, '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 900000, defaultViewport: { width: 640, height: 360 } });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(900000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${port}/${html}?render=1`);
    await page.waitForFunction(() => window.renderAudio, { timeout: 900000 });

    const run = async (stem, file) => {
      target = file;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      return page.evaluate(async (stem) => {
        const t0 = performance.now();
        const ab = await window.renderAudio(stem ? { stem } : undefined);
        const ms = Math.round(performance.now() - t0);
        const wav = window.__toWav(ab);
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', wav))].map((b) => b.toString(16).padStart(2, '0')).join('');
        await fetch('/wav', { method: 'POST', body: wav });
        return { stem: stem || 'master', ms, sampleRate: ab.sampleRate, channels: ab.numberOfChannels, samples: ab.length, seconds: ab.duration, sha256: hash, meta: ab.meta };
      }, stem);
    };

    if (args.report) {
      for (const row of await page.evaluate(() => window.renderAudio({ report: true }))) console.log(JSON.stringify(row));
      return;
    }
    const first = await run(null, out);
    console.log(JSON.stringify(first));
    if (args.twice) {
      const again = await run(null, path.join(root, '_work', 'audio', 'again.wav'));
      console.log(`second render: ${again.sha256 === first.sha256 ? 'identical' : 'DIFFERENT ' + again.sha256}`);
    }
    for (const stem of stems) console.log(JSON.stringify(await run(stem, path.join(root, '_work', 'audio', `stem_${stem}.wav`))));
    console.log(`wrote ${out}`);
  } finally {
    if (errors.length) console.log('page errors:', errors.slice(0, 6));
    await browser.close();
    server.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
