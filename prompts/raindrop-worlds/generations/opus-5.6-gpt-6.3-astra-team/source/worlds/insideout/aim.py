import sys; HERE = r"{{FOLDER}}\worlds\insideout"; sys.path.insert(0, HERE); sys.path.insert(0, r"{{FOLDER}}\shared")
import numpy as np, math, io_cam as C
def show(tag, p, M, L):
    fx = L/36*1350; o = []
    for a in (0, 90, 180, 270): v = (np.array((0, 0, 75.))+18.*(math.cos(math.radians(a))*np.array((math.cos(C.PHI_C), math.sin(C.PHI_C), 0))+math.sin(math.radians(a))*np.array((0, 0, 1.)))-p) @ M; o.append((v[0]/-v[2]*fx/1080+.5, .5-v[1]/-v[2]*fx/1350))
    c = (np.array((0, 0, 75.))-p) @ M; o = np.array(o); print("AIM %-22s centre %.2f %.2f  wide %.2f high %.2f  dist %.0f alt %.0f" % (tag, c[0]/-c[2]*fx/1080+.5, .5-c[1]/-c[2]*fx/1350, np.ptp(o[:, 0]), np.ptp(o[:, 1])*1.25, np.linalg.norm(c), C.R-np.linalg.norm(p)))
F = [91, 120, 136, 142, 148, 154, 160, 166]; p, M, l = C.cam(F); [show("now f%d" % f, p[i], M[i], l[i]) for i, f in enumerate(F)]
for dp, s, h, el in ((0, 38, 48, 38), (.2, 38, 48, 38), (.35, 38, 48, 38), (.5, 38, 48, 38), (.35, 34, 40, 38), (.35, 46, 54, 36), (.35, 40, 50, 42)):
    q, up, ea, no = C.sph(math.pi-dp, s, h); e = math.radians(el); show("dphi%.2f s%d h%d el%d" % (dp, s, h, el), q, C.basis(C.unit(math.cos(e)*no+math.sin(e)*up), up), 24)
