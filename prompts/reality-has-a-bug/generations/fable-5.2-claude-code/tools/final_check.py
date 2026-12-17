# Every check that can be made on the delivered files themselves.   python tools/final_check.py [reality_bug.mp4 ...]
import subprocess, sys, json, re, os, numpy as np
def out(a): return subprocess.run(a, capture_output=True)
for f in sys.argv[1:] or ['reality_bug.mp4', 'reality_bug_x.mp4']:
    print('=====', f, round(os.path.getsize(f) / 1e6, 2), 'MB'); j = json.loads(out(['ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', f]).stdout)
    for s in j['streams']: print(s['codec_type'], s['codec_name'], s.get('profile'), s.get('pix_fmt', ''), s.get('width', ''), s.get('height', ''), s.get('r_frame_rate', ''), 'color', s.get('color_space', ''), s.get('color_range', ''), 'rate', s.get('sample_rate', ''), 'dur', s.get('duration'), 'frames read', s.get('nb_read_frames'), 'kbit/s', int(s.get('bit_rate', 0)) // 1000)
    e = out(['ffmpeg', '-v', 'warning', '-xerror', '-i', f, '-f', 'null', '-']); print('full decode: exit', e.returncode, 'messages', repr(e.stderr.decode()[:300]))
    b = open(f, 'rb').read(4 << 20); print('faststart (moov before mdat):', 0 < b.find(b'moov') < (b.find(b'mdat') if b.find(b'mdat') > 0 else 1 << 60))
    l = out(['ffmpeg', '-hide_banner', '-i', f, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.decode(); l = l[l.rindex('Summary'):]; print('loudness', re.search(r'I:\s+(\S+) LUFS', l)[1], 'LUFS, range', re.search(r'LRA:\s+(\S+) LU', l)[1], 'LU, true peak', re.search(r'Peak:\s+(\S+) dBFS', l)[1], 'dBTP')
    a = np.frombuffer(out(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-']).stdout, np.float32).reshape(-1, 2); pk = np.abs(a).max(1); z = pk[int(54.20 * 48000):int(55.45 * 48000)]; nz = np.nonzero(pk[int(54.3 * 48000):] > 1e-3)[0][0] / 48000 + 54.3
    print('audio', len(a) / 48000, 's; silence 54.20-55.45 s: peak', float(z.max()), 'nonzero samples', int((z > 0).sum()), '; first sound after it at', round(nz, 4), 's')
w = np.abs(__import__('scipy.io.wavfile', fromlist=['x']).read('soundtrack.wav')[1]).max(1); i0, i1 = int(54.17 * 48000), int(55.5 * 48000) - 1; print('soundtrack.wav', len(w) / 48000, 's; 54.17-55.50 s peak sample', w[i0:i1].max())
