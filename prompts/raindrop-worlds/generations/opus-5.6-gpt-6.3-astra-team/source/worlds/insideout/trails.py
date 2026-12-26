"""do the gold trails overlap from frame to frame? per frame: trails in picture, their length, how far they slide lengthwise and sideways, share that overlaps by at least half"""
import sys; HERE = r"{{FOLDER}}\worlds\insideout"; sys.path.insert(0, HERE); sys.path.insert(0, r"{{FOLDER}}\shared")
import bpy, numpy as np, io_cam as C
RAINT = float(next(l for l in open(HERE+r"\build_dev.py", encoding="utf8") if l.startswith("RAINT")).split("=")[1].split("#")[0]); R = C.R
me = bpy.data.objects["IO_rain"].data; n = len(me.vertices); d = np.empty(n*3); me.vertices.foreach_get("co", d); d = d.reshape(-1, 3); t0 = np.empty(n); me.attributes["t0"].data.foreach_get("value", t0); sz = np.empty(n); me.attributes["sz"].data.foreach_get("value", sz)
F = list(range(344, 381)); p, M, l = C.cam(F)
def seg(i, k):
    u = (F[i]-C.POP-t0)/RAINT; up = np.maximum(u, 0); r = 2+up**1.25*(R-2); vel = 1.25*(R-2)/RAINT*up**.25; L = np.minimum(vel*2.4, r*1.2)/1.12; c = p[i]; cd = np.linalg.norm(np.cross(d*r[:, None]-c, d), axis=1)
    w = sz*(.07+.20*np.clip((r-2)/38, 0, 1))*np.clip((cd-5)/12, 0, 1); out = []
    for z in (-.36, .55):
        v = (d*(r+z*L)[:, None]-p[i]) @ M[i]; ok = v[:, 2] < -1.; out.append(np.where(ok[:, None], v[:, :2]/np.maximum(-v[:, 2], 1.)[:, None]*l[i]/36*1350, np.nan))
    dep = np.linalg.norm(d*r[:, None]-c, axis=1); return out[0], out[1], (u > 0) & (u < 1) & (w > 1e-3), w*.9/dep*l[i]/36*1350
for i in range(len(F)-1):
    a0, b0, on, w0 = seg(i, 0); a1, b1, on1, w1 = seg(i+1, 0); mid = (a0+b0)/2; vis = on & on1 & (np.abs(mid[:, 0]) < 540) & (np.abs(mid[:, 1]) < 675)
    if vis.sum() < 3: print(F[i], "none"); continue
    a0, b0, a1, b1, w0 = a0[vis], b0[vis], a1[vis], b1[vis], w0[vis]; e = b1-a1; L1 = np.linalg.norm(e, axis=1); e /= np.maximum(L1, 1e-6)[:, None]; s0, s1 = ((a0-a1)*e).sum(1), ((b0-a1)*e).sum(1); lo, hi = np.minimum(s0, s1), np.maximum(s0, s1)
    ov = np.clip(np.minimum(hi, L1)-np.maximum(lo, 0), 0, None)/np.maximum(L1, 1e-6); m_ = (a0+b0)/2-a1; side = np.abs(m_[:, 0]*e[:, 1]-m_[:, 1]*e[:, 0]); print("%d n %3d length %3.0f width %.1f sideways %3.0f overlap %.2f good %2.0f%%" % (F[i], vis.sum(), np.median(L1), np.median(w0), np.median(side), np.median(ov), 100*np.mean(ov > .5)))
