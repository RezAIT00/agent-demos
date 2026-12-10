// Soundtrack from the page itself: window.renderAudioWav() -> cap/audio.wav (48 kHz stereo float)
import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path';
import { serve, EXE, ARGS } from './serve.mjs';
fs.mkdirSync('cap', { recursive: true });
const srv = serve(path.resolve('..'));
const browser = await chromium.launch({ executablePath: EXE, args: ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.goto(`http://127.0.0.1:${srv.port}/one-cut.html?render=1&scale=0.34`);
  await page.waitForFunction(() => window.ready !== undefined);
  await page.evaluate(() => window.ready);
  const r = await page.evaluate(async () => { const ab = await window.renderAudio(); const w = await window.renderAudioWav(); return { len: ab.length, sr: ab.sampleRate, ch: ab.numberOfChannels, b64: w.b64, report: w.report }; });
  fs.writeFileSync('cap/audio.wav', Buffer.from(r.b64, 'base64'));
  console.log('renderAudio:', r.len, 'samples @', r.sr, 'Hz,', r.ch, 'ch; master report', r.report);
} finally { await browser.close(); srv.close(); }
