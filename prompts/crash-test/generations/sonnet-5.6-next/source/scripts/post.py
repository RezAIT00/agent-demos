"""Compositing pass (system Python + Pillow): bloom, grade, speed readout and the 'Rez AI' watermark.

usage: python post.py --in FRAMES --out OUTDIR [--workers 8]
Readout and watermark positions are chosen from the vehicle masks written by animate.py, so they never sit on a vehicle.
"""
import os, sys, glob, json, math, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from multiprocessing import Pool

FPS = 60
HUD_SPANS = [("sedan", 3.0, 10.78), ("truck", 17.0, 23.78)]
HUD_W, HUD_H = 330, 150
WM_W, WM_H = 176, 52
AMBER = (255, 178, 28)


def font(size):
    """Pillow's own embedded outline font; weight is added as a same-colour stroke."""
    return ImageFont.load_default(size=size)


def speed_at(v):
    """(km/h, opacity, flash) for the readout at video time v, or None."""
    for veh, a, b in HUD_SPANS:
        if a <= v < b:
            hit = V_SEDAN_HIT if veh == "sedan" else V_TRUCK_HIT
            fn = sedan_speed if veh == "sedan" else truck_speed
            kmh = float(fn(float(world_time(min(v, hit - 1e-3))))) * 3.6
            op = min(1.0, (v - a) / 0.22) if veh == "sedan" else min(1.0, 0.35 + (v - a) / 0.2)
            flash = 0.0
            if v >= hit:
                flash = max(0.0, 1 - (v - hit) / 0.42)
                op = min(1.0, max(0.0, (b - v) / 0.28))
            return kmh, op, flash, veh
    return None


# ---------------------------------------------------------------- placement
def box_cells(cx, cy, w, h, GW=108, GH=135, pad=1):
    x0 = int(max(0, (cx - w / 2) / RES_X * GW - pad))
    x1 = int(min(GW, (cx + w / 2) / RES_X * GW + pad + 1))
    y0 = int(max(0, (cy - h / 2) / RES_Y * GH - pad))
    y1 = int(min(GH, (cy + h / 2) / RES_Y * GH + pad + 1))
    return slice(y0, y1), slice(x0, x1)


def overlap(masks, frames, cx, cy, w, h):
    sy, sx = box_cells(cx, cy, w, h)
    sub = masks[frames][:, sy, sx]
    per = sub.reshape(len(frames), -1).mean(1)
    return float(per.mean()), float(per.max())


def choose_positions():
    z = np.load(os.path.join(BUILD, "occupancy.npz"))
    body, shots = z["masks"], z["shots"]
    deb = z["debris"] if "debris" in z.files else np.zeros_like(body)
    masks = body | deb
    nf = len(shots)
    hud = {}
    cands = [(540, 1160), (540, 190), (540, 1225), (540, 130), (540, 1060), (540, 280), (330, 1180), (750, 1180), (330, 190), (750, 190)]
    for veh, a, b in HUD_SPANS:
        frames = np.arange(int(a * FPS), min(nf, int(b * FPS)))
        best = None
        for rank, (x, y) in enumerate(cands):
            m, mx = overlap(masks, frames, x, y, HUD_W, HUD_H)
            score = m * 100 + mx * 6 + rank * 0.05
            if best is None or score < best[0]:
                best = (score, x, y, m, mx)
        hud[veh] = best[1:]
    # integral images make "how much of this box is covered, frame by frame" cheap for hundreds of candidates
    GH, GW = masks.shape[1:]

    def integral(mk):
        J = np.zeros((nf, GH + 1, GW + 1), np.int32)
        J[:, 1:, 1:] = mk.astype(np.int32).cumsum(1).cumsum(2)
        return J

    Ib, Id = integral(body), integral(deb & ~body)
    cand = []
    for y in range(100, 1290, 30):
        for x in range(230, 861, 35):
            if (abs(x - 540) > 215 and (y < 300 or y > 1050)) or y < 150 or y > 1200:
                continue                                   # keep well clear of all four corners
            cand.append((x, y))
    cover = np.zeros((nf, len(cand)), np.float32)      # on a vehicle's body
    litter = np.zeros((nf, len(cand)), np.float32)     # over flying or fallen pieces
    for j, (x, y) in enumerate(cand):
        sy, sx = box_cells(x, y, WM_W, WM_H, pad=0)
        area = max(1, (sy.stop - sy.start) * (sx.stop - sx.start))
        for I_, dst in ((Ib, cover), (Id, litter)):
            dst[:, j] = (I_[:, sy.stop, sx.stop] - I_[:, sy.start, sx.stop] - I_[:, sy.stop, sx.start] + I_[:, sy.start, sx.start]) / area
    cx = np.array([c[0] for c in cand], float)
    cy = np.array([c[1] for c in cand], float)
    wm = {}
    for sh in np.unique(shots):
        frames = np.nonzero(shots == sh)[0]
        occ = masks[frames].mean(0)
        ys, xs = np.nonzero(occ > 0.25)
        ax, ay = (xs.mean() / GW * RES_X, ys.mean() / GH * RES_Y) if len(xs) else (RES_X / 2, RES_Y / 2)
        # near the action but clear of it: distance from the busy area, from the centre line and from the frame edges
        cost = np.hypot(cx - ax, cy - ay) * 0.20 + np.abs(cx - 540) * 0.30 + np.maximum(0, 220 - np.minimum(cy, RES_Y - cy)) * 0.8
        for veh, a_, b_ in HUD_SPANS:
            if frames[0] / FPS < b_ and (frames[-1] + 1) / FPS > a_:
                hx, hy = hud[veh][:2]
                cost = cost + 1e7 * ((np.abs(cx - hx) < (HUD_W + WM_W) / 2 + 20) & (np.abs(cy - hy) < (HUD_H + WM_H) / 2 + 24))
        c, d_ = cover[frames], litter[frames]
        cost = cost + c.mean(0) * 120000 + c.max(0) * 16000 + d_.mean(0) * 60000 + d_.max(0) * 5000
        j = int(np.argmin(cost))           # one spot for the whole shot: it never moves between cuts
        wm[int(sh)] = [(int(frames[0]), int(frames[-1]) + 1, cand[j][0], cand[j][1], float(c[:, j].mean()), float(c[:, j].max()),
                        float(d_[:, j].mean()), float(d_[:, j].max()))]
    return hud, wm, shots


