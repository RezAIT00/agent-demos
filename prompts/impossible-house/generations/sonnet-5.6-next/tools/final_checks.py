"""Checks on the finished files, and the stills / review frames cut from the finished MP4."""
import json, pathlib, subprocess, re, struct
import numpy as np
from scipy.io import wavfile
from PIL import Image, ImageDraw

root = pathlib.Path(__file__).resolve().parent.parent
mp4, wav = root / 'house.mp4', root / 'house.wav'
vdir, review, stills = root / 'checks' / 'verify', root / 'checks' / 'review', root / 'stills'
review.mkdir(parents=True, exist_ok=True); stills.mkdir(exist_ok=True)
run = lambda *a: subprocess.run(a, capture_output=True, check=True)
rep = {}

# ---- ffprobe --------------------------------------------------------------------
probe = json.loads(run('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', str(mp4)).stdout)
v = next(s for s in probe['streams'] if s['codec_type'] == 'video')
a = next(s for s in probe['streams'] if s['codec_type'] == 'audio')
pick = lambda d, ks: {k: d.get(k) for k in ks}
rep['video'] = pick(v, ['codec_name', 'profile', 'level', 'width', 'height', 'pix_fmt', 'r_frame_rate', 'avg_frame_rate', 'nb_frames', 'nb_read_frames', 'duration', 'start_time', 'bit_rate', 'color_space', 'color_transfer', 'color_primaries', 'color_range'])
rep['audio'] = pick(a, ['codec_name', 'profile', 'sample_rate', 'channels', 'channel_layout', 'duration', 'start_time', 'bit_rate'])
rep['container'] = pick(probe['format'], ['duration', 'size', 'bit_rate'])
rep['wav'] = json.loads(run('ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels,bits_per_sample,duration,duration_ts', '-of', 'json', str(wav)).stdout)['streams'][0]
rep['wav']['size'] = wav.stat().st_size
rep['html_bytes'] = (root / 'house.html').stat().st_size

# top-level atom order (faststart means moov comes before mdat)
atoms, data = [], mp4.read_bytes()
p = 0
while p + 8 <= len(data):
    size, tag = struct.unpack('>I4s', data[p:p + 8])
    if size == 1:
        size = struct.unpack('>Q', data[p + 8:p + 16])[0]
    atoms.append(tag.decode('latin1'))
    if size < 8:
        break
    p += size
rep['mp4_atoms'] = atoms
rep['faststart'] = atoms.index('moov') < atoms.index('mdat')

