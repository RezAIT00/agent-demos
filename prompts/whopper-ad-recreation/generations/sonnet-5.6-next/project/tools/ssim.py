"""Per-frame SSIM (ffmpeg's ssim filter) of a render against the reference, summarised per shot.
usage: python ssim.py <png_dir | video.mp4> [--tag name]
Writes ../../render/ssim_<tag>.log and ssim_<tag>.json."""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'source', 'whopper-original.mp4')

def run(inp, tag):
    os.makedirs(os.path.join(ROOT, 'render'), exist_ok=True)
    log = 'ssim_%s.log' % tag
    if os.path.isdir(inp):
        first = ['-framerate', '24000/1001', '-start_number', '0', '-i', os.path.join(os.path.abspath(inp), 'f%04d.png')]
        pre = '[0:v]scale=in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p[a]'
    else:
        first = ['-i', os.path.abspath(inp)]
        pre = '[0:v]format=yuv420p[a]'
    graph = pre + ';[1:v]format=yuv420p[b];[a]settb=AVTB,setpts=N/(24000/1001)/TB[a2];[b]settb=AVTB,setpts=N/(24000/1001)/TB[b2];[a2][b2]ssim=stats_file=%s' % log
    cmd = ['ffmpeg', '-hide_banner', '-nostats'] + first + ['-i', SRC, '-lavfi', graph, '-f', 'null', '-']
    p = subprocess.run(cmd, cwd=os.path.join(ROOT, 'render'), capture_output=True, text=True)
    if p.returncode:
        print(p.stderr[-3000:]); raise SystemExit(1)
    vals = []
    for line in open(os.path.join(ROOT, 'render', log)):
        m = re.search(r'n:(\d+) Y:([\d.]+) U:([\d.]+) V:([\d.]+) All:([\d.]+)', line)
        if m: vals.append((int(m.group(1)) - 1, float(m.group(2)), float(m.group(5))))
    overall = re.search(r'SSIM Y:([\d.]+).*All:([\d.]+)', p.stderr)
    shots = json.load(open(os.path.join(HERE, 'shots.json')))
    per = []
    for s in shots:
        v = [a for n, y, a in vals if s['from'] <= n <= s['to']]
        yv = [y for n, y, a in vals if s['from'] <= n <= s['to']]
        if v:
            worst = min((a, n) for n, y, a in vals if s['from'] <= n <= s['to'])
            per.append({'id': s['id'], 'from': s['from'], 'to': s['to'], 'all': sum(v) / len(v), 'y': sum(yv) / len(yv), 'worst': worst[0], 'worstFrame': worst[1]})
    mean_all = sum(a for _, _, a in vals) / len(vals)
    mean_y = sum(y for _, y, _ in vals) / len(vals)
    out = {'frames': len(vals), 'meanAll': mean_all, 'meanY': mean_y, 'ffmpegSummary': overall.group(0) if overall else None, 'shots': per}
    json.dump(out, open(os.path.join(ROOT, 'render', 'ssim_%s.json' % tag), 'w'), indent=1)
    print('frames %d  mean SSIM All %.4f  Y %.4f' % (len(vals), mean_all, mean_y))
    for s in per:
        print('  shot %s  %3d-%3d  All %.3f  Y %.3f  worst %.3f @%d' % (s['id'], s['from'], s['to'], s['all'], s['y'], s['worst'], s['worstFrame']))

if __name__ == '__main__':
    tag = sys.argv[sys.argv.index('--tag') + 1] if '--tag' in sys.argv else 'latest'
    run(sys.argv[1], tag)
