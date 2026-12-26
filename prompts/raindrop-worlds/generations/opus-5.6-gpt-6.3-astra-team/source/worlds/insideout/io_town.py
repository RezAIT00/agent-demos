"""Layout of the ball town: concentric ring streets (bands that can counter-rotate), 10 avenues from pole to pole, a canal on the equator."""
import json, math, os, random
import numpy as np
from io_geo import *
HERE = os.path.dirname(os.path.abspath(__file__))
CANAL_W, QUAY = 6.5, 4.6                                     # half width of the water, quay width
B0, BW, NB = 22.0, 29.0, 4                                   # first band edge, band width, bands per half
EDGES = [B0+BW*i for i in range(NB+1)]                       # 22 51 80 109 138, then the cap to the pole at 196
POLE = R*math.pi/2
rnd0 = random.Random(5)
AV = [0.0]+[2*pi*k/10+rnd0.uniform(-.10, .10) for k in range(1, 10)]    # avenue longitudes
AV[5] = pi                                                   # the avenue under the opening
AVW, STW = 4.6, 3.5                                          # half widths
def bands():
    """(key, s0, s1): c = canal band; n0..n3 / s0..s3 ; nc / sc = polar caps"""
    b = [("c", -B0, B0)]
    for h, g in (("n", 1), ("s", -1)):
        for i in range(NB): b.append((h+str(i), g*EDGES[i], g*EDGES[i+1]))
        b.append((h+"c", g*EDGES[-1], g*POLE))
    return b
def band_of(s): a = abs(s); return "c" if a < B0 else ("n" if s > 0 else "s")+(str(int((a-B0)//BW)) if a < EDGES[-1] else "c")
LIB = {d["variant"]: d for d in json.load(open(os.path.join(HERE, "variants.json")))}
ROW = ["st%02d" % i for i in range(1, 25)]*3+["gable3", "gable4", "narrow3", "stone3", "hipped3", "gable3_b", "narrow3_b", "gable2", "gable2_b", "eave3", "turret", "twin", "cross", "lean", "eave2", "inn"]
NARROW = ["st12", "st03", "st19", "st08", "st01", "st16", "st22", "narrow3", "st10"]; WIDE = ["turret", "cross", "lean", "eave2", "eave3", "lshape", "twin", "hipped3", "stone3", "eave2_b"]
def dphi(d, s): return d/(R*math.cos(s/R))
def layout(seed=11, landmarks=()):
    """-> list of dict(v, phi, s, yaw, scl, band). yaw: direction the front faces, angle from east towards north"""
    g = random.Random(seed); H = []
    def blocked(phi, s, rad): return any(np.linalg.norm(sph(phi, s)[0]-sph(l[1], l[2])[0]) < l[3]+rad for l in landmarks)
    def put(v, phi, s, yaw, scl=1.):
        if not blocked(phi, s, min(LIB[v]["width"], LIB[v]["depth"])*.5): H.append(dict(v=v, phi=phi % (2*pi), s=s, yaw=yaw, scl=scl, band=band_of(s)))
    # avenue houses: fronts face the avenue. Half blocks of ~10.7 m between street edge and band edge
    segs = []
    for h in (1, -1):
        segs.append((h*11.9, h*21.6))
        for i in range(NB+1):
            a = EDGES[i]; e = a+BW
            if a+BW > POLE-22: break
            c = a+BW/2; segs += [(h*(a+.6), h*(c-STW-1.3)), (h*(c+STW+1.3), h*(e-.6))]
    for k, pa in enumerate(AV):
        for (a, b) in segs:
            L = abs(b-a); m = (a+b)/2
            if L*0+math.cos(max(abs(a), abs(b))/R)*R*2*pi/10 < 2*(AVW+1.4)+16: continue
            for side in (1, -1):
                if g.random() < .5: two = g.sample(NARROW, 2); w = [LIB[v]["width"] for v in two]; vs = [(two[0], a+(b-a)*(w[0]/2+.15)/L), (two[1], b-(b-a)*(w[1]/2+.15)/L)]
                else: vs = [(g.choice(WIDE), m)]
                for v, s in vs:
                    d = LIB[v]["depth"]/2+LIB[v].get("overhang", 0)*.3+AVW+1.45+g.uniform(0, .35); put(v, pa+side*dphi(d, s), s, 0. if side < 0 else pi, g.uniform(.97, 1.04))
    # ring rows: fronts face the ring street (or the canal)
    rows = []
    for h in (1, -1):
        rows.append((h*(CANAL_W+QUAY+.6), h, -h))                        # facade line, direction the depth grows, front direction
        for i in range(NB+1):
            c = h*(EDGES[i]+BW/2)
            if abs(c)+STW+12 > POLE-14: break
            rows += [(c-h*(STW+1.5), -h, h), (c+h*(STW+1.5), h, -h)]
    for fl, grow, front in rows:
        phi = g.uniform(0, 1); end = phi+2*pi; lane = 0
        while phi < end-.02:
            v = g.choice(ROW); d = LIB[v]; sc = fl+grow*(d["depth"]/2+g.uniform(0, .5)); inner = max(abs(fl), abs(fl+grow*d["depth"]))
            w = d["width"]*1.03/((R-9.)*math.cos(inner/R))
            mid = phi+w/2; near = min(((mid-a+pi) % (2*pi)-pi for a in AV), key=abs)
            need = dphi(AVW+1.4+11.8, sc)+w/2
            if abs(near) < need: phi += (need-near)+1e-4 if near < 0 else (need-near)+1e-4; continue
            lane += 1
            if lane > g.randint(5, 9): lane = 0; phi += dphi(g.uniform(1.6, 3.2), sc); continue        # an alley
            put(v, mid, sc, (pi/2 if front > 0 else -pi/2)+g.uniform(-.03, .03), g.uniform(.95, 1.06)); phi += w
    return H
