"""08. Value and hue at places of his face, hat and scarf.  python assets/08/tools/values.py picture.jpg ...   Places per frame in AT (0..1, measured from the picture)."""
import colorsys
import re
import sys

import numpy as np
from PIL import Image

AT = {500: dict(forehead=(.548, .335), cheekR=(.622, .62), cheekL=(.385, .66), muzzle=(.533, .70), earR=(.628, .22), hat=(.553, .235), scarf=(.49, .83), coat=(.44, .93), tail=(.238, .66), paw=(.70, .77), person=(.123, .60), white=(.443, .465))}
if __name__ == "__main__":
    for p in sys.argv[1:]:
        f = int(re.findall(r"_f?0?(\d{3,4})", p)[0])
        a = np.asarray(Image.open(p).convert("RGB")).astype(float) / 255
        H, W = a.shape[:2]
        o = []
        for n, (x, y) in AT.get(f, AT[500]).items():
            w = a[int((y - .018) * H):int((y + .018) * H), int((x - .008) * W):int((x + .008) * W)].reshape(-1, 3)
            h, s, v = colorsys.rgb_to_hsv(*np.median(w, 0))
            o.append(f"{n} {v:.2f}/{h * 360:.0f}/{s:.2f}")
        print(f"{p.split('_' + str(f).zfill(4) + '_')[-1][:-4]:12}", " ".join(o))
