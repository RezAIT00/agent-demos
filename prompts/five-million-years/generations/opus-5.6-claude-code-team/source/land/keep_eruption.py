"""Keep the eruption (t <= 6 s) of the live 4 m map set, so that later runs only have to redo rivers, reef and life."""
import numpy as np, api, json
m=api.meta()["layers"]; T=np.array(m["height"]["times"]); k=np.flatnonzero(T<=6.0001); o=(2048-1408)//2
h=api._file("height")[k[0]:k[-1]+1,o:o+1408,o:o+1408]; l=api._file("lava")[k[0]:k[-1]+1,o:o+1408,o:o+1408]
np.savez_compressed("work/erupt.npz",t=T[k],h=h,lava=l); print(h.shape)
