"""Lossless, random-access storage for the map stacks (numpy + zlib only, so Blender's Python can read it).
Each frame is cut into 8 bands; each band = 2-D difference, low bytes then high bytes, zlib.  The index sits at the end of the file."""
import os, zlib
import numpy as np
from concurrent.futures import ThreadPoolExecutor
BANDS = 8
_pool = None


def pool():
    global _pool
    if _pool is None: _pool = ThreadPoolExecutor(8)
    return _pool


def enc(a):
    d = np.diff(a, axis=1, prepend=np.zeros((a.shape[0], 1), a.dtype))         # integers wrap round, so nothing is lost
    d = np.diff(d, axis=0, prepend=np.zeros((1, a.shape[1]), a.dtype))
    if a.dtype == np.int16:
        d = ((d << 1) ^ (d >> 15)).view(np.uint8).reshape(-1, 2); b = d[:, 0].tobytes() + d[:, 1].tobytes()
    else: b = d.tobytes()
    return zlib.compress(b, 5)


def dec(b, shape, dt):
    r = np.frombuffer(zlib.decompress(b), np.uint8)
    if dt == np.int16:
        n = r.size // 2; u = np.empty((n, 2), np.uint8); u[:, 0] = r[:n]; u[:, 1] = r[n:]; u = u.view(np.uint16).ravel()
        d = ((u >> 1) ^ (np.uint16(0) - (u & 1))).view(np.int16).reshape(shape)
    else: d = r.reshape(shape)
    d = np.cumsum(d, axis=0, dtype=dt)
    return np.cumsum(d, axis=1, dtype=dt, out=d)


class Writer:
    def __init__(s, path, dtype, ny, nx):
        s.f = open(path, "wb"); s.dt = np.dtype(dtype); s.ny, s.nx = ny, nx; s.off = [0]; s.n = 0

    def add(s, a):
        assert a.dtype == s.dt and a.shape == (s.ny, s.nx)
        e = np.linspace(0, s.ny, BANDS + 1).astype(int)
        for b in pool().map(enc, [a[p:q] for p, q in zip(e[:-1], e[1:])]):
            s.f.write(b); s.off.append(s.off[-1] + len(b))
        s.n += 1

    def close(s):
        np.array(s.off, np.int64).tofile(s.f)
        np.array([s.n, s.ny, s.nx, s.dt.itemsize, 0x4C414E44], np.int64).tofile(s.f); s.f.close()


class Reader:
    """reader[k] = frame k, exactly the array that was written"""

    def __init__(s, path):
        s.m = np.memmap(path, np.uint8, "r"); n, ny, nx, w, magic = np.frombuffer(s.m[-40:].tobytes(), np.int64)
        assert magic == 0x4C414E44, path
        s.shape = (int(n), int(ny), int(nx)); s.dtype = np.dtype(np.int16 if w == 2 else np.uint8)
        c = int(n) * BANDS + 1; s.off = np.frombuffer(s.m[-40 - 8 * c:-40].tobytes(), np.int64); s.e = np.linspace(0, ny, BANDS + 1).astype(int)

    def __len__(s): return s.shape[0]

    def __getitem__(s, k):
        out = np.empty(s.shape[1:], s.dtype); k = range(s.shape[0])[k]

        def one(b):
            i = k * BANDS + b; p, q = s.e[b], s.e[b + 1]
            out[p:q] = dec(s.m[s.off[i]:s.off[i + 1]].tobytes(), (q - p, s.shape[2]), s.dtype)
        list(pool().map(one, range(BANDS)))
        return out
