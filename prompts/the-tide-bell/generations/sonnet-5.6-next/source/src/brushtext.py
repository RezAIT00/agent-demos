"""brushtext.py - the title card: washi paper, brushed lettering and the red hanko seal -- all drawn from stroke
skeletons written by hand in code (no fonts). The title is written as one continuous brush path: letters are
joined by faint flying-white hairlines, and every stroke is revealed along its own arc length so the ink
arrives with the brush."""
import math
import numpy as np
from core import *

GLYPHS = {
    'T': ([[(0.0, 1.0), (0.45, 1.03), (0.92, 1.0)], [(0.45, 1.02), (0.43, 0.5), (0.44, 0.0)]], 1.0),
    'h': ([[(0.05, 1.0), (0.05, 0.5), (0.04, 0.0)], [(0.05, 0.28), (0.2, 0.5), (0.38, 0.52), (0.5, 0.36), (0.5, 0.0)]], 0.68),
    'e': ([[(0.05, 0.26), (0.50, 0.30), (0.48, 0.45), (0.30, 0.55), (0.10, 0.42), (0.05, 0.2), (0.18, 0.03), (0.35, 0.0), (0.52, 0.1)]], 0.62),
    'i': ([[(0.1, 0.52), (0.1, 0.0)], [(0.1, 0.78), (0.11, 0.8)]], 0.32),
    'd': ([[(0.46, 0.28), (0.36, 0.5), (0.2, 0.52), (0.07, 0.32), (0.12, 0.08), (0.3, 0.0), (0.46, 0.15)], [(0.48, 1.0), (0.47, 0.0)]], 0.66),
    'B': ([[(0.05, 1.0), (0.05, 0.0)], [(0.05, 1.0), (0.4, 0.99), (0.52, 0.78), (0.35, 0.54), (0.05, 0.53)],
           [(0.05, 0.53), (0.42, 0.52), (0.58, 0.28), (0.4, 0.04), (0.05, 0.0)]], 0.8),
    'l': ([[(0.1, 1.0), (0.09, 0.12), (0.2, 0.0), (0.3, 0.04)]], 0.34),
    'E': ([[(0.65, 1.0), (0.1, 1.0), (0.08, 0.0), (0.65, 0.0)], [(0.1, 0.52), (0.5, 0.52)]], 0.76),
    'v': ([[(0.0, 0.5), (0.26, 0.0), (0.52, 0.5)]], 0.58),
    'r': ([[(0.08, 0.5), (0.08, 0.0)], [(0.1, 0.32), (0.26, 0.5), (0.46, 0.5)]], 0.5),
    'y': ([[(0.0, 0.5), (0.26, 0.0), (0.5, 0.5)], [(0.5, 0.5), (0.3, -0.2), (0.12, -0.42), (-0.05, -0.3)]], 0.6),
    's': ([[(0.46, 0.45), (0.22, 0.54), (0.07, 0.40), (0.24, 0.28), (0.44, 0.17), (0.32, 0.0), (0.05, 0.04)]], 0.5),
    'o': ([[(0.25, 0.52), (0.07, 0.3), (0.2, 0.04), (0.42, 0.1), (0.44, 0.35), (0.28, 0.52)]], 0.54),
    'n': ([[(0.08, 0.5), (0.08, 0.0)], [(0.08, 0.3), (0.24, 0.52), (0.42, 0.44), (0.44, 0.0)]], 0.56),
    'g': ([[(0.45, 0.5), (0.3, 0.54), (0.1, 0.4), (0.12, 0.12), (0.34, 0.06), (0.46, 0.22)], [(0.46, 0.5), (0.46, -0.1), (0.34, -0.4), (0.1, -0.42), (0.0, -0.3)]], 0.58),
    'b': ([[(0.05, 1.0), (0.05, 0.0)], [(0.05, 0.3), (0.22, 0.52), (0.42, 0.38), (0.4, 0.1), (0.2, 0.0), (0.05, 0.1)]], 0.56),
    'w': ([[(0.0, 0.5), (0.12, 0.0), (0.3, 0.4), (0.48, 0.0), (0.6, 0.5)]], 0.66),
    't': ([[(0.2, 0.82), (0.2, 0.1), (0.34, 0.0)], [(0.04, 0.52), (0.42, 0.52)]], 0.44),
    '.': ([[(0.1, 0.03), (0.12, 0.05)]], 0.26),
    ' ': ([], 0.42),
}

