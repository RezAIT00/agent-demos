"""Everything generated on the CPU: particle targets, glyph atlases, the code
texture (made from this project's own shaders) and the title distance field.
"""
import itertools
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from scipy.spatial import cKDTree

SRC = Path(__file__).resolve().parent
FONTS = Path("C:/Windows/Fonts")

TITLE_TEXT = "SONNET 5.6"
TITLE_FONT = "palab.ttf"
TITLE_WIDTH = 5.9            # world units spanned by the lettering


def font(name, size, index=0):
    return ImageFont.truetype(str(FONTS / name), size, index=index)


def mask_points(mask: np.ndarray, n: int, rng) -> np.ndarray:
    """n random sub-pixel points inside an antialiased mask, as (x, y) pixels."""
    p = mask.astype(np.float64).ravel()
    p /= p.sum()
    idx = rng.choice(p.size, n, p=p)
    y, x = np.divmod(idx, mask.shape[1])
    return np.stack([x + rng.random(n), y + rng.random(n)], axis=1)


def question_particles(text: str, type_times, type_start, type_dur, n=650_000):
    rng = np.random.default_rng(3)
    f = font("consolab.ttf", 150)
    adv = f.getlength("m")
    w, h = int(adv * len(text)) + 40, 240
    img = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    for i, ch in enumerate(text):
        d.text((20 + i * adv, 170), ch, font=f, fill=255, anchor="ls")
    mask = np.asarray(img)
    pts = mask_points(mask, n, rng)
    unit = 6.1 / w
    pos = np.zeros((n, 3), np.float32)
    pos[:, 0] = (pts[:, 0] - w / 2) * unit
    pos[:, 1] = -(pts[:, 1] - 120) * unit + 0.12
    char = np.clip(((pts[:, 0] - 20) / adv).astype(int), 0, len(text) - 1)
    order = ((np.asarray(type_times) - type_start) / type_dur)[char]
    seed = rng.random((n, 4)).astype(np.float32)
    layout = {"x0": (20 - w / 2) * unit, "advance": adv * unit, "y": 0.12 + 0.17}
    return np.hstack([pos, seed, order[:, None].astype(np.float32)]).astype(np.float32), layout


