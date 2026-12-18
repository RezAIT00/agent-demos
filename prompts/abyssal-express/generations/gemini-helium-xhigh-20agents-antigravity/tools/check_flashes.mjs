import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    video: 'out/abyssal_express.mp4',
    maxFlashes: 3,
    deltaThreshold: 0.10,
    darkCap: 0.80,
    sampleW: 160,
    sampleH: 200,
    json: false
  };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--max') opts.maxFlashes = Number(argv[++i]);
    else if (a === '--threshold') opts.deltaThreshold = Number(argv[++i]);
    else if (a === '--dark-cap') opts.darkCap = Number(argv[++i]);
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/check_flashes.mjs [videoPath] [--max 3] [--threshold 0.10] [--dark-cap 0.80] [--json]');
      process.exit(0);
    } else {
      pos.push(a);
    }
  }
  if (pos[0]) opts.video = pos[0];
  return opts;
}

// Precompute sRGB [0..255] -> linear luminance component LUT (WCAG 2.1 exact formula)
const SRGB_TO_LIN = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function probeVideo(videoPath) {
  const out = execFileSync('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=r_frame_rate,avg_frame_rate,width,height,nb_frames,duration',
    '-of', 'json',
    videoPath
  ], { encoding: 'utf8' });
  const parsed = JSON.parse(out);
  const s = parsed.streams?.[0];
  if (!s) throw new Error(`No video stream found in ${videoPath}`);
  const [num, den] = (s.r_frame_rate || '60/1').split('/').map(Number);
  const fps = den > 0 ? num / den : 60;
  return {
    width: Number(s.width),
    height: Number(s.height),
    fps,
    nbFrames: Number(s.nb_frames || 0),
    duration: Number(s.duration || 0)
  };
}

// Tracks monotonic luminance swings to catch both single-frame and multi-frame WCAG opposing flash pairs.
class FlashTracker {
  constructor(threshold, darkCap) {
    this.threshold = threshold;
    this.darkCap = darkCap;
    this.initialized = false;
    this.extremum = 0;
    this.extremumFrame = 0;
    this.pendingDir = 0; // 0 = unknown, +1 = rising from valley, -1 = falling from peak
    this.lastEdgeDir = 0;
    this.lastEdgeFrame = -1;
    this.lastEdgeLuma = 0;
    this.flashes = []; // [{ frame, dir, delta, darkLuma, brightLuma }]
    this.transitions = []; // [{ frame, dir, delta }]
  }

  push(luma, frameIdx) {
    if (!this.initialized) {
      this.initialized = true;
      this.extremum = luma;
      this.extremumFrame = frameIdx;
      return;
    }

    const diffFromExt = luma - this.extremum;
    if (this.pendingDir === 0) {
      if (diffFromExt >= this.threshold && this.extremum < this.darkCap) {
        this.pendingDir = 1;
        this.extremum = luma;
        this.extremumFrame = frameIdx;
        this._recordEdge(1, frameIdx, this.extremum - diffFromExt, luma);
      } else if (-diffFromExt >= this.threshold && luma < this.darkCap) {
        this.pendingDir = -1;
        this.extremum = luma;
        this.extremumFrame = frameIdx;
        this._recordEdge(-1, frameIdx, luma, this.extremum - diffFromExt);
      } else if (luma < this.extremum) {
        // Track valley/peak gently if drifting before reaching threshold
        this._minSeen = this._minSeen === undefined ? luma : Math.min(this._minSeen, luma);
        this._maxSeen = this._maxSeen === undefined ? luma : Math.max(this._maxSeen, luma);
        if (this._maxSeen - luma >= this.threshold && luma < this.darkCap) {
          this.pendingDir = -1;
          this._recordEdge(-1, frameIdx, luma, this._maxSeen);
          this.extremum = luma;
          this.extremumFrame = frameIdx;
          this._maxSeen = luma;
          this._minSeen = luma;
        }
      } else {
        this._minSeen = this._minSeen === undefined ? this.extremum : Math.min(this._minSeen, this.extremum);
        this._maxSeen = this._maxSeen === undefined ? luma : Math.max(this._maxSeen, luma);
        if (luma - this._minSeen >= this.threshold && this._minSeen < this.darkCap) {
          this.pendingDir = 1;
          this._recordEdge(1, frameIdx, this._minSeen, luma);
          this.extremum = luma;
          this.extremumFrame = frameIdx;
          this._maxSeen = luma;
          this._minSeen = luma;
        }
      }
      return;
    }

    if (this.pendingDir === 1) {
      if (luma >= this.extremum) {
        this.extremum = luma;
        this.extremumFrame = frameIdx;
      } else if (this.extremum - luma >= this.threshold && luma < this.darkCap) {
        this._recordEdge(-1, frameIdx, luma, this.extremum);
        this.pendingDir = -1;
        this.extremum = luma;
        this.extremumFrame = frameIdx;
      }
    } else if (this.pendingDir === -1) {
      if (luma <= this.extremum) {
        this.extremum = luma;
        this.extremumFrame = frameIdx;
      } else if (luma - this.extremum >= this.threshold && this.extremum < this.darkCap) {
        this._recordEdge(1, frameIdx, this.extremum, luma);
        this.pendingDir = 1;
        this.extremum = luma;
        this.extremumFrame = frameIdx;
      }
    }
  }