INK = C('#1b1719')
VERMILION = C('#c4372a')
PAPER = C('#f1e8d4')

_C = {}


def build_paper():
    path = os.path.join(PLATES, 'paper.npy')
    if os.path.exists(path):
        return np.load(path).astype(np.float32) / 255.0
    rs = RS(1717)
    nz = fbm(H, W, 5, cell=150, octaves=4)
    nz2 = fbm(H, W, 6, cell=22, octaves=3)
    img = np.ones((H, W, 3), np.float32) * PAPER[None, None, :]
    img = img * (1 + nz[..., None] * 0.018 + nz2[..., None] * 0.012)
    img[..., 2] *= 1 - 0.01 * nz[..., None][..., 0]
    cv = Cv(W, H)
    ctx = cv.ctx
    # kozo fibres: long thin pale and tan filaments
    for i in range(2600):
        x, y = rs.uniform(0, W), rs.uniform(0, H)
        L = rs.uniform(14, 90)
        a = rs.uniform(0, 2 * math.pi)
        pts = bezier((x, y), (x + math.cos(a) * L * 0.3 + rs.randn() * 8, y + math.sin(a) * L * 0.3 + rs.randn() * 8),
                     (x + math.cos(a) * L * 0.7 + rs.randn() * 8, y + math.sin(a) * L * 0.7 + rs.randn() * 8), (x + math.cos(a) * L, y + math.sin(a) * L), 8)
        c = (0.99, 0.97, 0.92) if rs.rand() < 0.55 else (0.78, 0.70, 0.55)
        ctx.set_source_rgba(c[0], c[1], c[2], rs.uniform(0.07, 0.22) if c[0] > 0.9 else rs.uniform(0.05, 0.12))
        ctx.set_line_width(rs.uniform(0.6, 1.5))
        ctx.move_to(*pts[0])
        for p in pts[1:]:
            ctx.line_to(*p)
        ctx.stroke()
    for i in range(220):    # tiny bark flecks
        ctx.set_source_rgba(0.45, 0.36, 0.26, rs.uniform(0.08, 0.2))
        ctx.save(); ctx.translate(rs.uniform(0, W), rs.uniform(0, H)); ctx.rotate(rs.uniform(0, 6.28)); ctx.scale(rs.uniform(1.5, 4), rs.uniform(0.5, 1.2))
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    a, al = cv.arr()
    img = over(img, a, al)
    np.save(path, u8(np.clip(img, 0, 1)))
    return img


def _smooth(pts, per=8):
    p = np.asarray(pts, float)
    if len(p) == 2:
        return np.linspace(p[0], p[1], 6)
    return catmull(p, per)


def layout(text, S, x0, base, seed, jitter=0.012, width_k=0.085, connect=True):
    """-> list of strokes: dict(pts, kind, w0). image coords (y down)."""
    rs = RS(seed)
    strokes = []
    x = x0
    last_end = None
    for ch in text:
        strokes_g, adv = GLYPHS.get(ch, ([], 0.4))
        for si, g in enumerate(strokes_g):
            pts = np.array([(x + px * S, base - py * S) for (px, py) in g], float)
            pts = pts + rs.randn(*pts.shape) * S * jitter
            sm = _smooth(pts)
            if connect and last_end is not None and si == 0 and ch not in ' .':
                a, b = last_end, sm[0]
                if np.hypot(*(b - a)) < S * 2.2:
                    mid = (a + b) / 2 + np.array([0, -S * 0.08])
                    strokes.append(dict(pts=_smooth([a, mid, b]), kind='hair', w0=max(1.2, S * 0.012)))
            strokes.append(dict(pts=sm, kind='ink', w0=S * width_k * rs.uniform(0.9, 1.12), dot=(len(g) == 2 and ch in 'i.')))
            last_end = sm[-1]
        x += adv * S
        if ch == ' ':
            last_end = None
    return strokes, x


