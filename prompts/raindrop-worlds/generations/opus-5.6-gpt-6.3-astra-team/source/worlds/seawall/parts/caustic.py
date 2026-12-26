"""tileable caustics picture, baked once with numpy + scipy: python parts/caustic.py"""
import numpy as np, os
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
N = 1024; r = np.random.default_rng(3); c = (np.arange(N)+.5)/N; X, Y = np.meshgrid(c, c); A = 0
for k, (n, w) in enumerate(((90, 1.), (230, .6))):
    p = r.random((n, 2)); q = np.concatenate([p+[i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); wx = X+.010*np.sin(2*np.pi*(3*Y+k*.3))+.006*np.sin(2*np.pi*(7*X+.2)); wy = Y+.010*np.sin(2*np.pi*(4*X+.6))+.006*np.sin(2*np.pi*(6*Y+k)); d = cKDTree(q).query(np.c_[wx.ravel(), wy.ravel()], 3)[0].reshape(N, N, 3)*np.sqrt(n)
    A = A+w*(np.exp(-((d[..., 1]-d[..., 0])/.085)**1.0)+.8*np.exp(-((d[..., 2]-d[..., 0])/.16)**2))
A = gaussian_filter(A, 1.2, mode="wrap"); A = A/np.percentile(A, 99.7); Image.fromarray((np.clip(A, 0, 1)*255).astype(np.uint8)).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "caustic.png")); print("mean", np.clip(A, 0, 1).mean())
