"""DEWSTRING hero beads: skin, inside sky (dome) with the next bead as its moon, lamps. Local frame of a bead: +Z = the side the lens skims over, +Y = flight direction."""
from ds_core import *

def frame_of(i):
    u = P.U(i); y = P.D; x = np.cross(y, u); return np.stack([x, y, u], 1)       # columns: local axes in world
def to_local(i, pts): return (np.asarray(pts)-P.C[i]) @ frame_of(i)
def cam_local(i, path):
    m = (path["f"] >= P.E[i]-6) & (path["f"] <= P.XO[i]+4); return path["f"][m], to_local(i, path["pos"][m])

def ior_(nt, i):
    """water turns into air for the eye while the lens comes up to the skin: no mirror ovals, and the next world rushes at us (x 1.33 in six frames)"""
    return keyed(nt, "ior", [(P.XO[i]+a, b) for a, b in IOR_KEYS], "LINEAR")
def skin(i, path, c):
    """the water ball. Rings run over it from the point and the moment the lens breaks through"""
    X, F = bead_mesh(384, 256); fr = frame_of(i); m, nt = new_mat("DS_skin_%d" % (i+1))
    g = node(nt, "ShaderNodeBsdfGlass", {"Color": (1, 1, 1, 1), "Roughness": 0, "IOR": 1.333}); put(nt, ior_(nt, i), g.inputs["IOR"])
    lp = node(nt, "ShaderNodeLightPath"); tr = node(nt, "ShaderNodeBsdfTransparent"); finish(nt, mixs(nt, out(lp, "Is Shadow Ray").max(out(lp, "Is Diffuse Ray")), g, tr))
    W = np.stack([P.D, P.N, P.B]); o = mesh("DS_skin_%d" % (i+1), X @ (W*P.R), F, [m], True, col=c); o.location = P.C[i]; o.visible_shadow = False
    # the rings are real geometry: long low waves, calm where the lens goes through, gone after a third of a second (a Bump here ghosts everything)
    g, gi, go = geo_tree("DS_skin_%d" % (i+1)); f = frame_value(g); p = out(node(g, "GeometryNodeInputPosition")); n = vm(g, "NORMALIZE", p); h = 0
    for f0, sgn, k in ((P.E[i], -1, 1.), (P.XO[i], 1, .8)):
        j = int(f0-path["f"][0]); q = unit(path["pos"][j]-P.C[i]); ang = dot(g, n, tuple(q)).min(1).max(-1)._m("ARCCOSINE")*P.R; age = f-(f0-3); run = age.max(0)*4.2
        h = (ang*.80-f*2.2).sin()*ang.step(3, 12)*(1-ang.step(run*.75, run+4))*(age.max(0)*-.16).exp()*age.gt(0)*.17*k+h
    st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, vm(g, "SCALE", n, h), st.inputs["Offset"]); g.links.new(st.outputs[0], go.inputs[0]); o.modifiers.new("rings", "NODES").node_group = g; return o

