"""phone brightness: mean of 255 at 216 px, share almost black (<26), share bright (>170), and mean colour. python bright.py files..."""
import sys, numpy as np
from PIL import Image
T = []
for f in sys.argv[1:]:
    a = np.asarray(Image.open(f).convert("RGB").resize((216, 270), Image.LANCZOS), float); l = a @ (.2126, .7152, .0722); T.append(l.mean()); print("%-28s mean %3.0f black %2.0f%% bright %4.1f%% rgb %s" % (f.replace("\\", "/")[-26:], l.mean(), 100*(l < 26).mean(), 100*(l > 170).mean(), a.mean((0, 1)).round().astype(int)))
print("average %.0f" % np.mean(T))
