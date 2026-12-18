import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from './common.mjs';

const videoArg = process.argv[2] || 'out/first_light.mp4';
const videoPath = path.resolve(ROOT, videoArg);

const W = 135;
const H = 168;
const FRAME_BYTES = W * H;
const FPS = 60;

// Linearize sRGB 0..255 -> 0..1 using LUT
const linLUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const s = i / 255;
  linLUT[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

const ff = spawn(
  'ffmpeg',
  ['-v', 'error', '-i', videoPath, '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', 'pipe:1'],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);

let stderr = '';
ff.stderr.on('data', (d) => { stderr += d.toString(); });

let carry = Buffer.alloc(0);
const meanLuma = [];
const fullFrameDiffs = [];
let prevLuma = null;
let prevMean = null;

// Track WCAG-style flash events (opposing transitions >= 0.10 in relative luminance on >= 25% of screen area)
const transitions = []; // { frame, dir: +1|-1, delta }
let pendingDir = 0;
let pendingAnchor = null;
let lastMeanDeltaEvents = []; // { frame, absDelta }

function processFrame(frameBuf, frameIdx) {
  let sum = 0;
  let bigJumpPixels = 0;
  const cur = new Float32Array(FRAME_BYTES);
  for (let i = 0; i < FRAME_BYTES; i++) {
    const l = linLUT[frameBuf[i]];
    cur[i] = l;
    sum += l;
    if (prevLuma !== null && Math.abs(l - prevLuma[i]) >= 0.1) {
      bigJumpPixels++;
    }
  }
  const mean = sum / FRAME_BYTES;
  meanLuma.push(mean);
  const jumpFrac = prevLuma === null ? 0 : bigJumpPixels / FRAME_BYTES;
  fullFrameDiffs.push(jumpFrac);

  if (prevMean !== null) {
    const d = mean - prevMean;
    if (Math.abs(d) >= 0.1) {
      lastMeanDeltaEvents.push({ frame: frameIdx, delta: d });
    }
  }

  // Track opposing mean relative-luminance swings >= 0.10 (with darker state < 0.80)
  if (pendingAnchor === null) {
    pendingAnchor = { frame: frameIdx, val: mean };
  } else {
    const delta = mean - pendingAnchor.val;
    const darker = Math.min(mean, pendingAnchor.val);
    if (pendingDir === 0) {
      if (Math.abs(delta) >= 0.1 && darker < 0.8) {
        pendingDir = delta > 0 ? 1 : -1;
        transitions.push({ frame: frameIdx, dir: pendingDir, delta });
        pendingAnchor = { frame: frameIdx, val: mean };
      } else if (Math.abs(delta) < 0.01) {
        pendingAnchor = { frame: frameIdx, val: mean };
      }
    } else {
      if ((pendingDir === 1 && mean > pendingAnchor.val) || (pendingDir === -1 && mean < pendingAnchor.val)) {
        pendingAnchor = { frame: frameIdx, val: mean };
      } else if (Math.sign(delta) === -pendingDir && Math.abs(delta) >= 0.1 && darker < 0.8) {
        pendingDir = -pendingDir;
        transitions.push({ frame: frameIdx, dir: pendingDir, delta });
        pendingAnchor = { frame: frameIdx, val: mean };
      }
    }
  }

  prevLuma = cur;
  prevMean = mean;
}

ff.stdout.on('data', (chunk) => {
  carry = carry.length === 0 ? chunk : Buffer.concat([carry, chunk]);
  while (carry.length >= FRAME_BYTES) {
    const slice = carry.subarray(0, FRAME_BYTES);
    processFrame(slice, meanLuma.length);
    carry = carry.subarray(FRAME_BYTES);
  }
});

ff.on('close', (code) => {
  if (code !== 0) {
    console.error('[check_flashes] ffmpeg failed:', stderr);
    process.exit(1);
  }

  // 1 pair of opposing transitions = 1 flash
  let maxFlashesIn1s = 0;
  let worstSecondStart = 0;
  for (let start = 0; start < meanLuma.length; start += 1) {
    const end = start + FPS;
    let count = 0;
    for (const tr of transitions) {
      if (tr.frame >= start && tr.frame < end) count++;
    }
    const flashes = Math.floor(count / 2);
    if (flashes > maxFlashesIn1s) {
      maxFlashesIn1s = flashes;
      worstSecondStart = start / FPS;
    }
  }

  // Also count per-second frames where >= 25% of pixels jumped >= 0.10 luma
  let maxPixelFlashTransitions1s = 0;
  let worstPixelSec = 0;
  for (let start = 0; start < fullFrameDiffs.length; start += 1) {
    const end = Math.min(fullFrameDiffs.length, start + FPS);
    let hits = 0;
    for (let i = start; i < end; i++) {
      if (fullFrameDiffs[i] >= 0.25) hits++;
    }
    if (hits > maxPixelFlashTransitions1s) {
      maxPixelFlashTransitions1s = hits;
      worstPixelSec = start / FPS;
    }
  }

  // Find darkest and brightest frames
  let minLuma = 1, maxLuma = 0, minT = 0, maxT = 0;
  let meanSum = 0;
  for (let i = 0; i < meanLuma.length; i++) {
    meanSum += meanLuma[i];
    if (meanLuma[i] < minLuma) { minLuma = meanLuma[i]; minT = i / FPS; }
    if (meanLuma[i] > maxLuma) { maxLuma = meanLuma[i]; maxT = i / FPS; }
  }

  console.log(
    JSON.stringify({
      video: videoPath,
      framesAnalyzed: meanLuma.length,
      peakFlashesPerSecond: maxFlashesIn1s,
      worstWindowStartSec: Number(worstSecondStart.toFixed(2)),
      totalOpposingTransitions: transitions.length,
      transitions: transitions.slice(0, 20).map((tr) => ({
        t: Number((tr.frame / FPS).toFixed(2)),
        dir: tr.dir > 0 ? 'up' : 'down',
        delta: Number(tr.delta.toFixed(3))
      })),
      maxLargeDeltaFramesIn1s: maxPixelFlashTransitions1s,
      worstLargeDeltaWindowSec: Number(worstPixelSec.toFixed(2)),
      singleFrameMeanJumpsGe010: lastMeanDeltaEvents.length,
      avgMeanLuma: Number((meanSum / Math.max(1, meanLuma.length)).toFixed(4)),
      minMeanLuma: { value: Number(minLuma.toFixed(4)), t: Number(minT.toFixed(2)) },
      maxMeanLuma: { value: Number(maxLuma.toFixed(4)), t: Number(maxT.toFixed(2)) },
      passFlashLimit: maxFlashesIn1s <= 3
    }, null, 2)
  );
});