def letter_atlas():
    chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ?!&{}();=<>*"
    cell = 96
    img = Image.new("L", (cell * 8, cell * 8), 0)
    d = ImageDraw.Draw(img)
    f = font("palai.ttf", 70)
    for i, ch in enumerate(chars[:64]):
        x, y = (i % 8) * cell + cell / 2, (i // 8) * cell + cell / 2
        d.text((x, y), ch, font=f, fill=255, anchor="mm")
    return img


def letter_particles(n=2400):
    rng = np.random.default_rng(4)
    data = np.hstack([rng.random((n, 4)), rng.integers(0, 64, (n, 1))])
    return data.astype(np.float32)


def polytope_particles(per_edge=150):
    """The 120-cell: 600 vertices and 1200 edges."""
    phi = (1 + 5 ** 0.5) / 2
    verts = set()

    def even_perms():
        for p in itertools.permutations(range(4)):
            inv = sum(p[i] > p[j] for i in range(4) for j in range(i + 1, 4))
            if inv % 2 == 0:
                yield p

    def add(base, perms):
        nz = [i for i, v in enumerate(base) if v != 0]
        for signs in itertools.product((1, -1), repeat=len(nz)):
            v = list(base)
            for i, s in zip(nz, signs):
                v[i] *= s
            for p in perms:
                verts.add(tuple(round(v[p[k]], 9) for k in range(4)))

    every = list(itertools.permutations(range(4)))
    even = list(even_perms())
    s5 = 5 ** 0.5
    add([0, 0, 2, 2], every)
    add([1, 1, 1, s5], every)
    add([phi ** -2, phi, phi, phi], every)
    add([phi ** -1, phi ** -1, phi ** -1, phi ** 2], every)
    add([0, phi ** -2, 1, phi ** 2], even)
    add([0, phi ** -1, phi, s5], even)
    add([phi ** -1, 1, phi, 2], even)
    v = np.array(sorted(verts))
    assert len(v) == 600, len(v)
    d = np.linalg.norm(v[:, None] - v[None, :], axis=2)
    short = d[d > 1e-6].min()
    edges = np.argwhere(np.triu(np.abs(d - short) < 1e-4, 1))
    assert len(edges) == 1200, len(edges)
    rng = np.random.default_rng(120)
    a = np.repeat(v[edges[:, 0]], per_edge, axis=0)
    b = np.repeat(v[edges[:, 1]], per_edge, axis=0)
    u = np.tile((np.arange(per_edge) + 0.5) / per_edge, len(edges))
    u += rng.uniform(-0.5, 0.5, u.size) / per_edge
    r = np.repeat(rng.random(len(edges)), per_edge)
    return np.hstack([a, b, u[:, None], r[:, None]]).astype(np.float32)


def neural_particles(nodes=5200, per_edge=170):
    """A random neural graph along the flight path, sampled into motes."""
    rng = np.random.default_rng(55)
    pts = []
    tree_min = 0.62
    while len(pts) < nodes:
        r = np.sqrt(rng.uniform(0.55 ** 2, 6.2 ** 2))
        a = rng.uniform(0, 2 * np.pi)
        p = np.array([r * np.cos(a), r * np.sin(a) * 0.72, rng.uniform(-1.0, 34.0)])
        if pts and rng.random() < 0.9:
            q = np.array(pts[-400:])
            if np.min(np.sum((q - p) ** 2, axis=1)) < tree_min ** 2:
                continue
        pts.append(p)
    pts = np.array(pts)
    _, near = cKDTree(pts).query(pts, k=5)
    edges = sorted({tuple(sorted((i, int(j)))) for i, row in enumerate(near) for j in row[1:]
                    if rng.random() < 0.72})
    e = np.array(edges)
    p0, p2 = pts[e[:, 0]], pts[e[:, 1]]
    length = np.linalg.norm(p2 - p0, axis=1, keepdims=True)
    p1 = 0.5 * (p0 + p2) + rng.normal(0, 0.22, p0.shape) * length
    n = len(e)
    u = np.tile((np.arange(per_edge) + 0.5) / per_edge, n) + rng.uniform(-0.5, 0.5, n * per_edge) / per_edge
    h = np.repeat(rng.random(n), per_edge)
    fibres = np.hstack([np.repeat(p0, per_edge, 0), np.repeat(p1, per_edge, 0), np.repeat(p2, per_edge, 0),
                        u[:, None], h[:, None], np.zeros((n * per_edge, 1))])
    somas = np.hstack([pts, pts, pts, np.full((nodes, 1), 0.5), rng.random((nodes, 1)), np.ones((nodes, 1))])
    return np.vstack([fibres, somas]).astype(np.float32)


def heart_particles(n=420_000):
    """Points on (x^2 + 9/4 y^2 + z^2 - 1)^3 = x^2 z^3 + 9/80 y^2 z^3."""
    rng = np.random.default_rng(9)
    d = rng.normal(size=(n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)

    def f(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        return (x * x + 2.25 * y * y + z * z - 1) ** 3 - x * x * z ** 3 - 0.1125 * y * y * z ** 3

    lo, hi = np.zeros(n), np.full(n, 2.0)
    for _ in range(36):
        m = 0.5 * (lo + hi)
        inside = f(d * m[:, None]) < 0
        lo, hi = np.where(inside, m, lo), np.where(inside, hi, m)
    shell = 1.0 - np.abs(rng.normal(0, 0.018, n))
    deep = rng.random(n) < 0.12
    shell[deep] = rng.random(deep.sum()) ** 0.4
    p = d * (lo * shell)[:, None]
    pos = np.stack([p[:, 0], p[:, 2] - 0.1, p[:, 1]], axis=1)
    return np.hstack([pos, rng.random((n, 4))]).astype(np.float32)


def knot_particles(n=300_000):
    """Surface samples of the glass knot in glass.frag."""
    rng = np.random.default_rng(12)
    a = rng.uniform(-np.pi, np.pi, n)
    k = rng.integers(0, 2, n)
    ph = 1.5 * a + k * np.pi
    th = rng.uniform(0, 2 * np.pi, n)
    qx = 0.46 * np.cos(ph) + 0.205 * np.cos(th)
    qy = 0.46 * np.sin(ph) + 0.205 * np.sin(th)
    pos = np.stack([(1 + qx) * np.cos(a), qy, (1 + qx) * np.sin(a)], axis=1)
    return np.hstack([pos, rng.random((n, 4))]).astype(np.float32)


def title_field():
    """Signed distance field of the title; returns (float32 image, world size)."""
    f = font(TITLE_FONT, 560)
    track = 24
    widths = [f.getlength(c) for c in TITLE_TEXT]
    ink = int(sum(widths) + track * (len(TITLE_TEXT) - 1))
    pad = 150
    w, h = ink + 2 * pad, 700
    img = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    cap_top = f.getbbox("S", anchor="ls")[1]            # negative
    base = h / 2 - cap_top / 2
    x = pad
    for c, cw in zip(TITLE_TEXT, widths):
        d.text((x, base), c, font=f, fill=255, anchor="ls")
        x += cw + track
    m = np.asarray(img) > 127
    sdf = ndimage.distance_transform_edt(~m) - ndimage.distance_transform_edt(m)
    sdf = ndimage.gaussian_filter(sdf.astype(np.float32), 1.2)
    unit = TITLE_WIDTH / ink
    # rows stored bottom-up so that texture v grows with world y
    return np.ascontiguousarray((sdf * unit)[::-1]).astype(np.float32), (w * unit, h * unit), np.asarray(img)[::-1]


def title_particles(mask_up: np.ndarray, size, n=900_000, depth=0.20):
    rng = np.random.default_rng(56)
    pts = mask_points(mask_up, n, rng)
    h, w = mask_up.shape
    pos = np.zeros((n, 3), np.float32)
    pos[:, 0] = (pts[:, 0] / w - 0.5) * size[0]
    pos[:, 1] = (pts[:, 1] / h - 0.5) * size[1]
    pos[:, 2] = rng.choice([-1.0, 1.0], n) * depth * np.where(rng.random(n) < 0.7, 1.0, rng.random(n))
    return np.hstack([pos, rng.random((n, 4))]).astype(np.float32)


KEYWORDS = {"float", "vec2", "vec3", "vec4", "uniform", "for", "if", "else", "return", "void", "in", "out",
            "int", "const", "break", "continue", "mat2", "mat3", "def", "class", "import", "from", "while"}


def code_texture(width=2048, height=4096):
    """Monospace dump of the shaders. R = glyph coverage, G = syntax class."""
    text = []
    for name in ("neural.vert", "blackhole.frag", "bulb.frag", "glass.frag", "eye.frag", "fractal.frag",
                 "dawn.frag", "title.frag", "monolith.frag"):
        path = SRC / "shaders" / name
        text += path.read_text(encoding="utf-8").splitlines()
    f = font("consolab.ttf", 22)
    lh = 27
    glyph = Image.new("L", (width, height), 0)
    cls = Image.new("L", (width, height), 25)
    dg, dc = ImageDraw.Draw(glyph), ImageDraw.Draw(cls)
    adv = f.getlength("m")
    rows = height // lh
    col_w = width // 2
    i = 0
    token = re.compile(r"//.*|\d+\.?\d*|[A-Za-z_]\w*|\s+|.")
    for column in range(2):
        for row in range(rows):
            line = text[i % len(text)].rstrip()
            i += 1
            x = column * col_w + 16
            y = row * lh + 2
            for m in token.finditer(line[: int((col_w - 30) / adv)]):
                t = m.group(0)
                if t.startswith("//"):
                    v = 230
                elif t[0].isdigit():
                    v = 180
                elif t in KEYWORDS:
                    v = 80
                elif t.startswith("u") and len(t) > 1 and t[1].isupper():
                    v = 130
                else:
                    v = 25
                if not t.isspace():
                    dg.text((x, y), t, font=f, fill=255)
                    dc.rectangle([x - 1, row * lh, x + len(t) * adv + 1, row * lh + lh - 1], fill=v)
                x += len(t) * adv
    return np.dstack([np.asarray(glyph), np.asarray(cls)])


def shard_mesh(nx=22, ny=13):
    """Jittered triangle mesh over the frame: uv, centroid, barycentric, seed."""
    rng = np.random.default_rng(6)
    gx, gy = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1))
    pts = np.stack([gx, gy], axis=2)
    j = rng.uniform(-0.38, 0.38, pts.shape) / np.array([nx, ny])
    j[0, :, 1] = j[-1, :, 1] = 0
    j[:, 0, 0] = j[:, -1, 0] = 0
    pts += j
    out = []
    for y in range(ny):
        for x in range(nx):
            a, b, c, d = pts[y, x], pts[y, x + 1], pts[y + 1, x + 1], pts[y + 1, x]
            tris = [(a, b, c), (a, c, d)] if rng.random() < 0.5 else [(a, b, d), (b, c, d)]
            for tri in tris:
                centre = sum(tri) / 3
                seed = rng.random() * 100
                for k, p in enumerate(tri):
                    bary = [0, 0, 0]
                    bary[k] = 1
                    out.append([*p, *centre, *bary, seed])
    return np.array(out, np.float32)
