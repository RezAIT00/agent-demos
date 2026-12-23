from common import *
def build(C):
    z = {**np.load(L.H + "/assets/sphinx_head.npz"), **np.load(L.H + "/assets/sphinx_body.npz")}; sx, sy, a = L.SPHINX; du, dv = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
    g = mat("eg_sphinx"); p = g.pos(); A, B = g.tex("worn_rock_natural_01", p, 3.4, box=True), g.tex("sandstone_cracks", p, 5.1, box=True); n1, n2, n3 = g.noise(p, .16, 5, .6), g.noise(p, .9, 6, .65), g.noise(p, 5., 5, .65); st = g.noise(p * (.06, .06, 1.), 1.5, 4, .6)
    base = g.ramp(st * .75 + n1 * .3, [(.34, (.40, .285, .165)), (.47, (.55, .425, .275)), (.56, (.47, .35, .215)), (.68, (.60, .485, .335))]); d = g.hsv(g.mix(A["col"], B["col"], .5), .5, .5, 2.3); col = g.mix(base, d, .7, "MULTIPLY"); low = g.attr("mas")
    bw = p.x * dv[0] + p.y * dv[1]; col = g.mix(col, g.hsv(col, .5, .8, .5), g.pointy().ln(.47, .40) * .75); col = g.mix(col, (.60, .46, .30), g.nrm().z.ss(.4, .95) * n2.ss(.35, .6) * .7); 
    # age: grey-brown patina on the hard stone of the head and in tongues down the body, pale fresh spalls between
    hd = (p.z - (L.SPH_Z + 13.2)).ss(0., 1.6); pt = g.noise(p * (1., 1., .30), .42, 6, .64); tg = g.noise(p * (1., 1., .10), 1.1, 5, .6); lay = g.noise(p * (.05, .05, 1.), 3.1, 3, .55)
    col = g.mix(col, g.hsv(col, .497, .74, .50), (pt + hd * .07).ss(.50, .64) * .80); col = g.mix(col, g.hsv(col, .5, .85, .42), tg.ss(.56, .70) * n2.ss(.40, .62) * .75); col = g.mix(col, g.hsv(col, .505, 1.12, .66), lay.ss(.52, .62) * (1. - hd) * .7); col = g.mix(col, (.62, .50, .345), g.noise(p, .55, 6, .66).ss(.60, .67) * .55)
    # restoration masonry on paws and flanks
    br = g.n("ShaderNodeTexBrick"); al = p.x * (du[0] * .75 + dv[0]) + p.y * (du[1] * .75 + dv[1]); g.put(br.inputs["Vector"], g.xyz(al, p.z, 0)); br.inputs["Scale"].default_value = 1.; br.inputs["Brick Width"].default_value = .78; br.inputs["Row Height"].default_value = .30; br.inputs["Mortar Size"].default_value = .018; br.inputs["Color1"].default_value = (.50, .39, .26, 1); br.inputs["Color2"].default_value = (.60, .48, .33, 1); br.inputs["Mortar"].default_value = (.26, .19, .12, 1); bk = low * (n1 + .42).ss(.4, .55)
    col = g.mix(col, g.mix(S(g, br.outputs[0]), d, .5, "MULTIPLY"), bk); nor = g.nmap(g.mix(A["nor"], B["nor"], .5), 1.4); h = n2 * .5 + n3 * .3 - S(g, br.outputs[1]) * bk * .5; g.out(g.bsdf(col, .92, g.bump(h, .09, .9, nor), Specular_IOR_Level=.2))
    for k in ("body", "head"):
        v = z[k + "_v"]; co = np.c_[sx + v[:, 0] * du[0] + v[:, 1] * dv[0], sy + v[:, 0] * du[1] + v[:, 1] * dv[1], v[:, 2] + L.SPH_Z - .1]; mesh(f"eg_sphinx_{k}", co, z[k + "_t"][:, ::-1] if True else z[k + "_t"], None, None, dict(mas=z["body_m"] if k == "body" else np.zeros(len(v))), None, [g.m], coll=C["MAIN"])