  _recordEdge(dir, frameIdx, darkLuma, brightLuma) {
    const delta = brightLuma - darkLuma;
    this.transitions.push({ frame: frameIdx, dir, delta, darkLuma, brightLuma });
    if (this.lastEdgeDir !== 0 && this.lastEdgeDir !== dir) {
      this.flashes.push({
        frame: frameIdx,
        startFrame: this.lastEdgeFrame,
        dir,
        delta: Number(delta.toFixed(4)),
        darkLuma: Number(darkLuma.toFixed(4)),
        brightLuma: Number(brightLuma.toFixed(4))
      });
      // Pair consumed so 2 opposing edges = 1 flash, 3 opposing edges = 1.5 -> wait for next pair
      this.lastEdgeDir = 0;
    } else {
      this.lastEdgeDir = dir;
      this.lastEdgeFrame = frameIdx;
      this.lastEdgeLuma = dir > 0 ? brightLuma : darkLuma;
    }
  }
}

function summarizeFlashes(flashes, fps, durationSec) {
  const winFrames = Math.max(1, Math.round(fps));
  let maxIn1s = 0;
  let worstWindowStart = 0;
  const hotWindows = [];

  let left = 0;
  for (let right = 0; right < flashes.length; right++) {
    while (flashes[right].frame - flashes[left].frame >= winFrames) left++;
    const count = right - left + 1;
    if (count > maxIn1s) {
      maxIn1s = count;
      worstWindowStart = flashes[left].frame / fps;
    }
    if (count >= 2) {
      hotWindows.push({
        startSec: Number((flashes[left].frame / fps).toFixed(3)),
        endSec: Number((flashes[right].frame / fps).toFixed(3)),
        flashes: count
      });
    }
  }

  const secCount = Math.max(1, Math.ceil(durationSec));
  const buckets = new Array(secCount).fill(0);
  for (const fl of flashes) {
    const b = Math.min(secCount - 1, Math.floor(fl.frame / fps));
    buckets[b]++;
  }
  const maxBucket = Math.max(0, ...buckets);

  // Deduplicate overlapping hotWindows to top 5 distinct seconds
  hotWindows.sort((a, b) => b.flashes - a.flashes || a.startSec - b.startSec);
  const top = [];
  for (const hw of hotWindows) {
    if (top.length >= 5) break;
    if (top.some((x) => Math.abs(x.startSec - hw.startSec) < 0.75)) continue;
    top.push(hw);
  }

  return {
    totalFlashes: flashes.length,
    maxFlashesInAny1sWindow: maxIn1s,
    worstWindowStartSec: Number(worstWindowStart.toFixed(3)),
    maxFlashesPerSecondBucket: maxBucket,
    topWindows: top
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const videoPath = path.resolve(ROOT, opts.video);
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video not found: ${videoPath}`);
  }

  const meta = probeVideo(videoPath);
  const w = opts.sampleW;
  const h = opts.sampleH;
  const frameBytes = w * h * 3;
  const halfW = w >> 1;
  const halfH = h >> 1;
  const qArea = halfW * halfH;
  const totalPixels = w * h;

  const fullTracker = new FlashTracker(opts.deltaThreshold, opts.darkCap);
  const quadTrackers = [
    new FlashTracker(opts.deltaThreshold, opts.darkCap),
    new FlashTracker(opts.deltaThreshold, opts.darkCap),
    new FlashTracker(opts.deltaThreshold, opts.darkCap),
    new FlashTracker(opts.deltaThreshold, opts.darkCap)
  ];

  let frameIdx = 0;
  let prevLuma = null;
  let minLuma = 1;
  let maxLuma = 0;
  const singleFrameSpikes = [];
  const blackFrames = [];
  const whiteBlowoutFrames = [];

  const ff = spawn('ffmpeg', [
    '-v', 'error',
    '-i', videoPath,
    '-vf', `scale=${w}:${h}:flags=area`,
    '-pix_fmt', 'rgb24',
    '-f', 'rawvideo',
    'pipe:1'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let ffErr = '';
  ff.stderr.on('data', (c) => { ffErr += c.toString(); });

  const processFrame = (buf) => {
    let sumAll = 0;
    const qSum = [0, 0, 0, 0];

    for (let y = 0; y < h; y++) {
      const qy = y < halfH ? 0 : 2;
      const rowOff = y * w * 3;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + x * 3;
        const lum =
          0.2126 * SRGB_TO_LIN[buf[idx]] +
          0.7152 * SRGB_TO_LIN[buf[idx + 1]] +
          0.0722 * SRGB_TO_LIN[buf[idx + 2]];
        sumAll += lum;
        qSum[qy + (x < halfW ? 0 : 1)] += lum;
      }
    }

    const mean = sumAll / totalPixels;
    if (mean < minLuma) minLuma = mean;
    if (mean > maxLuma) maxLuma = mean;

    const tSec = Number((frameIdx / meta.fps).toFixed(3));
    if (mean < 0.004) blackFrames.push({ frame: frameIdx, t: tSec, luma: Number(mean.toFixed(5)) });
    if (mean > 0.90) whiteBlowoutFrames.push({ frame: frameIdx, t: tSec, luma: Number(mean.toFixed(4)) });
    if (prevLuma !== null && Math.abs(mean - prevLuma) >= 0.15) {
      singleFrameSpikes.push({ frame: frameIdx, t: tSec, dL: Number((mean - prevLuma).toFixed(4)), from: Number(prevLuma.toFixed(4)), to: Number(mean.toFixed(4)) });
    }
    prevLuma = mean;

    fullTracker.push(mean, frameIdx);
    for (let q = 0; q < 4; q++) {
      quadTrackers[q].push(qSum[q] / qArea, frameIdx);
    }
    frameIdx++;
  };

  let carry = Buffer.alloc(0);
  await new Promise((resolve, reject) => {
    ff.stdout.on('data', (chunk) => {
      let data = carry.length > 0 ? Buffer.concat([carry, chunk]) : chunk;
      let offset = 0;
      while (offset + frameBytes <= data.length) {
        processFrame(data.subarray(offset, offset + frameBytes));
        offset += frameBytes;
      }
      carry = offset < data.length ? Buffer.from(data.subarray(offset)) : Buffer.alloc(0);
    });
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${ffErr}`));
    });
    ff.on('error', reject);
  });

  const durationSec = frameIdx / meta.fps;
  const fullSummary = summarizeFlashes(fullTracker.flashes, meta.fps, durationSec);
  const quadSummaries = quadTrackers.map((qt, i) => ({ quadrant: i, ...summarizeFlashes(qt.flashes, meta.fps, durationSec) }));
  const quadrantMaxIn1s = Math.max(...quadSummaries.map((q) => q.maxFlashesInAny1sWindow));

  const passed = fullSummary.maxFlashesInAny1sWindow <= opts.maxFlashes;
  const report = {
    ok: passed,
    video: videoPath,
    width: meta.width,
    height: meta.height,
    fps: Number(meta.fps.toFixed(3)),
    framesAnalyzed: frameIdx,
    durationSec: Number(durationSec.toFixed(3)),
    threshold: opts.deltaThreshold,
    darkCap: opts.darkCap,
    maxAllowedFlashesPerSec: opts.maxFlashes,
    lumaRange: { min: Number(minLuma.toFixed(5)), max: Number(maxLuma.toFixed(5)) },
    fullScreen: fullSummary,
    quadrantMaxFlashesIn1s: quadrantMaxIn1s,
    quadrants: quadSummaries.map((q) => ({ quadrant: q.quadrant, total: q.totalFlashes, maxIn1s: q.maxFlashesInAny1sWindow, worstStartSec: q.worstWindowStartSec })),
    singleFrameSpikes: singleFrameSpikes.slice(0, 12),
    singleFrameSpikeCount: singleFrameSpikes.length,
    blackFrameCount: blackFrames.length,
    blackFramesSample: blackFrames.slice(0, 8),
    whiteBlowoutFrameCount: whiteBlowoutFrames.length,
    whiteBlowoutSample: whiteBlowoutFrames.slice(0, 8)
  };

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(JSON.stringify(report, null, 2));
    console.log(passed
      ? `[flash_check] PASS: max full-screen flashes/s = ${fullSummary.maxFlashesInAny1sWindow} (limit ${opts.maxFlashes}/s), quadrant max = ${quadrantMaxIn1s}/s, black frames = ${blackFrames.length}, blowout frames = ${whiteBlowoutFrames.length}`
      : `[flash_check] FAIL: max full-screen flashes/s = ${fullSummary.maxFlashesInAny1sWindow} > limit ${opts.maxFlashes}/s (worst at ${fullSummary.worstWindowStartSec}s)`);
  }

  if (!passed) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[flash_check] FAILED:', err?.stack || err);
  process.exit(1);
});
