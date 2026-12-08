// Renders the recreation to sprite_cranberry_recreation.mp4 (1920x1080, 24 fps, 720 frames, H.264 + AAC)
// and builds compare_side_by_side.mp4 against the reference.
//
//   node render.mjs                  full render + side by side
//   node render.mjs --samples 8      fewer motion-blur sub-frames (faster preview)
//   node render.mjs --no-compare     skip the side-by-side video
//   node render.mjs --compare-only   rebuild only the side by side from the existing MP4
//
// The recreation never reads the reference: it is only used by ffmpeg for the comparison video.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { openPage } from './capture.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, fallback) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : fallback);

const FPS = 24, FRAMES = 720;
const SAMPLES = value('--samples', 24);
const OUT = path.join(dir, 'sprite_cranberry_recreation.mp4');
const SIDE = path.join(dir, 'compare_side_by_side.mp4');
const REF = path.join(dir, '..', 'reference', 'original_ad_1080p.mp4');

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { stdio: ['ignore', 'inherit', 'inherit'], ...opts });
  if (r.status !== 0) throw new Error(`${cmd} failed with exit code ${r.status}`);
}

async function render() {
  execFileSyncBuild();
  const started = Date.now();
  const { browser, page } = await openPage();
  console.log(`page ready after ${((Date.now() - started) / 1000).toFixed(1)} s`);

  const wav = path.join(os.tmpdir(), `cranberry_audio_${process.pid}.wav`);
  fs.writeFileSync(wav, Buffer.from(await page.evaluate(() => window.soundtrackWavBase64()), 'base64'));
  console.log('soundtrack rendered');

  const ff = spawn('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-i', wav,
    '-map', '0:v', '-map', '1:a',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-c:a', 'aac', '-b:a', '256k',
    '-t', '30', '-movflags', '+faststart', OUT,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  for (let f = 0; f < FRAMES; f++) {
    const data = await page.evaluate(([frame, fps, samples]) => {
      window.renderAt(frame / fps, { samples });
      return document.getElementById('view').toDataURL('image/png');
    }, [f, FPS, SAMPLES]);
    if (!ff.stdin.write(Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'))) await once(ff.stdin, 'drain');
    if (f % 48 === 47) console.log(`frame ${f + 1}/${FRAMES}  ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  await browser.close();
  fs.rmSync(wav, { force: true });
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  console.log(`wrote ${OUT} in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}

function execFileSyncBuild() {
  run(process.execPath, [path.join(dir, 'build.mjs')], { cwd: dir });
}

function compare() {
  if (!fs.existsSync(REF)) {
    console.log('reference video not found, skipping the side-by-side');
    return;
  }
  // ffmpeg's drawtext wants forward slashes and an escaped drive colon in font paths
  const font = 'C\\:/Windows/Fonts/consola.ttf';
  const label = (text, x) => `drawtext=fontfile='${font}':text='${text}':x=${x}:y=12:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=7`;
  const filter = [
    `[0:v]fps=${FPS},scale=960:540,setsar=1,${label('ORIGINAL', 12)}[a]`,
    `[1:v]fps=${FPS},scale=960:540,setsar=1,${label('CODE RECREATION', 12)}[b]`,
    `[a][b]hstack=inputs=2,drawtext=fontfile='${font}':text='%{pts\\:hms}   frame %{n}':x=(w-text_w)/2:y=h-38:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=7[v]`,
  ].join(';');
  run('ffmpeg', [
    '-y', '-v', 'error', '-i', REF, '-i', OUT,
    '-filter_complex', filter, '-map', '[v]', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-t', '30', '-movflags', '+faststart', SIDE,
  ]);
  console.log(`wrote ${SIDE}`);
}

if (!flag('--compare-only')) await render();
if (!flag('--no-compare')) compare();