# relative to the exit frame (entry = -27). The ball lens fades before we go in (else the planet shrinks 12 % in the one frame in which the lens passes the skin) and before we go out
IOR_KEYS = [(-43, 1.333), (-37, 1.21), (-32, 1.09), (-29, 1.03), (-28, 1.012), (-25, 1.012), (-16, 1.333), (-10, 1.333), (-8, 1.27), (-6, 1.15), (-4, 1.05), (-2, 1.012), (12, 1.012), (13, 1.333)]
_PATH = None
def window(i, nc, nr0, rad):
    """the wall of the bead opens: radius (m, at the next world) of the hole for the last frames, chosen so that every frame uncovers about the same share of the picture"""
    global _PATH; _PATH = _PATH or P.path(); p = _PATH; share = (.30, .39, .50, .62, .75, .88, .985) if i < 5 else (.06, .11, .18, .27, .38, .50, .63, .77, .90, .99); keys = [(P.XO[i]-len(share)-1, nr0)]; last = nr0
    u, v = np.meshgrid(np.linspace(-.8, .8, 217), np.linspace(-1, 1, 271)); r_ = P.R*rad
    for j, a in enumerate(share):
        fr = P.XO[i]-len(share)+j; k = fr-646; z = 18/p["lens"][k]; d = np.stack([u*z, v*z, -np.ones_like(u)], -1).reshape(-1, 3) @ p["rot"][k].T; d = d/np.linalg.norm(d, axis=1, keepdims=True); o = p["pos"][k]-P.C[i]
        b = d @ o; t = -b+np.sqrt(np.maximum(b*b-(o @ o)+r_*r_, 0)); x = o+d*t[:, None]; n = x/r_; io = np.interp(fr-P.XO[i], [q[0] for q in IOR_KEYS], [q[1] for q in IOR_KEYS]); ci = (d*n).sum(1); s2 = io*io*(1-ci*ci); tir = s2 >= 1
        w = d*io+n*(np.sqrt(np.maximum(1-s2, 0))-io*ci)[:, None]; L = np.asarray(nc)-(x+P.C[i]); t = (L*w).sum(1); q = np.sqrt(np.maximum((L*L).sum(1)-t*t, 0)); q[tir | (t < 0)] = 1e4
        last = max(last, float(np.quantile(q, a))); keys.append((fr, last)); print("WINDOW", i+1, fr, "%.1f m, covers %.0f %%" % (last, 100*(q <= last).mean()))
    if i < 5:                                                                 # a hole of this size at the next world fills the picture at the skin by itself; its ring grows from nothing, never in one frame
        grow = [(-12, 0.), (-11, .03), (-10, .09), (-9, .20), (-8, .34), (-7, .50), (-6, .66), (-5, .80), (-4, .90), (-3, .96), (-2, .99), (-1, 1.)]; keys = [(P.XO[i]+a, nr0+(last-nr0)*b) for a, b in grow]
    return keys+[(P.XO[i], last*1.5)]

