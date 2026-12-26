"""same.py <dir> f1 f2 ..: are my newly rendered frames the same picture as the published plates? mean difference of 255, at full size and at 270 px"""
import sys, numpy as np
from PIL import Image
d=sys.argv[1]
for f in sys.argv[2:]:
    a=Image.open("%s/f_%s.png"%(d,f)).convert("RGB"); b=Image.open("../../plates/kaleido/p_%s.png"%f).convert("RGB"); b=b.resize(a.size,Image.BOX) if a.size!=b.size else b
    q=lambda i,s:np.asarray(i.resize(s,Image.BOX)).astype(float); D=abs(q(a,a.size)-q(b,a.size)); E=abs(q(a,(270,337))-q(b,(270,337))); print(f,a.size,"full %.2f"%D.mean(),"small %.2f, worst block %.1f"%(E.mean(),E.max()))
