"""t_qa.py - pick seeded random frames from every shot and write 1:1 crops (for the final visual QA pass)."""
import os, sys
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FR = os.path.join(ROOT, 'work', 'frames')
OUT = os.path.join(ROOT, 'work', 'qa')
os.makedirs(OUT, exist_ok=True)
SHOTS = [(0, 168), (168, 336), (336, 432), (432, 600), (600, 768), (768, 936), (936, 1056), (1056, 1248), (1248, 1440)]
rs = np.random.RandomState(int(sys.argv[1]) if len(sys.argv) > 1 else 5)
picks = []
for si, (a, b) in enumerate(SHOTS):
    for k in range(2):
        picks.append((si + 1, int(rs.randint(a + 4, b - 4))))
print(picks)
rows = []
for n, (si, f) in enumerate(picks):
    im = cv2.imread(os.path.join(FR, '%05d.png' % f))
    # crop around the busiest 1:1 region (highest local contrast) in a coarse grid
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    lap = np.abs(cv2.Laplacian(cv2.GaussianBlur(g, (0, 0), 1.0), cv2.CV_32F))
    best, bx, by = -1, 0, 0
    for y in range(0, 1152 - 480 + 1, 80):
        for x in range(0, 2048 - 640 + 1, 80):
            s = lap[y:y + 480, x:x + 640].mean()
            if s > best:
                best, bx, by = s, x, y
    crop = im[by:by + 480, bx:bx + 640].copy()
    cv2.putText(crop, f'shot {si}  frame {f}  ({bx},{by})', (8, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    rows.append(crop)
for k in range(0, len(rows), 3):
    r = rows[k:k + 3]
    while len(r) < 3:
        r.append(np.zeros_like(rows[0]))
    cv2.imwrite(os.path.join(OUT, f'qa_{k // 3}.png'), np.concatenate(r, 1))
print('written', len(rows))