# ---- loudness, measured by ffmpeg -------------------------------------------------
def ebur(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = err[err.rindex('Summary:'):]
    return {'integrated_lufs': float(re.search(r'I:\s+(-?[\d.]+) LUFS', s).group(1)),
            'loudness_range_lu': float(re.search(r'LRA:\s+(-?[\d.]+) LU', s).group(1)),
            'true_peak_dbtp': float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', s).group(1))}
rep['loudness_wav'] = ebur(wav)
rep['loudness_mp4_aac'] = ebur(mp4)

# ---- is the AAC track the WAV, starting on the same instant? ------------------------------
raw = run('ffmpeg', '-v', 'error', '-i', str(mp4), '-map', '0:a', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-').stdout
dec = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
sr, ref = wavfile.read(wav)
ref = ref.astype(np.float64) / 2 ** 31
def lag(at, n=96000, reach=3000):
    x = ref[at:at + n].mean(axis=1)
    y = dec[max(0, at - reach): at + n + reach].mean(axis=1)
    off = at - max(0, at - reach)
    L = len(x) + len(y)
    c = np.fft.irfft(np.fft.rfft(y, L) * np.conj(np.fft.rfft(x, L)), L)
    cand = np.arange(-reach, reach + 1)
    vals = np.array([c[(off + k) % L] if 0 <= off + k < len(y) else -1e18 for k in cand])
    return int(cand[np.argmax(vals)])
m = min(len(dec), len(ref))
rep['av_alignment'] = {
    'decoded_aac_samples': len(dec), 'wav_samples': len(ref),
    'lag_samples_at_start': lag(0), 'lag_samples_mid': lag(48000 * 19), 'lag_samples_at_end': lag(48000 * 38 - 100),
    'rms_error_db_vs_wav': float(20 * np.log10(np.sqrt(((dec[:m] - ref[:m]) ** 2).mean()) / np.sqrt((ref[:m] ** 2).mean()))),
}

# ---- frames from the finished video -----------------------------------------------
def frame(n, out):
    run('ffmpeg', '-v', 'error', '-y', '-i', str(mp4), '-vf', f'select=eq(n\\,{n}),scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=rgb24', '-frames:v', '1', '-update', '1', str(out))
    return np.asarray(Image.open(out).convert('RGB')).astype(np.float64)

# the loop, as encoded: last frame -> first frame against ordinary neighbouring steps
fr = {n: frame(n, review / f'_n{n}.png') for n in [2396, 2397, 2398, 2399, 0, 1, 2, 3]}
step = lambda i, j: float(np.abs(fr[i] - fr[j]).mean())
rep['loop_in_encoded_video_mean_abs_step'] = {
    '2396-2397': step(2396, 2397), '2397-2398': step(2397, 2398), '2398-2399': step(2398, 2399),
    '2399-0 (the wrap)': step(2399, 0), '0-1': step(0, 1), '1-2': step(1, 2), '2-3': step(2, 3)}
for n in fr:
    (review / f'_n{n}.png').unlink()

times = [0.0] + [2.5 * k for k in range(1, 16)] + [2399 / 60]
tiles = []
for t in times:
    n = int(round(t * 60))
    out = review / f'mp4_t{t:06.2f}.png'
    frame(n, out)
    tiles.append((t, Image.open(out).convert('RGB').resize((640, 360), Image.LANCZOS)))
cols = 3
sheet = Image.new('RGB', (cols * 644, ((len(tiles) + cols - 1) // cols) * 364), (0, 0, 0))
for i, (t, im) in enumerate(tiles):
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 74, 18], fill=(0, 0, 0)); d.text((6, 4), f't={t:6.3f}', fill=(255, 230, 180))
    sheet.paste(im, ((i % cols) * 644, (i // cols) * 364))
sheet.save(review / 'review_sheet.png')

shots = [('01_bigger_inside_corridor', 4.55), ('02_gravity_court_and_cat', 17.8), ('03_aqueduct_waterfall', 20.95),
         ('04_endless_staircase_special_viewpoint', 32.66), ('05_room_that_contains_itself', 35.45),
         ('06_impossible_triangle', 37.55), ('07_flying_into_the_tabletop_model', 38.62)]
for f in stills.glob('*.png'):
    f.unlink()
rep['stills'] = []
for name, t in shots:
    n = int(round(t * 60))
    frame(n, stills / f'{name}.png')
    rep['stills'].append({'file': f'stills/{name}.png', 'frame': n, 't': round(n / 60, 3)})
# the loop join: the last and the first frame of the video, side by side
last = Image.fromarray(frame(2399, review / '_a.png').astype(np.uint8)); first = Image.fromarray(frame(0, review / '_b.png').astype(np.uint8))
pair = Image.new('RGB', (1920, 546), (0, 0, 0))
pair.paste(last.resize((958, 539), Image.LANCZOS), (0, 4)); pair.paste(first.resize((958, 539), Image.LANCZOS), (962, 4))
pair.save(stills / '08_loop_join_frame2399_then_frame0.png')
rep['stills'].append({'file': 'stills/08_loop_join_frame2399_then_frame0.png', 'frame': [2399, 0]})
(review / '_a.png').unlink(); (review / '_b.png').unlink()

(vdir / 'final_checks.json').write_text(json.dumps(rep, indent=1))
print(json.dumps(rep, indent=1))
