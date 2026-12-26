import sys, glob; from PIL import Image, ImageDraw
d, out, n, w = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); a = int(sys.argv[5]) if len(sys.argv) > 5 else 0; b = int(sys.argv[6]) if len(sys.argv) > 6 else 9999
fs = [f for f in sorted(glob.glob(d + '/f_*.png')) if a <= int(f[-8:-4]) <= b]; h = int(w * 1.25)
if not fs: print('no frames yet'); sys.exit(0)
S = Image.new('RGB', (n * w, (len(fs) + n - 1) // n * h))
for i, f in enumerate(fs): im = Image.open(f).convert('RGB').resize((w, h), 3); ImageDraw.Draw(im).text((4, 4), f[-8:-4], fill=(255, 255, 255)); S.paste(im, (i % n * w, i // n * h))
S.save(out, quality=91); print(len(fs), S.size)
