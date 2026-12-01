"""Audio sync verification.
1 the AAC stream is bit-identical to the source (stream copy) in both deliverables
2 every audio packet has the same timestamp as in the source; audio starts at 0
3 decoded PCM is sample-identical, and windowed cross-correlation around every key hit gives lag 0
4 the audio-vs-video end offset equals the source's (+49 ms)
5 anchor map: for each cut / hit, the nearest audio onset, measured independently on both files
usage: python sync.py  -> ../../render/sync.json and render/anchors.md"""
import hashlib, json, os, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
FILES = {'original': os.path.join(ROOT, 'source', 'whopper-original.mp4'), 'recreation': os.path.join(ROOT, 'recreation.mp4'), 'comparison': os.path.join(ROOT, 'comparison.mp4')}
FPS = 24000 / 1001
SR = 44100

def run(args, binary=False):
    return subprocess.run(args, capture_output=True, check=True, text=not binary).stdout

def adts_md5(p):
    return hashlib.md5(run(['ffmpeg', '-v', 'error', '-i', p, '-map', '0:a:0', '-c', 'copy', '-f', 'adts', '-'], True)).hexdigest()

def packets(p):
    out = run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'packet=pts_time,size', '-of', 'csv=p=0', p])
    return [tuple(l.split(',')[:2]) for l in out.split()]

def pcm(p):
    raw = run(['ffmpeg', '-v', 'error', '-i', p, '-map', '0:a:0', '-f', 'f32le', '-acodec', 'pcm_f32le', '-'], True)
    return np.frombuffer(raw, np.float32).reshape(-1, 2)

def stream(p, kind):
    j = json.loads(run(['ffprobe', '-v', 'error', '-select_streams', kind, '-show_entries', 'stream=start_time,duration,nb_frames', '-of', 'json', p]))
    return j['streams'][0]

def onsets(x):
    m = x.mean(1); N, H = 1024, 256
    n = 1 + (len(m) - N) // H
    w = np.hanning(N)
    S = np.abs(np.fft.rfft(np.stack([m[i * H:i * H + N] for i in range(n)]) * w, axis=1))
    L = np.log1p(S * 50)
    flux = np.concatenate([[0], np.maximum(0, np.diff(L, axis=0)).sum(1)])
    t = (np.arange(n) * H + N / 2) / SR
    out = []; W = int(0.25 * SR / H)
    for i in range(3, n - 3):
        loc = flux[max(0, i - W):i + W]
        if flux[i] == flux[i - 3:i + 4].max() and flux[i] > np.median(loc) + 1.2 * loc.std() and flux[i] > 40:
            if not out or t[i] - out[-1][0] > 0.08:
                out.append((float(t[i]), float(flux[i])))
    return out

# (frame, what is on screen, sung words at that moment)
ANCHORS = [
    (0, 'broiler, fire builds', '(instrumental intro)'), (24, 'cut: hero burger', '"Whopper" 1'), (36, 'stripe road starts to rise', ''),
    (41, 'cut: orange WHOPPER card', '"Whopper" 2'), (55, 'cut: brown WHOPPER, three burgers', '"Whopper" 3'), (69, 'cut: red WHOPPER, four burgers', '"Whopper" 4'),
    (83, 'cut: JUNIOR', '"Junior"'), (96, 'cut: DOUBLE', '"Double"'), (108, 'cut: TRIPLE rows slam in', '"Triple"'), (129, '8-colour crown wipe starts', '"Whopper"'),
    (135, 'wipe covers, grill behind', ''), (159, 'cut: bun face', '"...with"'), (162, 'cut: patty', ''), (165, 'cut: cheese', '"perfect"'), (168, 'cut: pickles', ''),
    (171, 'cut: sauces + onion rings fall', '"toppers"'), (191, 'cut: burners ignite', '"I"'), (203, 'cut: patty side macro', '"rule this"'), (217, 'cut: spatula', '"day"'),
    (234, 'horizontal crown wipe enters', ''), (247, 'lettuce', '"Lettuce"'), (258, 'cut: mayo', '"mayo"'), (272, 'cut: pickles', '"pickle"'), (287, 'cut: ketchup', '"ketchup"'),
    (304, 'VHS rewind starts', "\"it's okay\""), (338, 'vertical stripes rise', '"if I"'), (347, 'stripe whip to wrapper', '"don\'t want that"'),
    (380, 'cut: bacon falls', '"or Bacon"'), (411, 'cut: bacon macro', '"any"'), (436, 'cut: counter push-in', '"my way"'), (464, 'cut: layer macro', '"You"'),
    (478, 'cut: crown macro', '"rule"'), (491, 'cut: dark layer macro', '"you\'re seizing"'), (511, 'vertical stripes rise', ''), (521, 'stripe whip to porch', '"the day"'),
    (565, 'end stripes appear', ''), (576, 'end tray enters', '"At BK"'), (608, 'HOME lands', ''), (622, 'WHOPPER lands', '"have it your way"'),
    (659, 'cut to black: logo ident', '"way"'), (663, 'logo flash-in', '"You"'), (666, 'fireball', '"rule!"'),
]

