"""softness map: python director/sharp.py <png> ... prints edge strength per 270x270 block (low next to high = soft area) and saves the softest detailed crops"""
import sys, numpy as np; from PIL import Image
for p in sys.argv[1:]:
    im = Image.open(p).convert("RGB"); a = np.asarray(im.convert("L")).astype(float); gy, gx = np.gradient(a); g = np.hypot(gx, gy); H, W = a.shape; rows = []
    for y in range(0, H-269, 270): rows.append(" ".join("%5.0f" % np.percentile(g[y:y+270, x:x+270], 99) for x in range(0, W-269, 270)))
    print(p.replace("\\", "/").split("/")[-1], "overall p99 %.0f" % np.percentile(g, 99)); print("\n".join("   "+r for r in rows))
