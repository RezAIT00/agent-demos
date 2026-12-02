"""Numeric checks on the soundtrack.
    python audio_checks.py house.wav house.json checks/verify
Loop join, clicks, clipping, DC, silence, and the alignment of sound onsets with visual events."""
import sys, json, pathlib
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt

wav, info_path, vdir = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
sr, raw = wavfile.read(wav)
assert raw.dtype == np.int32, 'expected 24-bit PCM'
x = raw.astype(np.float64) / 2 ** 31
N = len(x)
rep = {'file': pathlib.Path(wav).name, 'sample_rate': sr, 'channels': x.shape[1], 'frames': N, 'seconds': N / sr}
db = lambda v: float(20 * np.log10(max(v, 1e-12)))

# ---- level sanity ----------------------------------------------------------
rep['sample_peak_dbfs'] = db(np.abs(x).max())
rep['clipped_samples'] = int((np.abs(x) >= 0.999).sum())
rep['dc_offset'] = [float(v) for v in x.mean(axis=0)]
win = int(0.1 * sr)
rms = np.sqrt(np.array([(x[i:i + win] ** 2).mean() for i in range(0, N - win + 1, win // 2)]))
rep['quietest_100ms_dbfs'] = db(rms.min())
rep['quietest_100ms_at_s'] = float(np.argmin(rms) * win / 2 / sr)
rep['silent_100ms_windows_below_-60dbfs'] = int((20 * np.log10(rms + 1e-12) < -60).sum())

# ---- the join: play it twice and look at the seam ----------------------------
two = np.vstack([x, x])
J = N                                            # first sample of the second lap
d1 = np.abs(np.diff(two, axis=0)).max(axis=1)
d2 = np.abs(np.diff(two, n=2, axis=0)).max(axis=1)
def rank(arr, v):
    return float((arr < v).mean() * 100)
join_d1 = d1[J - 1]; join_d2 = d2[J - 2:J].max()
rep['join'] = {
    'sample_before': [float(v) for v in two[J - 1]], 'sample_after': [float(v) for v in two[J]],
    'step_at_join': float(join_d1), 'step_percentile_among_all_steps': rank(d1, join_d1),
    'largest_step_anywhere': float(d1.max()), 'largest_step_at_s': float(np.argmax(d1) / sr % (N / sr)),
    'second_difference_at_join': float(join_d2), 'second_difference_percentile': rank(d2, join_d2),
}
# click detector: second difference against its own local level (+-5 ms)
def click_score(i, half=240):
    seg = d2[i - half:i + half]
    return float(d2[i - 2:i + 2].max() / (np.sqrt((seg ** 2).mean()) + 1e-9))
scores = [click_score(i) for i in range(1000, 2 * N - 1000, 4801)]
rep['join']['click_score_at_join'] = click_score(J - 1)
rep['join']['click_score_median_elsewhere'] = float(np.median(scores))
rep['join']['click_score_99th_percentile_elsewhere'] = float(np.percentile(scores, 99))
# level: 50 ms either side, compared with every other bar line (the join is itself a bar line)
def jump(at, w=int(0.05 * sr)):
    a = np.sqrt((two[at - w:at] ** 2).mean()); b = np.sqrt((two[at:at + w] ** 2).mean())
    return db(b) - db(a)
bars = [jump(int(round(2.5 * k * sr)) + N) for k in range(1, 16)]
rep['join']['level_step_db_50ms'] = jump(J)
rep['join']['level_step_db_at_other_bar_lines_min_max'] = [float(min(bars)), float(max(bars))]
w4 = int(0.4 * sr)
rep['join']['loudness_400ms_before_after_dbfs'] = [db(np.sqrt((two[J - w4:J] ** 2).mean())), db(np.sqrt((two[J:J + w4] ** 2).mean()))]

# ---- rhythm: does the beat carry straight through the join? ------------------
solo = lambda name: np.fromfile(vdir / f'solo_{name}.f32', dtype=np.float32).astype(np.float64)
music = solo('music')
sos = butter(4, 1500, 'highpass', fs=sr, output='sos')
hp = np.abs(sosfiltfilt(sos, np.concatenate([music, music])))
k = int(0.002 * sr)
env = np.convolve(hp, np.ones(k) / k, mode='same')
def onset_near(t, before=0.03, after=0.045):
    i0, i1 = int((t - before) * sr), int((t + after) * sr)
    seg = env[i0:i1]
    rise = seg[96:] - seg[:-96]                  # steepest 2 ms rise
    return (i0 + int(np.argmax(rise)) + 48) / sr
grid = [40 + 0.625 * j for j in range(-6, 7)]    # beats either side of the join
offs = [(onset_near(t) - t) * 1000 for t in grid]
inter = np.diff([onset_near(t) for t in grid]) * 1000
rep['rhythm_across_join'] = {
    'beat_ms': 625.0, 'beat_onset_offsets_ms': [round(o, 2) for o in offs],
    'beat_intervals_ms': [round(float(v), 2) for v in inter],
    'interval_spanning_join_ms': round(float(inter[5]), 2),
}

# ---- sound against picture ----------------------------------------------------
pc = json.loads((vdir / 'picture_checks.json').read_text())
vis = pc['visualEvents']; room = pc['cameraRoomByFrame']
need = {'clock': ('tick', {'library', 'gallery'}), 'splash': ('splash', {'roof'}), 'drip': ('drip', {'roof'}), 'paws': ('paw', {'gravity'})}
sync = {}
for name, (key, rooms) in need.items():
    s = solo(name)
    if name == 'drip':
        s = sosfiltfilt(butter(4, [800, 3500], 'bandpass', fs=sr, output='sos'), s)
    a = np.abs(s)
    e = np.maximum.reduce([np.roll(a, i) for i in range(0, 24, 3)])   # 0.5 ms peak hold
    offsets, rows = [], []
    for t in vis[key]:
        f = int(round(t * 60)) % 2400
        if room[f] not in rooms:                  # event happens in a room the camera is not in
            continue
        i = int(round(t * sr))
        idx = lambda lo, hi: np.arange(i + int(lo * sr), i + int(hi * sr)) % len(s)
        after = idx(-0.022, 0.06)
        peak = e[after].max()
        base = np.percentile(e[idx(-0.06, -0.024)], 95)
        if peak < 10 ** (-62 / 20) or peak < base * 2.2:   # inaudible, or buried under the previous one
            continue
        thr = base + 0.22 * (peak - base)
        first = after[np.argmax(e[after] > thr)]
        off = ((first - i + len(s) // 2) % len(s) - len(s) // 2) / sr * 1000
        offsets.append(off); rows.append((round(t, 4), room[f], round(float(off), 2)))
    sync[name] = {
        'visual_events_in_loop': len(vis[key]), 'measured_where_audible': len(offsets),
        'mean_offset_ms': round(float(np.mean(offsets)), 2) if offsets else None,
        'worst_offset_ms': round(float(max(offsets, key=abs)), 2) if offsets else None,
        'p95_abs_offset_ms': round(float(np.percentile(np.abs(offsets), 95)), 2) if offsets else None,
        'rows': rows,
    }
# the doorway breaths are swells, not onsets: compare their loudest moment with the crossing
rep['sync'] = sync
allw = [abs(v['worst_offset_ms']) for v in sync.values() if v['worst_offset_ms'] is not None]
rep['worst_audio_visual_offset_ms'] = max(allw) if allw else None
(vdir / 'audio_checks.json').write_text(json.dumps(rep, indent=1))
brief = dict(rep); brief['sync'] = {k: {kk: vv for kk, vv in v.items() if kk != 'rows'} for k, v in sync.items()}
print(json.dumps(brief, indent=1))
