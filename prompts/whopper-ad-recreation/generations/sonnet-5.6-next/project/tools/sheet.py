"""comparison-sheet.png: original | recreation pairs at every cut and every 0.5 s, from the two MP4s.
Also writes render/cuts_check.png: frames N-1 and N around every cut, both videos."""
import json, os, subprocess, sys, tempfile, shutil
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'source', 'whopper-original.mp4')
REC = os.path.join(ROOT, 'recreation.mp4')
FPS = 24000 / 1001

def extract(video, out):
    os.makedirs(out, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-vf', 'scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=rgb24', '-fps_mode', 'passthrough', os.path.join(out, 'f%04d.png')], check=True)

def tc(f):
    t = f / FPS
    return '%02d:%06.3f' % (int(t // 60), t % 60)

def main():
    tmp = tempfile.mkdtemp(prefix='cmpframes_')
    try:
        a, b = os.path.join(tmp, 'a'), os.path.join(tmp, 'b')
        extract(SRC, a); extract(REC, b)
        shots = json.load(open(os.path.join(HERE, 'shots.json')))
        cuts = [s['from'] for s in shots]
        half = [min(721, round(k * 0.5 * FPS)) for k in range(0, 61)]
        picks = {}
        for f in half: picks.setdefault(f, set()).add('0.5s')
        for f in cuts: picks.setdefault(f, set()).add('CUT')
        picks.setdefault(721, set()).add('last')
        order = sorted(picks)
        tw, th, cap, gap = 420, 236, 22, 14
        cols = 3
        pw = tw * 2 + 4
        rows = (len(order) + cols - 1) // cols
        head = 64
        sheet = Image.new('RGB', (cols * pw + (cols + 1) * gap, head + rows * (th + cap + gap) + gap), (18, 18, 20))
        d = ImageDraw.Draw(sheet)
        f1 = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf', 16)
        f2 = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf', 22)
        d.text((gap, 12), 'LEFT of each pair = ORIGINAL   RIGHT = RECREATION (code only).  Pairs at every cut (yellow) and every 0.5 s.', fill=(255, 255, 255), font=f2)
        d.text((gap, 40), '%d pairs, %d cuts' % (len(order), len(cuts)), fill=(170, 170, 170), font=f1)
        for k, f in enumerate(order):
            x = gap + (k % cols) * (pw + gap)
            y = head + (k // cols) * (th + cap + gap)
            is_cut = 'CUT' in picks[f]
            label = 'frame %3d  %s  %s' % (f, tc(f), ' + '.join(sorted(picks[f])))
            d.rectangle([x, y, x + pw, y + cap], fill=(90, 70, 0) if is_cut else (40, 40, 46))
            d.text((x + 6, y + 3), label, fill=(255, 220, 90) if is_cut else (220, 220, 225), font=f1)
            for j, src in enumerate((a, b)):
                im = Image.open(os.path.join(src, 'f%04d.png' % (f + 1))).convert('RGB').resize((tw, th), Image.LANCZOS)
                sheet.paste(im, (x + j * (tw + 4), y + cap))
        out = os.path.join(ROOT, 'comparison-sheet.png')
        sheet.save(out, optimize=True)
        print(out, sheet.size, len(order), 'pairs')

        # frame-by-frame check around every cut: N-2..N+1 for both videos
        tw, th = 300, 169
        rows = len(cuts) - 1
        chk = Image.new('RGB', (8 * tw + 24, rows * (th + 20) + 8), (255, 0, 255))
        d = ImageDraw.Draw(chk)
        for r, c in enumerate(cuts[1:]):
            y = r * (th + 20) + 4
            d.rectangle([0, y, chk.width, y + 19], fill=(20, 20, 20))
            d.text((6, y + 2), 'cut at %d (%s)   original %d..%d  |  recreation %d..%d' % (c, tc(c), c - 2, c + 1, c - 2, c + 1), fill=(255, 220, 90), font=f1)
            for j, src in enumerate((a, b)):
                for i, f in enumerate(range(c - 2, c + 2)):
                    im = Image.open(os.path.join(src, 'f%04d.png' % (f + 1))).convert('RGB').resize((tw, th), Image.LANCZOS)
                    chk.paste(im, (j * (4 * tw + 24) + i * tw, y + 20))
        os.makedirs(os.path.join(ROOT, 'render'), exist_ok=True)
        chk.save(os.path.join(ROOT, 'render', 'cuts_check.png'))
        print('render/cuts_check.png', chk.size)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

main()
