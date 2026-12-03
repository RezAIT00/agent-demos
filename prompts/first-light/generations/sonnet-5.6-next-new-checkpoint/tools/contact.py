"""Labelled contact sheet from the encoded video.
python tools/contact.py out/first_light.mp4 out/contact_sheet.jpg [--cols 6] [--rows 5] [--thumb 360]"""
import argparse, io, subprocess
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('out')
ap.add_argument('--cols', type=int, default=6)
ap.add_argument('--rows', type=int, default=5)
ap.add_argument('--thumb', type=int, default=360)
ap.add_argument('--times', help='comma list overriding the even spacing')
a = ap.parse_args()

dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.video]))
n = a.cols * a.rows
times = [float(x) for x in a.times.split(',')] if a.times else [(i + 0.5) * dur / n for i in range(n)]
tw = a.thumb
th = round(tw * 1350 / 1080)
gap = 6
rows = (len(times) + a.cols - 1) // a.cols
sheet = Image.new('RGB', (a.cols * tw + (a.cols + 1) * gap, rows * th + (rows + 1) * gap), (14, 15, 18))
try:
    font = ImageFont.truetype('consolab.ttf', max(14, tw // 20))
except OSError:
    font = ImageFont.load_default()
for i, t in enumerate(times):
    png = subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', a.video, '-frames:v', '1',
                                   '-vf', f'scale={tw}:{th}:flags=lanczos', '-f', 'image2pipe', '-c:v', 'png', '-'])
    im = Image.open(io.BytesIO(png)).convert('RGB')
    x = gap + (i % a.cols) * (tw + gap)
    y = gap + (i // a.cols) * (th + gap)
    sheet.paste(im, (x, y))
    d = ImageDraw.Draw(sheet)
    label = f'{t:05.2f}s'
    box = d.textbbox((x + 10, y + 8), label, font=font)
    d.rectangle((box[0] - 5, box[1] - 4, box[2] + 5, box[3] + 4), fill=(0, 0, 0))
    d.text((x + 10, y + 8), label, font=font, fill=(255, 255, 255))
sheet.save(a.out, quality=90)
print('->', a.out, sheet.size)