def dome(i, sky, c, halo=(1, .6, .4), next_c=None, next_r=None, rad=.975):
    """the inside sky. From outside its near half is invisible. sky(nt, n, local xyz, d) -> colour socket"""
    V, F = ico(6); m, nt = new_mat("DS_dome_%d" % (i+1)); geo = node(nt, "ShaderNodeNewGeometry"); fr = frame_of(i); f = fval(nt)
    pos = E(nt, geo.outputs["Position"]); n = vm(nt, "NORMALIZE", vm(nt, "SUBTRACT", pos, tuple(P.C[i]))); d = vm(nt, "SCALE", vm(nt, "NORMALIZE", geo.outputs["Incoming"]), -1.)
    loc = vec(nt, *[dot(nt, n, tuple(fr[:, k])) for k in range(3)])
    col = sky(nt, loc, f)
    # which ray leaves through the skin and where does it go: the next bead is the moon of this world
    io = ior_(nt, i); rf = refract(nt, d, vm(nt, "SCALE", n, -1.), io); nc = tuple(next_c if next_c is not None else P.C[i+1]); nr0 = next_r or P.R
    # the last frames: the sky opens outward round the next world (round the spider in the last bead) until nothing of it is left
    nr = keyed(nt, "wide", window(i, nc, nr0, rad), "LINEAR"); wv = noise(nt, vm(nt, "SCALE", n, 3.), 1., 1)-.5; nr = nr*(1+wv*f.step(P.XO[i]-8, P.XO[i]-3)*.10)      # (a wavy lip, like water pulling back)
    L = vm(nt, "SUBTRACT", nc, pos); t = dot(nt, L, rf); q = (dot(nt, L, L)-t*t).max(0).sqrt(); ok = t.gt(0)*vm(nt, "LENGTH", rf, o=1).gt(.5)*(dot(nt, n, tuple(P.D))+f.step(P.XO[i]-5, P.XO[i]-2)*1.5).gt(.42)      # (at a grazing angle the skin shows the next bead a second time: not wanted)
    moon = (1-q.step(nr*.985, nr*1.0))*ok*(f.gt(P.E[i]-1.5) if i == 5 else f.step(P.E[i]-.5, P.E[i]+3))      # from outside a bead shows ONE world in its own clean sky; its moon (the next bead) comes up while we dive in
    ci = dot(nt, d, n).max(0).min(1); kt = 1-(1-ci*ci)*(io*io); far = vm(nt, "LENGTH", L, o=1); cb = dot(nt, vm(nt, "NORMALIZE", L), d).max(-1).min(1)     # soft everywhere: no edge at 90 degrees or at total reflection
    gl = ((q-nr0).max(0)*-.10).exp()*.9*kt.step(0., .30)*(t/far).step(.05, .5)+((1-cb)*-7.).exp()*.32
    fade = f.step(P.E[i]-3, P.E[i]+3)                                        # no halo while we are still outside
    col = mix(nt, 1., col, mix(nt, 1., tuple(halo), vec(nt, gl*fade, gl*fade, gl*fade), "MULTIPLY"), "ADD")
    # the next bead grows until it fills the view; only in the last three frames the sky skin pops: a round hole with a hair-thin glass rim
    xd = unit(P.D*33+P.N*P.GAP*.9); ca = dot(nt, n, tuple(xd)).min(1).max(-1)._m("ARCCOSINE"); op = keyed(nt, "open", [(P.XO[i]-1, -.05), (P.XO[i]-.5, 3.3)], "LINEAR")
    wob = noise(nt, vm(nt, "SCALE", n, 4.), 1., 1)-.5; opened = 1-(ca+wob*.03).step(op-.006, op)
    rim = (((ca+wob*.03)-op).max(0)*-120.).exp()*op.gt(.0)*(1-opened)*.7
    rim = rim+((q-nr).max(0)*-2.2).exp()*ok*f.step(P.XO[i]-12, P.XO[i]-7)*.75
    col = mix(nt, 1., col, mix(nt, 1., (.75, .92, 1.), vec(nt, rim, rim, rim), "MULTIPLY"), "ADD")
    em = node(nt, "ShaderNodeEmission", {0: col, 1: 1.}); tr = node(nt, "ShaderNodeBsdfTransparent"); back = out(geo, "Backfacing"); lp = node(nt, "ShaderNodeLightPath")
    solid = back*(1-moon.max(opened))*(1-out(lp, "Is Shadow Ray")); finish(nt, mixs(nt, solid, tr, em)); m["dome"] = True
    o = mesh("DS_dome_%d" % (i+1), V*P.R*rad, F, [m], True, col=c); o.location = P.C[i]; o.visible_shadow = False; return o

def lamp(kind, name, c, energy, color, loc=None, direction=None, angle=.5, radius=.3, i=None, recv=None):
    """lamp in the local frame of bead i. direction = local vector from the ground toward the light"""
    l = bpy.data.lights.new(name, kind); l.energy = energy; l.color = color; o = bpy.data.objects.new(name, l); c.objects.link(o); fr = frame_of(i) if i is not None else np.eye(3); C_ = P.C[i] if i is not None else np.zeros(3)
    if kind == "SUN": l.angle = radians(angle); d = Vector((fr @ unit(direction)).tolist()); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y"); o.location = C_+fr @ unit(direction)*30
    else: l.shadow_soft_size = radius; o.location = C_+fr @ A(loc, float)
    if recv: o.light_linking.receiver_collection = recv; o.light_linking.blocker_collection = recv
    if i is not None and kind == "POINT": show_only(o, P.E[i]-34, P.XO[i]+2)
    return o

def show_only(o, a, b):
    """render cost: a thing is on only from frame a to frame b"""
    for f, h in ((640, True), (a, False), (b+1, True)): o.hide_render = h; o.keyframe_insert("hide_render", frame=f)
    set_interp(o, "CONSTANT", "hide_render")
