#!/usr/bin/env bash
# Everything that is checked on the delivered files. Run after render.mjs.
set -e
cd "$(dirname "$0")/.."
echo "=== orchestra.html unchanged since before the render"
sha256sum -c qa/html_sha256_before_render.txt
echo "=== ffprobe"
ffprobe -v error -count_frames -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,start_time,sample_rate,channels,bit_rate,color_space,color_primaries,color_transfer,color_range -show_entries format=duration,size,bit_rate -of default=noprint_wrappers=1 orchestra.mp4 | tee qa/ffprobe_mp4.txt
ffprobe -v error -show_entries stream=codec_name,sample_rate,channels,bits_per_sample,duration_ts,duration -show_entries format=size -of default=noprint_wrappers=1 orchestra.wav | tee qa/ffprobe_wav.txt
python - <<'EOF'
import struct
d = open('orchestra.mp4', 'rb').read(); off = 0; order = []
while off < len(d):
    n = struct.unpack('>I', d[off:off + 4])[0]; t = d[off + 4:off + 8].decode('latin1')
    if n == 1: n = struct.unpack('>Q', d[off + 8:off + 16])[0]
    if n < 8: break
    order.append(t); off += n
print('mp4 box order (faststart = moov before mdat):', order)
EOF
echo "=== loudness (ebur128)"
for f in orchestra.wav orchestra.mp4; do echo "$f"; ffmpeg -hide_banner -nostats -i "$f" -map 0:a -af ebur128=peak=true -f null - 2>&1 | sed -n '/Summary/,$p' | grep -E "I:|LRA:|Peak:"; done | tee qa/loudness.txt
echo "=== muxed audio against the WAV"
ffmpeg -y -v error -i orchestra.mp4 -map 0:a -c:a pcm_s24le qa/mp4_audio.wav
python - <<'EOF' | tee qa/av_sync.txt
import numpy as np
def read(p):
    b = open(p, 'rb').read(); i = b.find(b'data'); n = int.from_bytes(b[i + 4:i + 8], 'little')
    raw = np.frombuffer(b[i + 8:i + 8 + n], np.uint8); raw = raw[:len(raw) // 3 * 3].reshape(-1, 3).astype(np.int32)
    v = raw[:, 0] | (raw[:, 1] << 8) | (raw[:, 2] << 16); v = np.where(v & 0x800000, v - 0x1000000, v)
    return (v.reshape(-1, 2) / 8388608.0).mean(1)
a, b = read('orchestra.wav'), read('qa/mp4_audio.wav')
print('wav samples', len(a), '| samples decoded from mp4', len(b), '(trailing AAC frame padding)')
for name, t0 in (('start', 0.4), ('theme', 9.0), ('groove', 21.0), ('climax', 37.3), ('end', 42.2)):
    s, n = int(t0 * 48000), 96000
    x = a[s:s + n]; best = (-2, 0)
    for d in range(-4800, 4801):
        y = b[s + d:s + d + n]
        if s + d < 0 or len(y) < n: continue
        r = float(np.dot(x, y) / np.sqrt(np.dot(x, x) * np.dot(y, y) + 1e-20))
        if r > best[0]: best = (r, d)
    print(f'{name:7s} {t0:5.1f}-{t0 + 2:4.1f} s: lag {best[1]:+d} samples, correlation {best[0]:.5f}')
EOF
echo "=== soundtrack measurements (WAV, then the audio decoded from the MP4)"
cd tools
node audio_checks.mjs ../qa/mp4_audio.wav > /dev/null && mv ../qa/audio_checks.json ../qa/audio_checks_mp4.json
node audio_checks.mjs > ../qa/audio_checks.txt
python - <<'EOF'
import json
for n in ('audio_checks.json', 'audio_checks_mp4.json'):
    d = json.load(open('../qa/' + n)); l = d['lpcOnset']; t = d['thresholdOnset']
    print(f"{n:22s} clipped {d['clippedSamples']} peak {d['samplePeakDb']:.2f} dBFS dc {max(map(abs, d['dc'])):.1e} | outlier steps {d['outlierSteps']} (not at a collision: {d['outlierStepsNotAtACollision']}) | quiet windows {d['windowsBelowMinus70dB']}")
    print(f"{'':22s} LPC onset {l['detected']}/{l['strikeInstants']} worst {l['worstMs']:.3f} p99 {l['p99Ms']:.3f} median {l['medianMs']:.3f} ms ({l['worstCases'][0]}) | threshold n={t['strikes']} worst {t['worstMs']:.3f} median {t['medianMs']:.3f}")
for p in json.load(open('../qa/audio_checks.json'))['pitch']:
    print(f"  {p['key']:10s} intended {p['intendedHz']:8.2f}  mix {p['mixCents']:+7.2f} c  solo {p['soloCents']:+6.2f} c")
EOF
echo "=== spectrograms and score plot"
mkdir -p ../qa/spectrograms
python spectro.py ../orchestra.wav ../qa/collision_log.json
python -c "
from PIL import Image
names=['intro','theme','groove-a','groove-b','build-climax','resolution']
ims=[Image.open('../qa/spectrograms/'+n+'.png').convert('RGB').resize((1000,512), Image.LANCZOS) for n in names]
s=Image.new('RGB',(2000,1536),(255,255,255))
for i,im in enumerate(ims): s.paste(im,((i%2)*1000,(i//2)*512))
s.save('../qa/spectrograms/all_sections.png')"
python plot.py
echo "=== picture against collisions and audio (from the MP4 pixels)"
node project_hits.mjs
python video_sync.py
echo "=== review frames from the MP4 and stills"
cd ..
rm -rf qa/final_frames qa/dense stills && mkdir -p qa/final_frames qa/dense stills
grab() { ffmpeg -v error -i orchestra.mp4 -vf "select=eq(n\,$1)" -vsync 0 -frames:v 1 "$2"; }
for n in 0 150 300 450 600 750 900 1050 1200 1350 1500 1650 1800 1950 2100 2250 2400 2550 2699; do grab $n "qa/final_frames/t$(python -c "print('%06.3f' % ($n/60))").png"; done
grab 76 stills/01_first_ball.png
grab 672 stills/02_reveal.png
grab 978 stills/03_groove.png
grab 1088 stills/04_macro_impact_snare.png
grab 1278 stills/05_bar_staircase_run.png
grab 2251 stills/06_gong_climax.png
grab 2460 stills/07_balls_roll_home.png
grab 2699 stills/08_final_frame.png
ffmpeg -v error -i orchestra.mp4 -vf "select=not(mod(n\,15)),scale=320:180" -vsync 0 qa/dense/f%04d.png
python -c "
import os
for f in sorted(os.listdir('qa/dense')):
    os.rename('qa/dense/'+f, 'qa/dense/t%06.3f.png' % ((int(f[1:5])-1)*15/60))"
cd tools
python sheet.py ../qa/final_frames ../qa/sheet_final
python sheet6.py ../qa/dense ../qa/sheet_dense
ls ../stills
echo "=== verification complete"
