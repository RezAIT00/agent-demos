"""clothes, shoes, head for build_body.py"""
import numpy as np, bpy
def dense(SF, W):
    r, c = np.nonzero(W > 1e-4); return SF.csr(W[r, c], c, np.concatenate(([0], np.cumsum(np.bincount(r, minlength=len(W))))), W.shape[1])
def clothes(z, add, BM, SF, X):
    for n in [str(q) for q in z["names"]]:
        g = lambda k: z[f"{n}_{k}"]; ob = add(n, g("v"), [(g("q"), 0)], [BM.denim() if n == "jeans" else BM.jersey()], dense(SF, g("W")), dict(uv=[g("uv")], aux=[g("aux")]), g("key"), g("val")); s = ob.modifiers.new("BODY_sub", "SUBSURF"); s.levels = s.render_levels = 2 if n == "jeans" else 1; s.use_limit_surface = False; s.boundary_smooth = "PRESERVE_CORNERS"
    if X["light_hands"]: 
        for s in "lr": f = z["hl_f"]; f = f[(z["hl_v"][f][..., 0].mean(1) > 0) == (s == "r")]; u, i = np.unique(f, return_inverse=True); add("hand_" + s, z["hl_v"][u], [(i.reshape(-1, 3), 0)], [BM.plain_skin()], dense(SF, z["hl_W"][u]))   # names used by the no-hands checks
    add("sock", z["sock_v"], [(z["sock_f"], 0)], [BM.sock()], dense(SF, z["sock_W"])); add("core", z["core_v"], [(z["core_f"], 0)], [BM.undershirt()], dense(SF, z["core_W"]))
def shoes(z, add, BM, SF, X):
    J, mir = X["J"], X["mir"]; m = np.array([-1., 1, 1], np.float32)
    for s in "lr":
        L = s == "l"; v, f, uv, W, cr = z["v"], z["f"], z["uv"], z["W"], z["crease"]
        if not L: v, cr, f, uv, W = v * m, cr * m, f[:, ::-1], uv[:, ::-1], W[:, mir]
        b = np.clip(X["bend"](J[f"{s}_foot"], J[f"{s}_ball"]) / .55, 0, 1.3); ob = add("shoe_" + s, v, [(f, 0)], [BM.shoe(s)], dense(SF, W), dict(uv=[uv], rest=[v[f][..., [0, 1]]], restz=[v[f][..., [2, 2]]]), cr[None], b[:, None])
def head(z, add, BM, SF, X):
    for n, v, f, m in (("head", z["v"], z["f"], BM.plain_skin()), ("hairshell", z["hair_v"], z["hair_f"], BM.head_hair())): ob = add(n, v, [(f, 0)], [m], dense(SF, z["W"])); ob.visible_camera = False   # first person: only his shadow and reflection
