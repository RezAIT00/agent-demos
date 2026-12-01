"""Contact sheets of original (or rendered) frames, labelled with frame numbers.
usage: python sheet.py <frames_dir> <out_png> <start> <end> [step] [cols] [thumb_w]
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont

def main():
    d, out = sys.argv[1], sys.argv[2]
    start, end = int(sys.argv[3]), int(sys.argv[4])
    step = int(sys.argv[5]) if len(sys.argv) > 5 else 1
    cols = int(sys.argv[6]) if len(sys.argv) > 6 else 6
    tw = int(sys.argv[7]) if len(sys.argv) > 7 else 320
    th = tw * 9 // 16
    idx = list(range(start, end + 1, step))
    rows = (len(idx) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * (th + 16)), (20, 20, 20))
    dr = ImageDraw.Draw(sheet)
    font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 14)
    for k, i in enumerate(idx):
        # ffmpeg numbers png from 1; frame index is 0-based
        p = os.path.join(d, 'f%04d.png' % (i if 'render' in d else i + 1))
        if not os.path.exists(p):
            continue
        im = Image.open(p).convert('RGB').resize((tw, th), Image.LANCZOS)
        x, y = (k % cols) * tw, (k // cols) * (th + 16)
        sheet.paste(im, (x, y + 16))
        dr.text((x + 4, y + 1), '%d  %.3fs' % (i, i * 1001 / 24000), fill=(255, 255, 0), font=font)
    sheet.save(out)
    print(out, sheet.size)

main()
