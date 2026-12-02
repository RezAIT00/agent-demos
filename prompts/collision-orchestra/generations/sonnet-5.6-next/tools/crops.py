import json, os, re, subprocess
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
hits = json.load(open(os.path.join(ROOT, 'qa', 'hit_screen_positions.json')))
res = json.load(open(os.path.join(ROOT, 'qa', 'video_sync.json')))
rows = []
for s in res['early']:
    key, t = re.match(r'(\S+)@([\d.]+)', s).groups()
    rows.append(next(h for h in hits if h['key'] == key and abs(h['t'] - float(t)) < 0.002))
need = sorted({h['f1'] + o for h in rows for o in (-2, -1, 0, 1)})
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'orchestra.mp4'), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
frames, f = {}, 0
while f <= need[-1]:
    buf = p.stdout.read(1920 * 1080 * 3)
    if f in need: frames[f] = Image.frombytes('RGB', (1920, 1080), buf)
    f += 1
p.kill()
C, Z = 72, 3
sheet = Image.new('RGB', (4 * C * Z + 190, len(rows) * C * Z), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for j, h in enumerate(rows):
    d.text((6, j * C * Z + 8), f"{h['key']}\nt={h['t']:.4f}\nfirst frame >= t: {h['f1']}", fill=(255, 255, 255))
    for k, o in enumerate((-2, -1, 0, 1)):
        x, y = int(h['x']), int(h['y'])
        crop = frames[h['f1'] + o].crop((x - C // 2, y - C // 2, x + C // 2, y + C // 2)).resize((C * Z, C * Z), Image.NEAREST)
        sheet.paste(crop, (190 + k * C * Z, j * C * Z))
        d.text((190 + k * C * Z + 4, j * C * Z + 2), ['f-2', 'f-1 (before)', 'f (impact)', 'f+1'][k], fill=(120, 255, 120))
half = (len(rows) + 1) // 2 * C * Z
both = Image.new('RGB', (sheet.width * 2 + 12, half), (255, 255, 255))
both.paste(sheet.crop((0, 0, sheet.width, half)), (0, 0)); both.paste(sheet.crop((0, half, sheet.width, sheet.height)), (sheet.width + 12, 0))
both.save(os.path.join(ROOT, 'qa', 'video_sync_early_cases.png'))
print('ok', len(rows))
