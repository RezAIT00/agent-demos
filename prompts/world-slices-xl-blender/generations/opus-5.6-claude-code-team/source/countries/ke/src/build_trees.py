import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from a5 import *
ws.fresh(); D = P("countries/ke/assets/trees_npz")
def bark(name, tex, tint=(1, 1, 1), sat=1.0, val=1.0, white=False):
    n = mat(name); uv = n.uv(); c, _ = n.img(f"shared/tex/{tex}/{tex}_diff.jpg", uv); nr, _ = n.img(f"shared/tex/{tex}/{tex}_nor.jpg", uv, True); ro, _ = n.img(f"shared/tex/{tex}/{tex}_rough.jpg", uv, True)
    r = n.rnd(); z = n.sep(n.obj())[2]
    if white:   # ghost gum: cream trunk with salmon and grey patches, dark rough bark at the foot
        p = n.noise(n.obj(), 1.4, 5, .6, .6); q = n.noise(n.obj(), 5, 4, .6)
        w = n.ramp(p, [(.3, (.62, .55, .46)), (.47, (.57, .51, .44)), (.53, (.47, .40, .33)), (.6, (.64, .58, .50)), (.75, (.56, .44, .34))])
        w = n.mix(n.ss(q, .55, .7), w, n.mix(.5, w, (.33, .30, .27)))
        foot = n.ss(n.add(z, n.mul(p, 2.4)), 3.0, 1.2); c = n.mix(foot, n.mix(.35, w, n.mix(1, w, n.hsv(c, .5, .3, 2.1), "MULTIPLY")), n.hsv(c, .5, .8, .75))
    c = n.hsv(n.mix(1, c, tint, "MULTIPLY"), .5, sat, n.mul(val, n.remap(r, 0, 1, .82, 1.15)))
    return n.out(n.bsdf(c, ro, normal=n.nmap(nr, 1.0)))
ac = [(.055, .075, .018), (.085, .105, .026), (.12, .13, .034), (.17, .155, .05)]
gu = [(.055, .080, .036), (.085, .110, .053), (.125, .145, .072), (.19, .165, .085)]
M = dict(acacia=(bark("sh5_acacia_bark", "bark_brown_02", (1.0, .93, .85), .8, .62), leafmat("sh5_acacia_leaf", ac, .42)),
         gum=(bark("sh5_gum_bark", "eucalyptus_bark", white=True), leafmat("sh5_gum_leaf", gu, .32, .42)))
H = {}
for f in sorted(os.listdir(D)):
    k = f[:-4]; z = np.load(os.path.join(D, f)); kind = k.split("_")[0]
    nm = k.replace("_lod0", "").replace("_lod1", "_far"); c = coll(nm, bpy.context.scene.collection)
    o = mesh("sh5_" + nm, z["v"], z["f"], c, M[kind], z["uv"], {"tint": z["tint"]}, z["mat"], z["mat"] == 0)
    o["height"] = float(z["v"][:, 2].max()); H[nm] = tris(o.data)
print("TRIS", H)
ws.save("shared/trees_au_ke.blend"); bpy.ops.file.make_paths_relative(); ws.save("shared/trees_au_ke.blend")
