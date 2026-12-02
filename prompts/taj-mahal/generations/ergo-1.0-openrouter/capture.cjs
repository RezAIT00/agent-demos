const { chromium } = require('playwright-core');
const { spawn, spawnSync } = require('child_process');
const { once } = require('events');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const HTML = path.join(ROOT, 'taj.html');
const OUT = path.join(ROOT, 'taj.mp4');
const STILLS = path.join(ROOT, 'stills');
const FRAMES = 420;
const FPS = 30;
const WIDTH = 2560;
const HEIGHT = 1440;

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  const found = candidates.find(p => fs.existsSync(p));
  if (!found) throw new Error('Chrome or Edge not found. Set CHROME_PATH or EDGE_PATH.');
  return found;
}

function run(command, args, options = {}) {
  const r = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    ...options
  });
  if (r.status !== 0) {
    throw new Error(`${command} failed (${r.status}):\\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

(async () => {
  if (!fs.existsSync(HTML)) throw new Error('taj.html is missing');
  fs.mkdirSync(STILLS, { recursive: true });

  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  const ffprobe = process.env.FFPROBE_PATH || 'ffprobe';
  const executablePath = findBrowser();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--force-device-scale-factor=1',
      '--high-dpi-support=1',
      `--window-size=${WIDTH},${HEIGHT}`
    ]
  });

  let ff;
  const started = Date.now();
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
      screen: { width: WIDTH, height: HEIGHT }
    });
    page.on('pageerror', e => console.error('PAGE ERROR:', e.message));
    page.on('console', m => {
      if (m.type() === 'error') console.error('BROWSER:', m.text());
    });

    const url = 'file:///' + HTML.replace(/\\/g, '/') + '?capture=1';
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction('window.TAJ_READY === true', null, { timeout: 120000 });

    const gpu = await page.evaluate(() => window.TAJ_GPU);
    console.log('GPU:', gpu);
    if (/swiftshader|software rasterizer|llvmpipe/i.test(gpu)) {
      throw new Error('Software WebGL detected; refusing to render: ' + gpu);
    }

    const dims = await page.evaluate(() => ({
      w: document.querySelector('canvas').width,
      h: document.querySelector('canvas').height
    }));
    if (dims.w !== WIDTH || dims.h !== HEIGHT) {
      throw new Error(`Unexpected drawing-buffer size ${dims.w}x${dims.h}`);
    }

    const ffArgs = [
      '-y', '-hide_banner', '-loglevel', 'warning',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-i', '-',
      '-an',
      '-vf', 'scale=1280:720:flags=lanczos',
      '-c:v', 'libx264',
      '-preset', 'slow',
      '-crf', '17',
      '-profile:v', 'high',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-fps_mode', 'cfr',
      '-frames:v', String(FRAMES),
      '-movflags', '+faststart',
      OUT
    ];
    ff = spawn(ffmpeg, ffArgs, { cwd: ROOT, stdio: ['pipe', 'inherit', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', d => {
      ffErr += d.toString();
      if (ffErr.length > 12000) ffErr = ffErr.slice(-12000);
    });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}\\n${ffErr}`)));
    });

    for (let i = 0; i < FRAMES; i++) {
      const t = i / FPS;
      await page.evaluate(time => window.renderAt(time), t);
      const png = await page.screenshot({
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT }
      });
      if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
      if (i % 10 === 0 || i === FRAMES - 1) {
        const elapsed = (Date.now() - started) / 1000;
        const eta = elapsed / (i + 1) * (FRAMES - i - 1);
        console.log(`frame ${i + 1}/${FRAMES}  ${elapsed.toFixed(1)}s elapsed  ETA ${eta.toFixed(0)}s`);
      }
    }
    ff.stdin.end();
    await ffDone;
    ff = null;
  } finally {
    if (ff && !ff.killed) ff.kill();
    await browser.close();
  }

  const probeText = run(ffprobe, [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-count_frames',
    '-show_entries',
    'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_frames,duration:format=duration,size,bit_rate',
    '-of', 'json',
    OUT
  ]);
  const probe = JSON.parse(probeText);
  const s = probe.streams[0];
  const duration = Number(probe.format.duration);
  if (s.width !== 1280 || s.height !== 720 ||
      Number(s.nb_read_frames) !== FRAMES ||
      Math.abs(duration - 14) > .02 ||
      s.pix_fmt !== 'yuv420p' ||
      s.r_frame_rate !== '30/1') {
    throw new Error('MP4 verification failed: ' + probeText);
  }

  run(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', OUT,
    '-vf', "select='eq(n,0)+eq(n,120)+eq(n,240)+eq(n,419)'",
    '-fps_mode', 'vfr',
    path.join(STILLS, 'taj_%02d.png')
  ]);

  const seconds = (Date.now() - started) / 1000;
  const report = {
    gpu,
    renderSeconds: Number(seconds.toFixed(2)),
    renderMinutes: Number((seconds / 60).toFixed(2)),
    supersampling: '2560x1440 -> 1280x720 Lanczos',
    ffprobe: probe
  };
  fs.writeFileSync(path.join(ROOT, 'render-report.json'), JSON.stringify(report, null, 2));
  fs.appendFileSync(path.join(ROOT, 'NOTES.md'),
    `\\n## Measured delivery render\\n\\n` +
    `- GPU: ${gpu}\\n` +
    `- Capture and encode time: ${seconds.toFixed(2)} seconds (${(seconds / 60).toFixed(2)} minutes).\\n` +
    `- File size: ${probe.format.size} bytes.\\n` +
    `- Verified: ${s.codec_name} ${s.profile}, ${s.width}x${s.height}, ${s.pix_fmt}, ` +
    `${s.r_frame_rate}, ${s.nb_read_frames} frames, ${duration.toFixed(3)} seconds.\\n`
  );
  console.log(JSON.stringify(report, null, 2));
})().catch(e => {
  console.error(e.stack || e);
  process.exit(1);
});