def main():
    res = {}
    md5 = {k: adts_md5(v) for k, v in FILES.items()}
    res['aacMd5'] = md5
    res['aacIdentical'] = len(set(md5.values())) == 1
    print('AAC stream md5:', md5, '-> identical' if res['aacIdentical'] else '-> DIFFERENT')
    pk = {k: packets(v) for k, v in FILES.items()}
    res['packets'] = {k: len(v) for k, v in pk.items()}
    res['packetTimestampsIdentical'] = pk['original'] == pk['recreation'] == pk['comparison']
    res['firstAudioPts'] = {k: v[0][0] for k, v in pk.items()}
    print('audio packets:', res['packets'], '| timestamps+sizes identical:', res['packetTimestampsIdentical'], '| first pts:', res['firstAudioPts'])
    dur = {}
    for k, v in FILES.items():
        a, b = stream(v, 'a:0'), stream(v, 'v:0')
        dur[k] = {'videoStart': float(b['start_time']), 'audioStart': float(a['start_time']), 'video': float(b['duration']), 'audio': float(a['duration']),
                  'audioMinusVideoMs': round((float(a['duration']) - float(b['duration'])) * 1000, 3)}
        print('%-10s video %.6f s  audio %.6f s  audio-video %+.3f ms  starts v=%.3f a=%.3f' % (k, dur[k]['video'], dur[k]['audio'], dur[k]['audioMinusVideoMs'], dur[k]['videoStart'], dur[k]['audioStart']))
    res['durations'] = dur
    x = {k: pcm(v) for k, v in FILES.items()}
    res['pcmSamples'] = {k: int(len(v)) for k, v in x.items()}
    res['pcmIdentical'] = all(x[k].shape == x['original'].shape and np.array_equal(x[k], x['original']) for k in x)
    print('decoded PCM: samples', res['pcmSamples'], '| sample-identical:', res['pcmIdentical'])
    # windowed cross-correlation at every anchor (+-0.35 s window, search +-60 ms)
    lags = []
    o = x['original'].mean(1); r = x['recreation'].mean(1)
    for f, what, words in ANCHORS:
        c = int(f / FPS * SR); a, b = max(0, c - 15435), min(len(o) - 3000, c + 15435)
        seg = o[a:b]; best = (0, -1e18)
        for L in range(-2646, 2647, 1):
            if a + L < 0 or b + L > len(r): continue
            s = float(np.dot(seg, r[a + L:b + L]))
            if s > best[1]: best = (L, s)
        lags.append(best[0])
    res['xcorrLagSamples'] = lags
    print('cross-correlation lag at %d anchors (samples): min %d, max %d' % (len(lags), min(lags), max(lags)))
    on_o, on_r = onsets(x['original']), onsets(x['recreation'])
    rows = []
    for f, what, words in ANCHORS:
        t = f / FPS
        def near(on):
            cand = [(abs(a - t), a, s) for a, s in on if abs(a - t) <= 0.15]
            if not cand: return None
            strong = max(cand, key=lambda c: c[2] / (1 + 8 * c[0]))
            return strong[1]
        a, b = near(on_o), near(on_r)
        rows.append({'frame': f, 'time': round(t, 3), 'picture': what, 'words': words, 'onsetOriginal': None if a is None else round(a, 3),
                     'onsetRecreation': None if b is None else round(b, 3), 'offsetMs': None if a is None else int(round((a - t) * 1000))})
    res['anchors'] = rows
    res['onsetsMatch'] = all(v['onsetOriginal'] == v['onsetRecreation'] for v in rows)
    json.dump(res, open(os.path.join(ROOT, 'render', 'sync.json'), 'w'), indent=1)
    with open(os.path.join(ROOT, 'render', 'anchors.md'), 'w', encoding='utf-8') as fh:
        fh.write('| frame | time (s) | picture event | sung at that point | audio onset, original (s) | audio onset, recreation (s) | onset minus picture (ms) |\n|---:|---:|---|---|---:|---:|---:|\n')
        for v in rows:
            fh.write('| %d | %.3f | %s | %s | %s | %s | %s |\n' % (v['frame'], v['time'], v['picture'], v['words'],
                     '–' if v['onsetOriginal'] is None else '%.3f' % v['onsetOriginal'], '–' if v['onsetRecreation'] is None else '%.3f' % v['onsetRecreation'],
                     '–' if v['offsetMs'] is None else '%+d' % v['offsetMs']))
    off = [abs(v['offsetMs']) for v in rows if v['offsetMs'] is not None]
    cuts = [abs(v['offsetMs']) for v in rows if v['offsetMs'] is not None and v['picture'].startswith('cut')]
    print('anchors with an onset within 150 ms: %d/%d; median |onset-picture| %d ms (cuts only: %d ms); onsets identical in both files: %s' % (len(off), len(rows), int(np.median(off)), int(np.median(cuts)), res['onsetsMatch']))

main()
