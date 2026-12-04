import { execFileSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MP4 = path.join(ROOT, 'titan-mech.mp4');
const HTML = path.join(ROOT, 'titan-mech.html');
const AUDIT_DIR = path.join(__dirname, 'audit');
fs.mkdirSync(AUDIT_DIR, { recursive: true });

// 1. Extract every required audit frame directly from final titan-mech.mp4
const auditFrames = [
  { name: 'audit_00_0.0s.png',  idx: 0 },
  { name: 'audit_01_1.5s.png',  idx: 90 },
  { name: 'audit_02_3.0s.png',  idx: 180 },
  { name: 'audit_03_4.5s.png',  idx: 270 },
  { name: 'audit_04_6.0s.png',  idx: 360 },
  { name: 'audit_05_7.5s.png',  idx: 450 },
  { name: 'audit_06_9.0s.png',  idx: 540 },
  { name: 'audit_07_10.5s.png', idx: 630 },
  { name: 'audit_08_12.0s.png', idx: 720 },
  { name: 'audit_09_13.5s.png', idx: 810 },
  { name: 'audit_10_last.png',  idx: 899 },
];

for (const f of fs.readdirSync(AUDIT_DIR)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(AUDIT_DIR, f));
}

const selectExpr = auditFrames.map(f => `eq(n\\,${f.idx})`).join('+');
const tmpPattern = path.join(AUDIT_DIR, 'tmp_%02d.png');

execFileSync('ffmpeg', [
  '-y', '-i', MP4,
  '-vf', `select='${selectExpr}'`,
  '-fps_mode', 'vfr',
  tmpPattern
], { stdio: 'pipe' });

auditFrames.forEach((f, i) => {
  const src = path.join(AUDIT_DIR, `tmp_${String(i + 1).padStart(2, '0')}.png`);
  const dst = path.join(AUDIT_DIR, f.name);
  fs.renameSync(src, dst);
});
console.log(`Extracted ${auditFrames.length} audit frames from final titan-mech.mp4 into ${AUDIT_DIR}`);

// 2. Render waveform PNG with 1-second grid lines (120 px per second across 1800px width)
const wavePath = path.join(AUDIT_DIR, 'waveform.png');
const gridLines = [];
for (let s = 1; s < 15; s++) {
  const x = s * 120;
  // Redact act cuts (5s, 8.5s->1020, 11s, 13s) in distinct colors!
  const col = (s === 5 || s === 11 || s === 13) ? '0xff5555@0.65' : '0xffffff@0.28';
  gridLines.push(`drawbox=x=${x}:y=0:w=2:h=480:color=${col}:t=fill`);
}
// Act 2->3 cut at 8.5s = 1020px
gridLines.push(`drawbox=x=1020:y=0:w=2:h=480:color=0xff5555@0.65:t=fill`);
// Key footfall acoustic arrival markers in bright yellow (0.42s, 2.25s, 5.91s, 6.79s, 7.89s, 9.15s, 10.25s, 11.17s, 12.27s, 13.60s)
const impactTimes = [0.417, 1.450, 2.250, 2.950, 3.250, 3.950, 5.905, 6.793, 7.890, 9.150, 10.250, 11.165, 12.265, 13.600];
for (const it of impactTimes) {
  const x = Math.round(it * 120);
  gridLines.push(`drawbox=x=${x}:y=0:w=2:h=34:color=0xffdd33@0.95:t=fill`);
}

execFileSync('ffmpeg', [
  '-y', '-i', MP4,
  '-filter_complex',
  `[0:a]showwavespic=s=1800x480:split_channels=1:colors=0x38d9ff|0xff9c42:scale=lin,format=rgb24,${gridLines.join(',')}[out]`,
  '-map', '[out]',
  '-frames:v', '1',
  wavePath
], { stdio: 'pipe' });
console.log(`Rendered annotated stereo audio waveform to ${wavePath}`);

// 3. Pure-code compliance audit & exact line count on titan-mech.html
const htmlText = fs.readFileSync(HTML, 'utf8');
const lines = htmlText.split(/\r?\n/);
const checks = [
  { name: 'Math.random',       re: /Math\.random\b/g },
  { name: 'fetch(',            re: /\bfetch\s*\(/g },
  { name: 'XMLHttpRequest',    re: /\bXMLHttpRequest\b/g },
  { name: 'http:// or https://', re: /https?:\/\//gi },
  { name: 'data: URI',         re: /["'`]data:/gi },
  { name: 'external <script src>', re: /<script[^>]+src=/gi },
  { name: 'external <link href>',  re: /<link[^>]+href=/gi },
  { name: 'ES import',         re: /^\s*import\s+/gm },
  { name: 'WebSocket',         re: /\bWebSocket\b/g },
];

console.log('\n=== PURE-CODE COMPLIANCE AUDIT ===');
console.log(`File: ${HTML}`);
console.log(`Exact line count: ${lines.length}`);
console.log(`File size: ${(fs.statSync(HTML).size / 1024).toFixed(1)} KB`);
let anyFail = false;
for (const c of checks) {
  const matches = htmlText.match(c.re) || [];
  console.log(`  ${c.name.padEnd(24)}: ${matches.length === 0 ? 'PASS (0)' : 'FAIL (' + matches.length + ')'}`);
  if (matches.length > 0) anyFail = true;
}
if (anyFail) process.exit(1);
console.log('ALL PURE-CODE CHECKS PASSED!');
