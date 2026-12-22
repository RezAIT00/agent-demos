"""relief.npy: 4096 m periodic tile of rock knobs at 2 m, centimetres, int16."""
import numpy as np, sim
r=np.random.default_rng(1842); n=2048
a=sim.fbm(n,2.0,r,7,60,1.6); b=sim.fbm(n,2.0,r,5,26,1.2); w=sim.fbm(n,2.0,r,60,600)
rid=1-np.abs(a)*1.25; v=.55*(rid-rid.mean())/rid.std()+.32*b
v=v*np.clip(.75+.35*w,.2,1.6)
np.save("relief.npy",np.clip(v*62,-260,260).astype(np.int16)); print(v.std()*.62, np.abs(v).max()*.62)
