import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import extras
for c in ("WORLD","CAVITY"):
    for n,V,T in extras.seat_tris(c): print("OBJ",c,n,len(T),V.min(0).round(2),V.max(0).round(2))