# ---------------------------------------------------------------- drawing
def draw_hud(base, x, y, kmh, op, flash):
    S = 3
    layer = Image.new("RGBA", (HUD_W * S, HUD_H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    w, h = HUD_W * S, HUD_H * S
    d.rounded_rectangle([4 * S, 8 * S, w - 4 * S, h - 8 * S], radius=18 * S, fill=(8, 10, 13, 150), outline=(255, 255, 255, 34), width=S)
    num = font(86 * S)
    unit = font(28 * S)
    text = "%d" % int(round(kmh))
    accent = tuple(int(AMBER[i] * (1 - flash) + (255, 60, 38)[i] * flash) for i in range(3))
    col = tuple(int(255 * (1 - flash) + accent[i] * flash) for i in range(3))
    # digits right-aligned to a fixed edge so they do not jitter while counting
    right = 192 * S
    sw = int(86 * S * 0.028)
    # every digit gets the same slot, right aligned, so nothing jitters while the number counts up
    slot = max(d.textlength(str(k), font=num) for k in range(10)) + sw
    for i, ch in enumerate(reversed(text)):
        d.text((right - slot * (i + 0.5), 70 * S), ch, font=num, fill=(*col, 255), anchor="mm", stroke_width=sw, stroke_fill=(*col, 255))
    d.text((right + 16 * S, 84 * S), "km/h", font=unit, fill=(205, 212, 220, 235), anchor="lm", stroke_width=int(S * 0.5), stroke_fill=(205, 212, 220, 235))
    bx0, bx1, by = 34 * S, w - 34 * S, 118 * S
    n = 30
    seg = (bx1 - bx0) / n
    lit = kmh / 120.0 * n
    for i in range(n):
        a = max(0.0, min(1.0, lit - i))
        base_col = (255, 255, 255, 38)
        d.rounded_rectangle([bx0 + i * seg + S, by, bx0 + (i + 1) * seg - S * 1.4, by + 7 * S], radius=2 * S, fill=base_col)
        if a > 0:
            d.rounded_rectangle([bx0 + i * seg + S, by, bx0 + i * seg + S + (seg - S * 2.4) * a, by + 7 * S], radius=2 * S, fill=(*accent, 255))
    layer = layer.resize((HUD_W, HUD_H), Image.LANCZOS)
    if op < 1:
        al = layer.getchannel("A").point(lambda p: int(p * op))
        layer.putalpha(al)
    base.alpha_composite(layer, (int(x - HUD_W / 2), int(y - HUD_H / 2)))


def draw_wm(base, x, y, op=1.0):
    S = 3
    pad = 14
    layer = Image.new("RGBA", ((WM_W + pad * 2) * S, (WM_H + pad * 2) * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    f = font(40 * S)
    text = "Rez AI"
    cx, cy = layer.width / 2, layer.height / 2
    shadow = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).text((cx, cy + 2 * S), text, font=f, fill=(0, 0, 0, 200), anchor="mm", stroke_width=S * 2, stroke_fill=(0, 0, 0, 200))
    shadow = shadow.filter(ImageFilter.GaussianBlur(4 * S))
    layer.alpha_composite(shadow)
    d = ImageDraw.Draw(layer)
    d.text((cx, cy), text, font=f, fill=(255, 255, 255, 196), anchor="mm", stroke_width=int(S * 0.7), stroke_fill=(255, 255, 255, 196))
    layer = layer.resize((WM_W + pad * 2, WM_H + pad * 2), Image.LANCZOS)
    if op < 1:
        layer.putalpha(layer.getchannel("A").point(lambda p: int(p * op)))
    base.alpha_composite(layer, (int(x - layer.width / 2), int(y - layer.height / 2)))


_VIG = {}


def grade(img):
    W_, H_ = img.size
    a = np.asarray(img.convert("RGB"), np.float32) / 255.0
    # bloom from the lamps, sparks and headlights
    lum = a @ np.array((0.2126, 0.7152, 0.0722), np.float32)
    bright = a * np.clip((lum - 0.78) / 0.22, 0, 1)[..., None]
    bim = Image.fromarray((bright * 255).astype(np.uint8))
    small = bim.resize((W_ // 4, H_ // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W_, H_), Image.BILINEAR), np.float32) / 255.0
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W_, H_), Image.BILINEAR), np.float32) / 255.0
    glow = g1 * 0.30 + g2 * 0.34
    a = 1 - (1 - a) * (1 - np.clip(glow, 0, 1))
    # gentle S curve, a touch of warmth in highlights and teal in shadows
    a = a + 0.10 * (a - 0.5) * (1 - np.abs(2 * a - 1))
    lum = (a @ np.array((0.2126, 0.7152, 0.0722), np.float32))[..., None]
    a = a + (1 - lum) ** 2 * np.array((-0.006, 0.002, 0.008), np.float32) + lum ** 2 * np.array((0.008, 0.002, -0.008), np.float32)
    a = lum + (a - lum) * 1.045
    if (W_, H_) not in _VIG:
        yy, xx = np.mgrid[0:H_, 0:W_]
        r = np.sqrt(((xx - W_ / 2) / (W_ * 0.74)) ** 2 + ((yy - H_ / 2) / (H_ * 0.74)) ** 2)
        _VIG[(W_, H_)] = (1 - 0.20 * np.clip(r - 0.35, 0, 1) ** 1.5).astype(np.float32)[..., None]
    a = a * _VIG[(W_, H_)]
    rng = np.random.default_rng(int(a[::97, ::89].sum() * 1000) % (2 ** 31))
    a = a + (rng.random((H_, W_, 1), np.float32) - 0.5) / 255.0          # dither against banding
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


_CFG = {}


def init(cfg):
    _CFG.update(cfg)
    if sys.platform == "win32":
        import ctypes
        k = ctypes.windll.kernel32
        k.GetCurrentProcess.restype = ctypes.c_void_p
        k.SetPriorityClass.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
        k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)


def one(job):
    src, dst, frame = job
    img = Image.open(src).convert("RGB")
    full = img.size
    img = grade(img)
    if full != (RES_X, RES_Y):
        img = img.resize((RES_X, RES_Y), Image.LANCZOS)
    base = img.convert("RGBA")
    v = frame / FPS
    s = speed_at(v)
    if s:
        kmh, op, flash, veh = s
        x, y = _CFG["hud"][veh][:2]
        draw_hud(base, x, y, kmh, op, flash)
    shot = int(_CFG["shots"][min(frame, len(_CFG["shots"]) - 1)])
    x, y = _CFG["wm"][shot][0][2:4]
    draw_wm(base, x, y)
    out = base.convert("RGB")
    if full != (RES_X, RES_Y) and _CFG.get("keep_size"):
        out = out.resize(full, Image.LANCZOS)
    out.save(dst, compress_level=3)
    return frame


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="src", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--workers", type=int, default=10)
    ap.add_argument("--keep-size", action="store_true")
    ap.add_argument("--seq", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    hud, wm, shots = choose_positions()
    print("readout positions (x, y, mean overlap, worst overlap):", {k: tuple(round(float(q), 3) for q in v) for k, v in hud.items()})
    for k in sorted(wm):
        for st, en, x, y, m, mx, lt, ltx in wm[k]:
            print("watermark shot %2d  %5.2f-%5.2f s  x=%d y=%d  on vehicle body: mean %.3f worst %.3f   over loose debris: mean %.3f worst %.3f" % (k, st / FPS, en / FPS, x, y, m, mx, lt, ltx))
    with open(os.path.join(BUILD, "placement.json"), "w") as fh:
        json.dump(dict(hud={k: list(map(float, v)) for k, v in hud.items()}, wm={str(k): v for k, v in wm.items()}), fh, indent=1)
    jobs = []
    for n_, p in enumerate(sorted(glob.glob(os.path.join(a.src, "f*.png")))):
        frame = int(os.path.basename(p)[1:6])
        # sequential names so ffmpeg can read previews that skip frames
        jobs.append((p, os.path.join(a.out, "s%05d.png" % n_ if a.seq else os.path.basename(p)), frame))
    cfg = dict(hud=hud, wm=wm, shots=shots, keep_size=a.keep_size)
    with Pool(a.workers, initializer=init, initargs=(cfg,)) as pool:
        for i, _ in enumerate(pool.imap_unordered(one, jobs, chunksize=4)):
            if i % 200 == 0:
                print("post", i, "/", len(jobs), flush=True)
    print("POST DONE", len(jobs))


if __name__ == "__main__":
    main()
