import sys; HERE = r"{{FOLDER}}\worlds\insideout"; sys.path.insert(0, HERE); sys.path.insert(0, r"{{FOLDER}}\shared")
import numpy as np, io_cam as C
print("AT POP", C.POP, "SLAM", C.SLAM, "R", C.R)
F = list(range(338, 378, 2)); p, M, l = C.cam(F)
for i, f in enumerate(F): c = (-p[i])@M[i]; z = -c[2]; print("AT", f, "dist %.1f" % np.linalg.norm(p[i]), "x %.2f y %.2f z %.1f" % (c[0]/abs(z)*l[i]/36*1350/1080+.5, .5-c[1]/abs(z)*l[i]/36, z), "lens %.1f" % l[i])
F = [152, 156, 160, 162, 164, 166, 168, 170, 172, 176]; p, M, l = C.cam(F)
for i, f in enumerate(F): print("AT", f, "alt %.0f" % (C.R-np.linalg.norm(p[i])), p[i].round(0), "lens %.1f" % l[i], "fwd", (-M[i][:, 2]).round(2), "right", M[i][:, 0].round(2))
