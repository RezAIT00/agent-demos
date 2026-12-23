"""Frame grid of the whole film (or a stretch) from flight.json on the CPU: python flight/film_grid.py out.jpg [scene frames a,b,c or a-b:n] [flight.json]"""
import sys, os, json, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import soft; from PIL import Image, ImageDraw
from fmath import *
from concurrent.futures import ThreadPoolExecutor
def qm(q): w, x, y, z = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
def fr(e):
    M = np.tile(np.eye(4), (8, 1, 1))
    for k, w in enumerate(e["wedges"]): M[k, :3, 3] = w[:3]; M[k, :3, :3] = qm(w[3:])
    a, h = np.radians(e["sun_az"]), np.radians(e["sun_el"]); return dict(mats=M, cam=np.array(e["cam"][:3]), R=qm(e["cam"][3:7]), lens=e["cam"][7], core=np.array(e["core_pos"], float), core_r=44 * e["core_scale"], core_p=e["core_power"], sun_dir=(np.sin(a) * np.cos(h), np.cos(a) * np.cos(h), np.sin(h)), sun=1.6 * e["sun"] / 5.5, night=e["night"], cloud_z=-330. - e["cloud_drop"], white=e["white"], expo=e["exposure"], turn=800 < e["scene_frame"] <= 1622.5)
if __name__ == "__main__":
    F = json.load(open(sys.argv[3] if len(sys.argv) > 3 else "flight/flight.json")); s = np.array([e["scene_frame"] for e in F]); q = sys.argv[2] if len(sys.argv) > 2 else "1-1800:48"
    if ":" in q: r, n = q.split(":"); a, b = map(float, r.split("-")); i0, i1 = np.searchsorted(s, a), min(len(s) - 1, np.searchsorted(s, b)); ix = np.unique(np.linspace(i0, i1, int(n)).round().astype(int))
    else: ix = [min(len(s) - 1, int(np.searchsorted(s, float(x)))) for x in q.split(",")]
    soft.world(1)
    with ThreadPoolExecutor(3) as ex: R = list(ex.map(lambda i: soft.render(fr(F[i]), 480, 270), ix))
    n = 6 if len(ix) > 12 else 4; G = Image.new("RGB", (480 * n, 270 * -(-len(ix) // n)))
    for j, (i, (im, st)) in enumerate(zip(ix, R)): t = Image.fromarray(im); ImageDraw.Draw(t).text((5, 4), f"film {i + 1}  scene {s[i]:.0f}  rate {F[i]['rate']:.2f}  land {st['land'] * 100:.0f} open {st['open'] * 100:.0f} core {st['core'] * 100:.0f}", fill=(255, 255, 90)); G.paste(t, (j % n * 480, j // n * 270))
    G.save(sys.argv[1], quality=88); print("GRID", len(ix))