def stroke_canvas(st, rs_seed):
    """render one stroke to a cropped coverage map plus an arc-length parameter map."""
    pts = st['pts']
    n0 = len(pts)
    seg_ = np.hypot(*np.diff(pts, axis=0).T)
    Ls = np.concatenate([[0], np.cumsum(seg_)])
    total = Ls[-1] + 1e-6
    pts = resample(pts, 1.5)
    seg_ = np.hypot(*np.diff(pts, axis=0).T)
    Ls = np.concatenate([[0], np.cumsum(seg_)])
    n = len(pts)
    s = Ls / (Ls[-1] + 1e-6)
    w0 = st['w0']
    rs = RS(rs_seed)
    if st['kind'] == 'hair':
        wid = np.full(n, w0) * (0.6 + 0.4 * np.sin(np.pi * s))
    elif st.get('dot'):
        wid = np.full(n, w0 * 1.05)
    else:
        # pressure: bite in, hold, lift off; slight tremor from the hand
        press = np.minimum(1.0, 0.45 + s / 0.14) * (1 - 0.55 * np.clip((s - 0.72) / 0.28, 0, 1) ** 1.3)
        _, tgn = normals_open(pts)
        tgn = np.stack([gaussian_filter1d(tgn[:, 0], 2), gaussian_filter1d(tgn[:, 1], 2)], 1)
        broad = 0.50 + 0.80 * np.abs(tgn[:, 1]) / (np.hypot(tgn[:, 0], tgn[:, 1]) + 1e-6)
        wid = w0 * (0.40 + 0.78 * press) * broad * (1 + 0.06 * gaussian_filter1d(rs.randn(n), 3))
    pad = int(w0 * 1.6 + 8)
    x0, y0 = int(pts[:, 0].min() - pad), int(pts[:, 1].min() - pad)
    x1, y1 = int(pts[:, 0].max() + pad), int(pts[:, 1].max() + pad)
    w_, h_ = x1 - x0, y1 - y0
    cv = Cv(w_, h_)
    ctx = cv.ctx
    P = pts - np.array([x0, y0])
    ink_poly(ctx, P, wid, (1, 1, 1), alpha=1.0 if st['kind'] == 'ink' else 0.5)
    if st['kind'] == 'ink' and not st.get('dot') and w0 > 6:
        # bristle edge and dry-brush gaps ("flying white") in the last third of the stroke
        for b in range(int(max(3, w0 / 3))):
            u = (b + 0.5) / int(max(3, w0 / 3)) - 0.5
            nrm, _ = normals_open(P)
            off = u * wid * 0.95
            i0 = int(n * 0.55)
            if rs.rand() < 0.45:
                a0 = int(n * rs.uniform(0.55, 0.85)); a1 = min(n - 1, a0 + int(n * rs.uniform(0.08, 0.3)))
                path_ = P[a0:a1] + nrm[a0:a1] * off[a0:a1, None]
                if len(path_) > 2:
                    ctx.set_operator(cairo.OPERATOR_CLEAR)
                    ctx.set_line_width(max(0.8, w0 * 0.07))
                    ctx.move_to(*path_[0])
                    for q in path_[1:]:
                        ctx.line_to(*q)
                    ctx.stroke()
                    ctx.set_operator(cairo.OPERATOR_OVER)
        # fine hair at the stroke head (where the loaded brush lands)
        for b in range(4):
            ctx.set_source_rgba(1, 1, 1, 0.7)
            c = P[0] + rs.randn(2) * w0 * 0.35
            ctx.arc(c[0], c[1], w0 * rs.uniform(0.15, 0.3), 0, 2 * math.pi)
            ctx.fill()
    a, al = cv.arr()
    cov = al.astype(np.float32)
    # parameter map: nearest-arc-length lookup via a coarse raster of the path
    par = np.full((h_, w_), -1.0, np.float32)
    for i in range(n - 1):
        pass
    cvp = Cv(w_, h_)
    cp = cvp.ctx
    cp.set_antialias(cairo.ANTIALIAS_NONE)
    nrm, _ = normals_open(P)
    L = P + nrm * wid[:, None] * 0.55
    R = P - nrm * wid[:, None] * 0.55
    for i in range(n - 1):
        quad = np.array([L[i], L[i + 1], R[i + 1], R[i]])
        v = (s[i] + s[i + 1]) / 2
        # encode in 16 bit over R,G
        q = int(v * 65535)
        cp.set_source_rgb((q >> 8) / 255.0, (q & 255) / 255.0, 1.0)
        poly_path(cp, quad, True)
        cp.fill()
    cp.set_antialias(cairo.ANTIALIAS_NONE)
    arr = cvp.surf.get_data()
    st_ = cvp.surf.get_stride()
    buf = np.frombuffer(arr, np.uint8).reshape(h_, st_ // 4, 4)[:, :w_]
    valid = buf[..., 2].astype(np.int32) * 256 + buf[..., 1].astype(np.int32)
    ok = buf[..., 3] > 128
    par = np.where(ok, valid / 65535.0, -1.0).astype(np.float32)
    # fill edge pixels from neighbours
    big = np.where(par < 0, -1.0, par)
    for _ in range(3):
        d = cv2.dilate(big, np.ones((3, 3), np.uint8))
        big = np.where(big < 0, d, big)
    par = big
    return dict(x0=x0, y0=y0, cov=cov, par=par, total=total, kind=st['kind'])


def build_text(text, S, x0, base, seed, width_k=0.085, speed=3400.0, t_start=0.0, pause_word=0.10, hair_boost=2.4):
    strokes, xend = layout(text, S, x0, base, seed, width_k=width_k)
    out = []
    t = t_start
    for k, st in enumerate(strokes):
        cv_ = stroke_canvas(st, seed * 131 + k)
        sp = speed * (hair_boost if st['kind'] == 'hair' else 1.0)
        dur = max(0.04, cv_['total'] / sp)
        cv_['t0'] = t
        cv_['dur'] = dur
        t += dur + (0.012 if st['kind'] == 'ink' else 0.0)
    return out, strokes, t


def build_all(speed_title=3600.0, speed_sub=3600.0):
    path = os.path.join(PLATES, 'title_strokes.npz')
    items = []
    S1 = 188.0
    # measure width to centre the title
    _, wend = layout('The Tide Bell', S1, 0, 0, 1)
    x_title = (W - wend) / 2 - 20
    base1 = 640.0
    t = 0.0
    for text, S, xx, base, seed, wk, sp in (('The Tide Bell', S1, x_title, base1, 11, 0.092, speed_title),):
        strokes, xend = layout(text, S, xx, base, seed, width_k=wk)
        for k, st in enumerate(strokes):
            c = stroke_canvas(st, seed * 131 + k)
            sp_ = sp * (2.6 if st['kind'] == 'hair' else 1.0)
            dur = max(0.035, c['total'] / sp_)
            c['t0'] = t; c['dur'] = dur
            c['grp'] = 'title'
            items.append(c)
            t += dur + (0.012 if st['kind'] == 'ink' else 0.0)
    t_title_end = t
    S2 = 54.0
    _, wend2 = layout('Every song begins with one note.', S2, 0, 0, 2)
    x_sub = x_title + 22
    t = 0.0
    for k, st in enumerate(layout('Every song begins with one note.', S2, x_sub, 905.0, 22, width_k=0.07)[0]):
        c = stroke_canvas(st, 22 * 131 + k)
        sp_ = speed_sub * (2.4 if st['kind'] == 'hair' else 1.0)
        dur = max(0.004 if st['kind'] == 'hair' else 0.012, c['total'] / sp_)
        c['t0'] = t; c['dur'] = dur
        c['grp'] = 'sub'
        items.append(c)
        t += dur + (0.003 if st['kind'] == 'ink' else 0.0)
    t_sub_end = t
    _C['items'] = items
    _C['t_title_end'] = t_title_end
    _C['t_sub_end'] = t_sub_end
    return items


def items():
    if 'items' not in _C:
        build_all()
    return _C['items']


def title_duration():
    items()
    return _C['t_title_end'], _C['t_sub_end']


def ink_layer(t_title, t_sub, bloom_t=None):
    """ink density (H,W) at the given writing times (seconds since each group started); None = not started."""
    dens = np.zeros((H, W), np.float32)
    tip = np.zeros((H, W), np.float32)
    for c in items():
        tt = t_title if c['grp'] == 'title' else t_sub
        if tt is None or tt <= c['t0']:
            continue
        prog = min(1.0, (tt - c['t0']) / c['dur'])
        cov, par = c['cov'], c['par']
        vis = cov * np.clip((prog - par) / 0.02 + 0.5, 0, 1) * (par >= 0)
        if c['kind'] == 'hair':
            vis = vis * 0.40
        h_, w_ = cov.shape
        x0, y0 = c['x0'], c['y0']
        Y0, X0 = max(0, y0), max(0, x0)
        Y1, X1 = min(H, y0 + h_), min(W, x0 + w_)
        if Y1 <= Y0 or X1 <= X0:
            continue
        sub = vis[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
        dens[Y0:Y1, X0:X1] = np.maximum(dens[Y0:Y1, X0:X1], sub)
        if prog < 1.0:
            wet = np.exp(-((prog - par[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]) / 0.08) ** 2) * (cov[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] > 0.3)
            tip[Y0:Y1, X0:X1] = np.maximum(tip[Y0:Y1, X0:X1], wet * (par[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] <= prog))
    return dens, tip


# ------------------------------------------------------------------ the hanko
SEAL = {
    'chou': [  # 潮 (stroke polylines in a unit box, y down)
        [(0.10, 0.12), (0.17, 0.20)], [(0.06, 0.32), (0.16, 0.40)], [(0.15, 0.56), (0.08, 0.74), (0.04, 0.92)],
        [(0.28, 0.10), (0.60, 0.10)], [(0.44, 0.02), (0.44, 0.26)],
        [(0.31, 0.26), (0.58, 0.26), (0.58, 0.50), (0.31, 0.50), (0.31, 0.26)], [(0.31, 0.38), (0.58, 0.38)],
        [(0.28, 0.62), (0.62, 0.62)], [(0.45, 0.50), (0.45, 0.98)],
        [(0.70, 0.06), (0.69, 0.78), (0.60, 0.96)], [(0.70, 0.06), (0.95, 0.06), (0.95, 0.90), (0.88, 0.96)],
        [(0.70, 0.30), (0.95, 0.30)], [(0.70, 0.52), (0.95, 0.52)]],
    'on': [  # 音
        [(0.46, 0.02), (0.54, 0.12)], [(0.14, 0.18), (0.86, 0.18)], [(0.30, 0.28), (0.22, 0.40)], [(0.70, 0.28), (0.78, 0.40)],
        [(0.12, 0.46), (0.88, 0.46)],
        [(0.28, 0.56), (0.72, 0.56), (0.72, 0.96), (0.28, 0.96), (0.28, 0.56)], [(0.28, 0.76), (0.72, 0.76)]],
}


def hanko_image(size=190, seed=7):
    """the seal 潮音: vertical rectangle, cinnabar strokes, uneven pressure. returns (rgba float premult, w, h)."""
    rs = RS(seed)
    w_, h_ = size, int(size * 1.5)
    cv = Cv(w_ * 2, h_ * 2)
    ctx = cv.ctx
    ctx.scale(2, 2)
    # border: slightly irregular rounded rectangle
    pad = 8
    pts = []
    for (x, y) in ((pad, pad), (w_ - pad, pad), (w_ - pad, h_ - pad), (pad, h_ - pad)):
        pass
    border = np.array([(pad, pad + 4), (pad + 3, pad), (w_ - pad - 3, pad - 0.5), (w_ - pad, pad + 3), (w_ - pad + 0.5, h_ - pad - 3), (w_ - pad - 4, h_ - pad), (pad + 4, h_ - pad + 0.5), (pad - 0.5, h_ - pad - 4)])
    ctx.set_source_rgb(*VERMILION)
    ink_poly(ctx, np.concatenate([border, border[:1]]), np.full(len(border) + 1, 7.0), VERMILION, closed=False)
    ink_poly(ctx, border, np.full(len(border), 7.0), VERMILION, closed=True)
    box_w = w_ - 2 * pad - 22
    for ci, key in enumerate(('chou', 'on')):
        y_top = pad + 14 + ci * ((h_ - 2 * pad - 24) / 2.0)
        bh = (h_ - 2 * pad - 24) / 2.0 - 6
        bw = bh * 0.92
        x_left = (w_ - bw) / 2
        for k, st in enumerate(SEAL[key]):
            pp = np.array([(x_left + px * bw, y_top + py * bh) for (px, py) in st])
            pp = pp + rs.randn(*pp.shape) * 0.5
            sm = catmull(pp, 6) if len(pp) > 2 else np.linspace(pp[0], pp[1], 6)
            ink_poly(ctx, sm, np.full(len(sm), 4.4) * (0.85 + 0.3 * np.sin(np.linspace(0, 3, len(sm)))), VERMILION)
    a, al = cv.arr()
    # stamp texture: pressure voids and fine speckle where the pad didn't take
    big = cv2.resize(al, (w_, h_), interpolation=cv2.INTER_AREA)
    rgb = cv2.resize(a, (w_, h_), interpolation=cv2.INTER_AREA)
    nz = fbm(h_, w_, seed, cell=7, octaves=3)
    nz2 = fbm(h_, w_, seed + 1, cell=2.0, octaves=2)
    void = np.clip((nz * 0.5 + nz2 * 0.5 - 1.15) * 2.5, 0, 1)
    press = np.clip(1.0 - void * 0.9, 0, 1)
    # lighter toward one corner (uneven press)
    yy, xx = np.mgrid[0:h_, 0:w_].astype(np.float32)
    press *= np.clip(1.0 - 0.28 * ((xx / w_) * 0.6 + (yy / h_) * 0.4) ** 2 * 2.5, 0.55, 1.0)
    return rgb * press[..., None], big * press


def hanko_layer(t_since, center=(1590, 850), angle=-0.035):
    """returns (rgb_premult, alpha) full-frame for the seal at time since the press."""
    if t_since is None or t_since < 0:
        return None
    if 'seal' not in _C:
        _C['seal'] = hanko_image()
    rgb, a = _C['seal']
    h_, w_ = a.shape
    # press-in: scale from 1.10 -> 1.0 with a little rotation settle, ink spreads
    u = min(1.0, t_since / 0.14)
    sc = 1.10 - 0.10 * float(ease_out(u, 2.0))
    ang = angle + 0.03 * (1 - u)
    M = cv2.getRotationMatrix2D((w_ / 2, h_ / 2), -math.degrees(ang), sc)
    M[0, 2] += center[0] - w_ / 2
    M[1, 2] += center[1] - h_ / 2
    ra = cv2.warpAffine(rgb, M, (W, H), flags=cv2.INTER_LINEAR)
    aa = cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR)
    # a brief dark rim as the wet paste squeezes out, then it settles
    bloom = cv2.GaussianBlur(aa, (0, 0), 3.0) * 0.25 * math.exp(-t_since * 7.0)
    k = min(1.0, t_since / 0.06)
    return ra * k, aa * k + bloom * 0.0


def render_title(t_title, t_sub, t_seal, bloom=1.0):
    """paper + ink + seal. all times in seconds (None = not started)."""
    paper = _C.setdefault('paper', build_paper()).copy()
    dens, tip = ink_layer(t_title, t_sub)
    # ink bleeding into the fibres: soft halo that grows as the ink soaks in
    halo = cv2.GaussianBlur(dens, (0, 0), 2.2)
    halo2 = cv2.GaussianBlur(dens, (0, 0), 6.0)
    d = np.clip(dens + 0.10 * halo * bloom, 0, 1)
    d = np.maximum(d, np.clip(halo * 1.4 - 0.55, 0, 0.35))
    ink = INK[None, None, :]
    img = paper * (1 - d[..., None] * 0.97) + ink * (d[..., None] * 0.97)
    # wet sheen at the brush tip
    img = img + tip[..., None] * 0.05
    img = img * (1 - 0.05 * halo2[..., None])
    hs = hanko_layer(t_seal)
    if hs is not None:
        ra, aa = hs
        # cinnabar soaks in: multiply-ish so fibres show through
        img = img * (1 - aa[..., None] * 0.92) + ra * 0.95 + img * 0.0
        img = img * (1 - aa[..., None] * 0.05)
    return np.clip(img, 0, 1)


if __name__ == '__main__':
    import sys, time
    t0 = time.time()
    build_paper()
    items()
    print('built', time.time() - t0, title_duration(), len(items()), flush=True)
    for tt, ts, th_, nm in ((0.4, None, None, 'a'), (1.2, None, None, 'b'), (3.0, 0.5, 0.1, 'c'), (3.4, 1.6, 0.5, 'd')):
        img = render_title(tt, ts, th_)
        cv2.imwrite(os.path.join(WORK, f'title_{nm}.png'), cv2.cvtColor(u8(img), cv2.COLOR_RGB2BGR))
    print('rendered', time.time() - t0)
