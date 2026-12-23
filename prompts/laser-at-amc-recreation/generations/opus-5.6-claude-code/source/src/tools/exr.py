"""exr.py out.jpg cols expo f1.exr f2.exr ... : quick look at Blender renders (simple tone map), optional reference frames under them (ref:NNN)"""
import sys, os; sys.path[:0] = ['src', 'src/lib']
import OpenEXR, numpy as np, cv2
def load(p):
    with OpenEXR.File(p) as f:
        c = f.channels(); k = 'RGBA' if 'RGBA' in c else ('RGB' if 'RGB' in c else None)
        if k: return np.asarray(c[k].pixels, 'f4')
        return np.stack([np.asarray(c[x].pixels, 'f4') for x in 'RGBA'], -1)
if __name__ == '__main__':
    out, cols, ex = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]); T = []; w = int(2480 / cols)
    for a in sys.argv[4:]:
        if a.startswith('ref:'): im = cv2.imread(f'work/ref/a/{int(a[4:]):05d}.jpg')
        else: x = load(a)[..., :3] * ex; x = 1 - np.exp(-np.clip(x, 0, 99)); im = np.uint8(255 * np.clip(x, 0, 1) ** (1 / 2.2))[..., ::-1]
        T.append(cv2.resize(im, (w, int(w * .41875)), interpolation=cv2.INTER_AREA))
    while len(T) % cols: T.append(T[0] * 0)
    cv2.imwrite(out, np.vstack([np.hstack(T[i:i + cols]) for i in range(0, len(T), cols)]), [1, 90])
