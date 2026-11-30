"""modelsheet.py - the otter's model sheet: front, three-quarter, profile, back, floating on its back, hanging from the rope,
standing and sitting. Every shot's pose is built from the same rig (otter.py), so this is also the on-model reference."""
import os, sys
import numpy as np
import cv2
from core import *
import otter as O

PW, PH = 560, 600


def poses(S=430.0):
    cx, cy = PW / 2, 300
    P = {}
    P['front'] = O.pose(view='front', x=cx, y=cy - 10, s=S, yaw=0, pitch=0, roll=0, eye=1, smile=0.3, light=(-0.45, -0.7))
    P['three-quarter'] = O.pose(x=cx - 10, y=cy - 20, s=S, flip=0, vsign=1, sp1=88, sp2=94, nk=-92, hd=-86, yaw=38, pitch=3, roll=-2,
                                fn_u=72, fn_l=40, ff_u=64, ff_l=34, hn_t=92, hn_s=84, hn_f=6, hf_t=96, hf_s=88, hf_f=8,
                                t1=120, t2=150, t3=172, smile=0.3, far_show=1.0)
    P['profile'] = O.pose(x=cx - 30, y=cy - 30, s=S, flip=0, vsign=1, sp1=90, sp2=95, nk=-92, hd=-90, yaw=84, pitch=4, roll=0,
                          fn_u=66, fn_l=30, ff_u=58, ff_l=24, hn_t=92, hn_s=86, hn_f=3, hf_t=96, hf_s=90, hf_f=5,
                          t1=136, t2=160, t3=176, smile=0.3)
    P['back'] = O.pose(view='back', x=cx, y=cy - 10, s=S, yaw=180, pitch=0, roll=0)
    P['floating'] = O.pose(x=cx + 70, y=cy + 40, s=S * 0.92, flip=0, vsign=-1.0, sp1=182, sp2=180, nk=-6, hd=-18, yaw=52, pitch=2, roll=-30,
                           t1=178, t2=182, t3=186, fn_u=-100, fn_l=-52, ff_u=-92, ff_l=-46,
                           hn_t=-146, hn_s=-118, hn_f=-102, hf_t=-160, hf_s=-134, hf_f=-122, smile=0.3)
    P['hanging'] = O.pose(x=cx + 5, y=cy - 5, s=S, vsign=-1.0, sp1=90, sp2=92, nk=-92, hd=-88, yaw=-18, pitch=12, roll=0,
                          fn_u=-80, fn_l=-90, ff_u=-86, ff_l=-92, hn_t=86, hn_s=96, hn_f=130, hf_t=80, hf_s=92, hf_f=124,
                          t1=98, t2=84, t3=96, wet=0.3, smile=0.2, lx=0.2, ly=0.6, arm_len=1.9, sh_up=0.09, fore_front=0)
    P['standing'] = O.pose(x=cx - 5, y=cy - 25, s=S, flip=0, vsign=1, sp1=90, sp2=93, nk=-92, hd=-88, yaw=14, pitch=2, roll=0,
                           fn_u=62, fn_l=14, ff_u=50, ff_l=6, hn_t=92, hn_s=86, hn_f=4, hf_t=96, hf_s=90, hf_f=6,
                           t1=132, t2=156, t3=172, smile=0.4, mouth=0.15)
    P['sitting'] = O.pose(x=cx - 10, y=cy - 45, s=S, flip=0, vsign=1, sp1=108, sp2=100, nk=-80, hd=-70, yaw=44, pitch=-4, roll=0,
                          fn_u=70, fn_l=40, ff_u=58, ff_l=34, hn_t=22, hn_s=6, hn_f=-8, hf_t=26, hf_s=8, hf_f=-6,
                          t1=150, t2=168, t3=180, smile=0.35)
    return P


def make(out_path, rope=True):
    pal = O.pal_dawn()
    pal.update(rim=C('#fff0c8'))
    names = list(poses().keys())
    P = poses()
    tiles = []
    for n in names:
        img = np.zeros((PH, PW, 3), np.float32) + np.array([0.86, 0.83, 0.76], np.float32)
        # soft ground line + label
        cv2.line(img, (30, int(PH * 0.86)), (PW - 30, int(PH * 0.86)), (0.62, 0.58, 0.52), 1)
        p = dict(P[n], light=(-0.55, -0.60), rim=(0.8, -0.3))
        if n == 'hanging' and rope:
            cv2.line(img, (int(PW / 2 + 28), 0), (int(PW / 2 + 28), int(PH * 0.75)), (0.55, 0.45, 0.28), 8)
        O.render_otter(img, p, pal)
        im8 = cv2.cvtColor(u8(img), cv2.COLOR_RGB2BGR)
        cv2.putText(im8, n, (14, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (40, 40, 40), 2, cv2.LINE_AA)
        tiles.append(im8)
    rows = [np.concatenate(tiles[i:i + 4], 1) for i in range(0, 8, 4)]
    sheet = np.concatenate(rows, 0)
    cv2.imwrite(out_path, sheet)
    return sheet


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WORK, 'modelsheet.png')
    make(out)
    print('model sheet ->', out)
