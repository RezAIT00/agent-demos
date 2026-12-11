import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

// 11 x 240 and 1 x 239 original frames. The twelfth duration overrides MP4's
// millisecond rounding. ffconcat outpoint compares DTS, so cut halfway between
// x264's first two packets (-2/60 and -1/60) to reuse exactly the initial IDR.
export function loopList(parts) {
  assert.equal(parts.length, 12);
  const files = parts.map(name => {
    assert.match(name, /^[A-Za-z0-9_-]+\.mp4$/);
    return "file '" + name + "'";
  });
  return [...files, 'duration 3.983333', files[0], 'outpoint -0.025', ''].join('\n');
}

function run(binary, args) {
  return execFileSync(binary, ['-v', 'error', ...args], {
    encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024
  });
}

export function verifyLoop(movie) {
  const {streams: [v], packets} = JSON.parse(run('ffprobe', [
    '-select_streams', 'v:0', '-show_entries',
    'stream=time_base,duration_ts,nb_frames,pix_fmt:packet=pts,dts,duration,flags',
    '-of', 'json', movie
  ]));
  assert.equal(v.pix_fmt, 'yuv420p');
  assert.equal(v.time_base, '1/60000');
  assert.equal(v.duration_ts, 2880000);
  assert.equal(+v.nb_frames, 2880);
  assert.equal(packets.length, 2880);
  // DTS increases in file order. B frames reorder PTS into display order.
  const pts = packets.map(p => p.pts).sort((a, b) => a - b);
  packets.forEach((p, i) => {
    assert.equal(p.dts, (i - 2) * 1000, 'Unexpected DTS at packet ' + i);
    assert.equal(p.duration, 1000, 'Unexpected packet duration at ' + i);
    assert.equal(pts[i], i * 1000, 'Missing or repeated PTS at frame ' + i);
  });
  for (const i of [0, 2879]) {
    assert.equal(packets[i].pts, i * 1000);
    assert.match(packets[i].flags, /K/);
  }

  // Decode linearly once, selecting by frame number before converting to RGB.
  const out = run('ffmpeg', [
    '-nostdin', '-xerror', '-i', movie, '-filter_complex',
    "[0:v:0]select='eq(n,0)+eq(n,2879)',split=2[y][r];[r]format=rgb24[rgb]",
    '-map', '[y]', '-map', '[rgb]', '-fps_mode', 'passthrough',
    '-f', 'framehash', '-hash', 'sha256', '-'
  ]);
  const rows = out.trim().split(/\r?\n/).filter(s => /^\d/.test(s)).map(s => s.split(/,\s*/));
  const hashes = {};
  ['yuv420p', 'rgb24'].forEach((fmt, stream) => {
    const ends = rows.filter(r => +r[0] === stream);
    assert.deepEqual(ends.map(r => +r[2]), [0, 2879], fmt + ' frame timestamps');
    assert.match(ends[0][5], /^[0-9a-f]{64}$/);
    assert.equal(ends[0][5], ends[1][5], 'Loop mismatch in ' + fmt);
    hashes[fmt] = ends[0][5];
  });
  return hashes;
}
