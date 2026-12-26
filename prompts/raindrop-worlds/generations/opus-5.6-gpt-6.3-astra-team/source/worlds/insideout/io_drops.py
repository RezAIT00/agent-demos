"""big rain drops with a finished picture of the town inside, upside down like in a real drop: black edge, bright crescent, one crisp highlight"""
import bpy, os, math, numpy as np, portal
from portal import node, out, vm, xyz, vec, E
A = r"{{FOLDER}}\shared\atlas"; T = 640
SRC = [("canal", "insideout_c.exr", (.52, .50, .90)), ("clock", "insideout_d.exr", (.486, .30, .40)), ("street", "insideout_b.exr", (.5, .46, .96)), ("planet", "insideout_a.exr", (.5, .60, .78))]
def tolin(a): a = np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4); return a/(1.06-.92*a.clip(0, 1))
def tile(name, f, crop):
    im = bpy.data.images.load(os.path.join(A, f)); w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3].copy(); bpy.data.images.remove(im)
    if f.endswith("png"): a = tolin(a)
    c = int(min(w, h)*crop[2]); x0 = int(np.clip(w*crop[0]-c/2, 0, w-c)); y0 = int(np.clip(h*(1-crop[1])-c/2, 0, h-c)); a = a[y0:y0+c, x0:x0+c].clip(0, 12)
    k = 3; i = ((np.arange(T*k)+.5)*c/(T*k)).astype(int).clip(0, c-1); a = a[i][:, i].reshape(T, k, T, k, 3).mean((1, 3))
    l = a @ np.array([.2126, .7152, .0722]); a = a*(.24/max(.04, np.minimum(l, 2).mean()))**.8; l = a.mean(-1, keepdims=True); a = (l+(a-l)*1.12).clip(0, 9)      # all equally bright, colours a little deeper
    o = bpy.data.images.new("IO_pic_"+name, T, T, float_buffer=True, alpha=False); o.colorspace_settings.name = "Linear Rec.709"; o.pixels.foreach_set(np.concatenate([a, np.ones((T, T, 1))], -1).astype(np.float32).ravel()); o.update(); o.pack(); return o
def mat(name, im, sun=False):
    m = bpy.data.materials.new("IO_dropic_"+name+("_sun" if sun else "")); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = node(nt, "ShaderNodeNewGeometry"); tr = lambda v, k: out(node(nt, "ShaderNodeVectorTransform", {0: v}, vector_type=k, convert_from="WORLD", convert_to="CAMERA"))
    N, I = vm(nt, "NORMALIZE", tr(geo.outputs["Normal"], "NORMAL")), vm(nt, "NORMALIZE", tr(geo.outputs["Incoming"], "VECTOR")); d = vm(nt, "DOT_PRODUCT", N, I, o=1); x, y, _ = xyz(nt, vm(nt, "SUBTRACT", N, vm(nt, "SCALE", I, d))); t = (x*x+y*y).sqrt().min(.9995); q = t.max(1e-4); nx, ny = x/q, y/q
    dev = (t.asin()-(t/1.33).asin())*2; g = ((dev/1.41)*.62+t*.38)*.485; spin = (out(node(nt, "ShaderNodeObjectInfo"), "Random")-.5)*1.3+math.pi; c, s = spin.cos(), spin.sin(); V = xyz(nt, geo.outputs["Incoming"])
    u = (nx*c-ny*s)*g+.5+V[0]*.05; v = (nx*s+ny*c)*g+.5+V[2]*.05; col = out(node(nt, "ShaderNodeTexImage", {0: vec(nt, u, v)}, image=im, interpolation="Cubic", extension="EXTEND"))
    edge = 1-t.step(.66, .97)*.97; low = (nx*.35+ny*-.93).max(0)**3; cres = t.step(.74, .87)*(1-t.step(.90, .965))*low; rim = t.step(.968, .982)*(1-t.step(.988, .999))*(.12+(nx*-.6+ny*.8).max(0)**2)
    h = vm(nt, "DOT_PRODUCT", N, (-.46, .56, .689), o=1).step(.9905, .9945)                                   # one small round highlight, up on the left
    cool = t.step(.80, .92)*(1-t.step(.94, .985))*(nx*-.90+ny*-.43).max(0)**3                               # moon blue on the side away from the sun
    e = vm(nt, "ADD", vm(nt, "ADD", vm(nt, "ADD", vm(nt, "SCALE", (.07, .24, .95), cool*.9), vm(nt, "SCALE", col, edge+cres*2.4)), vm(nt, "SCALE", (1., .42, .10), cres*.55+rim*1.1)), vm(nt, "SCALE", (1., .84, .58), h*2.4))
    if sun:                                      # the gold sun of the burst stands in every drop, where a ball of glass would show it
        S = xyz(nt, vm(nt, "NORMALIZE", tr(vm(nt, "SCALE", out(node(nt, "ShaderNodeObjectInfo"), "Location"), -1.), "VECTOR"))); px, py = S[0]*-.46, S[1]*-.46; r = ((x-px)**2+(y-py)**2).sqrt(); k = portal.keyed(nt, "sun", [(343, 1.), (352, 1.), (366, .35), (376, .2)], "LINEAR")
        e = vm(nt, "ADD", e, vm(nt, "ADD", vm(nt, "SCALE", (1., .40, .045), (1-r.step(.19, .26))*k*1.9), vm(nt, "SCALE", (1., .22, .012), (1-r.step(.15, .66))**2*k*1.5)))
    em = node(nt, "ShaderNodeEmission", {0: e, 1: 1.}); nt.links.new(em.outputs[0], node(nt, "ShaderNodeOutputMaterial").inputs[0]); m.cycles.emission_sampling = "NONE"; return m
def mats(sun=False): return [mat(n, bpy.data.images.get("IO_pic_"+n) or tile(n, f, c), sun) for n, f, c in SRC]
