"""Sydney Harbour Bridge: 503 m two-hinged arch, 28 panels, crown 134 m, deck 49 m wide with 49-52 m clearance, 89 m granite pylons, approach viaducts."""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
from base import load_geo
G = load_geo("au"); fbm = wd.fbm
STEEL, GRAN, ROAD, CONC, PAINT, LAMP = range(6)
S0, D, W_ = G.BR_S, G.BR_D, G.BR_W; SPAN = float(np.linalg.norm(G.BR_N - G.BR_S)); NP = 28; HT = 15.0      # half distance between the two trusses
def P3(s, w, z): s, w, z = np.broadcast_arrays(np.asarray(s, float), w, z); return np.stack([S0[0] + s*D[0] + w*W_[0], S0[1] + s*D[1] + w*W_[1], z], -1)
def lower(s): t = 2*s/SPAN - 1; return 8.5 + 107.5*(1 - t*t)
def upper(s): t = np.abs(2*s/SPAN - 1); return 134 - 62*t**2 - 6.5*np.clip((t-.72)/.28, 0, 1)**2*0 + 4.5*np.clip((t-.80)/.2, 0, 1)**2   # reverse curve at the ends
def deck(s): t = 2*s/SPAN - 1; z = 58.5 - 3.4*np.minimum(t*t, 1); return z - np.clip(-s, 0, None)*.075 - np.clip(s-SPAN, 0, None)*.05

def mats():
    n = mat("au_br_steel"); u, v, _ = n.sep(n.uv()); p = n.pos(); a = n.noise(p, .22, 6, .62); b = n.noise(p, 2.4, 5, .65); near = n.remap(n.new("ShaderNodeCameraData").outputs["View Distance"], 15, 110, 1, 0)
    ru, rv = n.sub(n.m("PINGPONG", u, .19), .10), n.sub(n.m("PINGPONG", v, .075), .0); rv2 = n.m("PINGPONG", v, .075); riv = n.m("SQRT", n.add(n.mul(ru, ru), n.mul(rv2, rv2))); dome = n.mul(n.ss(riv, .027, .008), near)
    lace = n.mul(n.ss(n.m("PINGPONG", v, 2.25), .05, .02), .8); c = n.mix(a, (.23, .24, .238), (.31, .32, .315)); c = n.hsv(c, .5, 1, n.remap(b, .3, .7, .85, 1.1)); st = n.ss(n.noise(n.scale(p, (1.5, 1.5, .16)), 1, 5, .62), .58, .78); c = n.mix(n.mul(st, .35), c, (.16, .085, .05)); c = n.mix(lace, c, (.05, .052, .052))
    n.out(n.bsdf(c, .52, .15, normal=n.bump(n.sub(dome, n.mul(lace, .6)), .02)))
    n = mat("au_br_granite"); u, v, _ = n.sep(n.uv()); p = n.pos(); g = n.noise(p, 26, 3, .7); a = n.noise(p, .16, 6, .6); br = n.new("ShaderNodeTexBrick"); n.set(br.inputs["Vector"], n.comb(u, v, 0))
    for k, q in (("Scale", 1.0), ("Mortar Size", .022), ("Mortar Smooth", .3), ("Brick Width", 1.55), ("Row Height", .68), ("Color1", (.8, .8, .8, 1)), ("Color2", (1.06, 1.06, 1.06, 1)), ("Mortar", (.0, .0, .0, 1))): br.inputs[k].default_value = q
    c = n.mix(g, (.34, .305, .26), (.50, .455, .39)); c = n.mix(1, c, br.outputs[0], "MULTIPLY"); st = n.ss(n.noise(n.scale(p, (.5, .5, .06)), 1, 6, .65), .5, .76); c = n.mix(n.mul(st, .5), c, (.085, .075, .065)); c = n.hsv(c, .5, 1, n.remap(a, .3, .7, .85, 1.12)); c = n.mix(br.outputs[1], c, (.16, .14, .12))
    n.out(n.bsdf(c, .85, normal=n.bump(n.sub(n.mul(n.noise(p, 3.5, 5, .7), .7), br.outputs[1]), .035)))
    n = mat("au_br_road"); u, v, _ = n.sep(n.uv()); p = n.pos(); a = n.noise(p, 40, 2, .7); b = n.noise(p, .2, 5, .6); ln = n.m("PINGPONG", u, 1.6); dash = n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", v, 12)), .33); mk = n.mul(n.mul(n.ss(ln, .085, .06), dash), n.m("LESS_THAN", n.m("ABSOLUTE", u), 12.9))
    c = n.mix(a, (.035, .035, .037), (.075, .074, .073)); c = n.hsv(c, .5, 1, n.remap(b, .3, .7, .8, 1.25)); c = n.mix(n.mul(mk, .85), c, (.62, .62, .58)); n.out(n.bsdf(c, .85))
    simple("au_br_conc", (.36, .34, .31), .85, 0, .2, .5); simple("au_br_paint", (.55, .55, .52), .5)
    n = mat("au_br_lamp"); n.out(n.shader("Emission", Color=(1, .74, .42), Strength=4.0)); return [bpy.data.materials["au_br_" + k] for k in ("steel", "granite", "road", "conc", "paint", "lamp")]

def truss(mb):
    s = np.linspace(0, SPAN, NP+1); lo, up = lower(s), upper(s); dk = deck(s)
    for w in (-HT, HT):
        for i in range(NP):
            e = 1 - abs(2*(i+.5)/NP - 1)
            hb = 3.0 + .6*(1-e)
            for off in (-.85, .85):                                   # twin-web box chords
                mb.beam(P3(s[i], w+off, lo[i]), P3(s[i+1], w+off, lo[i+1]), .32, hb, STEEL); mb.beam(P3(s[i], w+off, up[i]), P3(s[i+1], w+off, up[i+1]), .32, 2.2, STEEL)
            mb.beam(P3(s[i], w, lo[i]+hb*.42), P3(s[i+1], w, lo[i+1]+hb*.42), 2.0, .16, STEEL); mb.beam(P3(s[i], w, up[i]+1.05), P3(s[i+1], w, up[i+1]+1.05), 2.0, .16, STEEL)
            mb.beam(P3(s[i], w, lo[i]-hb*.42), P3(s[i+1], w, lo[i+1]-hb*.42), 2.0, .16, STEEL); mb.beam(P3(s[i], w, up[i]-1.0), P3(s[i+1], w, up[i+1]-1.0), 2.0, .16, STEEL)
            a, b = (up[i], lo[i+1]) if i < NP/2 else (lo[i], up[i+1])                     # diagonals fall towards the crown
            for off in (-.6, .6): mb.beam(P3(s[i], w+off, a), P3(s[i+1], w+off, b), .26, 1.15, STEEL)
            L = np.linspace(0, 1, 9)
            for k in range(8):
                z = lambda t: a + (b-a)*t; o = .6*(-1)**k; mb.beam(P3(s[i]+(s[1])*L[k], w-o, z(L[k])), P3(s[i]+s[1]*L[k+1], w+o, z(L[k+1])), .1, .28, STEEL)
        for i in range(NP+1):
            for off in (-.6, .6): mb.beam(P3(s[i], w+off, lo[i]), P3(s[i], w+off, up[i]), 1.05 if i % 14 else 1.4, .28, STEEL, up=(*D, 0))
            for z in np.arange(lo[i]+3, up[i]-2, 3.4): mb.beam(P3(s[i], w-.6, z), P3(s[i], w+.6, z+1.7), .1, .3, STEEL)
            for z, h in ((lo[i], 5.4), (up[i], 4.0)):
                for off in (-1.06, 1.06): mb.box(P3(s[i], w+off, z), (.10, 3.9, h), STEEL, rz=math.atan2(-D[0], D[1]))      # gusset plates
            if lo[i] > dk[i] + 3: mb.beam(P3(s[i], w, lo[i]), P3(s[i], w, dk[i]-3), .55, .9, STEEL)                            # hangers carry the deck
    for i in range(NP+1):                                             # cross bracing between the trusses
        for z, h in ((lo[i], 1.4), (up[i], 1.1)):
            if -2 < z - dk[i] < 8.5: continue                          # keep the roadway clear where the arch passes the deck
            mb.beam(P3(s[i], -HT, z), P3(s[i], HT, z), .7, h, STEEL)
        if i < NP:
            for q in (lo, up):
                if -3 < q[i] - dk[i] < 9 or -3 < q[i+1] - dk[i+1] < 9: continue
                mb.beam(P3(s[i], -HT, q[i]), P3((s[i]+s[i+1])/2, 0, (q[i]+q[i+1])/2), .45, .7, STEEL); mb.beam(P3(s[i], HT, q[i]), P3((s[i]+s[i+1])/2, 0, (q[i]+q[i+1])/2), .45, .7, STEEL)
                mb.beam(P3(s[i+1], -HT, q[i+1]), P3((s[i]+s[i+1])/2, 0, (q[i]+q[i+1])/2), .45, .7, STEEL); mb.beam(P3(s[i+1], HT, q[i+1]), P3((s[i]+s[i+1])/2, 0, (q[i]+q[i+1])/2), .45, .7, STEEL)
        zc = [z for z in (lo[i], up[i])]
        if up[i] - lo[i] > 8 and lo[i] > dk[i] + 12 or lo[i] < dk[i] - 14: mb.beam(P3(s[i], -HT, lo[i]), P3(s[i], HT, min(up[i], dk[i]-6 if lo[i] < dk[i] else up[i])), .4, .6, STEEL); mb.beam(P3(s[i], HT, lo[i]), P3(s[i], -HT, min(up[i], dk[i]-6 if lo[i] < dk[i] else up[i])), .4, .6, STEEL)
    for w in (-HT, HT):                                              # climbers' catwalk and handrails on the top chord
        x = np.linspace(0, SPAN, 113); z = np.interp(x, s, up) + 1.2
        for o in (-.8, .8):
            q = P3(x, w+o, z+1.05)
            for i in range(len(x)-1): mb.beam(q[i], q[i+1], .05, .05, PAINT)
            for i in range(0, len(x), 1): mb.beam(q[i]-[0, 0, 1.05], q[i], .05, .05, PAINT)
    for w in (-HT, HT):                                              # bearings: forged saddles and pins on the abutments
        for e, sg in ((0, -1), (SPAN, 1)):
            c = P3(e, w, 8.5); mb.tube([P3(e, w-2.4, 8.5), P3(e, w+2.4, 8.5)], .75, 16, STEEL)
            for k in (-1.7, -.55, .55, 1.7): mb.beam(P3(e, w+k, 8.5), P3(e+sg*5.2, w+k, 3.4), .35, 3.6, STEEL)
            mb.beam(P3(e+sg*4.6, w, 3.9), P3(e+sg*7.0, w, 1.6), 6.4, 6.4, STEEL)

def deck_mesh(mb):
    s = np.arange(-205, 540, 4.5); s = s[np.hypot(*P3(s, 0, 0)[:, :2].T) < 1199.0]; z = deck(s); hw = 24.4
    def strip(w0, w1, dz, mi, uv0=None, flip=False):
        V = np.stack([P3(s, w0, z+dz), P3(s, w1, z+dz)]); uv = np.stack([np.stack([np.full_like(s, w0), s], 1), np.stack([np.full_like(s, w1), s], 1)]); mb.grid(V, mi, uv.reshape(-1, 2), flip=not flip, smooth=False)
    def wall(w, d0, d1, mi):
        V = np.stack([P3(s, w, z+d0), P3(s, w, z+d1)]); uv = np.stack([np.stack([np.full_like(s, 0), s], 1), np.stack([np.full_like(s, d1-d0), s], 1)]); mb.grid(V, mi, uv.reshape(-1, 2), smooth=False); mb.grid(V, mi, uv.reshape(-1, 2), flip=True, smooth=False)
    strip(-13, 13, 0, ROAD); strip(-hw, -13, .15, CONC); strip(13, hw, .15, CONC); strip(-hw, hw, -.55, STEEL, flip=True)
    for w in (-13, 13): wall(w, -.1, 1.0, CONC)
    for w in (-hw, hw): wall(w, -2.6, .3, STEEL)
    for w in (-21, -17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5, 21): 
        for i in range(0, len(s)-1, 2): j = min(i+2, len(s)-1); mb.beam(P3(s[i], w, z[i]-1.3), P3(s[j], w, z[j]-1.3), .4, 1.5, STEEL)
    for x in np.arange(-200, s[-1], SPAN/NP/2):                         # cross girders
        big = abs((x/(SPAN/NP)) % 1) < .3; zz = deck(np.array(x)); mb.beam(P3(x, -hw, zz-2.2), P3(x, hw, zz-2.2), .55, 3.2 if big else 1.7, STEEL)
    for w in (-hw+.1, hw-.1):                                         # footway fence and lamps
        for i in range(len(s)-1):
            for h in (.6, 1.2, 2.6): mb.beam(P3(s[i], w, z[i]+h), P3(s[i+1], w, z[i+1]+h), .06, .06, STEEL)
            mb.beam(P3(s[i], w, z[i]), P3(s[i], w, z[i]+2.6), .09, .09, STEEL)
    for w in (-13.3, 13.3):
        for x in np.arange(-190, s[-1], 36): zz = deck(np.array(x)); mb.beam(P3(x, w, zz), P3(x, w, zz+7.5), .16, .16, STEEL); mb.beam(P3(x, w, zz+7.4), P3(x, w-math.copysign(1.6, w), zz+7.6), .1, .1, STEEL); mb.box(P3(x, w-math.copysign(1.6, w), zz+7.5), (.5, .8, .14), LAMP)
    for w0 in (-19.5, 19.5):                                          # rails: trains west, light rails kept for the look
        for r in (-.72, .72): 
            for i in range(len(s)-1): mb.beam(P3(s[i], w0+r, z[i]+.28), P3(s[i+1], w0+r, z[i+1]+.28), .07, .16, STEEL)
        for i in range(0, len(s), 6): mb.beam(P3(s[i], w0-2.9, z[i]), P3(s[i], w0-2.9, z[i]+6.2), .2, .2, STEEL); mb.beam(P3(s[i], w0-2.9, z[i]+6.1), P3(s[i], w0+2.9, z[i]+6.1), .16, .2, STEEL)
        for i in range(len(s)-1): mb.beam(P3(s[i], w0, z[i]+5.5), P3(s[i+1], w0, z[i+1]+5.5), .03, .03, STEEL)

def frustum(mb, s, w, z0, z1, a0, a1, mi=GRAN):
    """tapered masonry block: a = (length along the bridge, width)"""
    c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; lo = [P3(s+x*a0[0]/2, w+y*a0[1]/2, z0) for x, y in c]; hi = [P3(s+x*a1[0]/2, w+y*a1[1]/2, z1) for x, y in c]
    for i in range(4):
        j = (i+1) % 4; L = np.linalg.norm(lo[j]-lo[i]); mb.raw([lo[i], lo[j], hi[j], hi[i]], [(3, 2, 1, 0)], mi, [(0, z0), (L, z0), (L, z1), (0, z1)])
    mb.raw(hi, [(3, 2, 1, 0)], mi, [(x*a1[0]/2, y*a1[1]/2) for x, y in c])

def masonry(mb):
    for e, sg in ((0., -1), (SPAN, 1)):
        c = e + sg*13.0
        if np.hypot(*P3(c+sg*9, 0, 0)[:2]) > 1199: c = e + sg*9
        frustum(mb, c, 0, -14, 6.0, (30, 78), (28, 76)); frustum(mb, c+sg*2, 0, 6, 50.5, (19, 62), (17, 60))                   # abutment tower under the deck
        for w in (-31.5, 31.5):
            frustum(mb, c, w, 6, 46, (20.5, 15.5), (18.6, 14.0)); frustum(mb, c, w, 46, 47.6, (20.2, 15.6), (20.2, 15.6)); frustum(mb, c, w, 47.6, 78, (17.6, 13.0), (15.8, 11.6)); frustum(mb, c, w, 78, 79.6, (17.6, 13.4), (17.6, 13.4)); frustum(mb, c, w, 79.6, 85, (14.6, 10.6), (14.0, 10.0)); frustum(mb, c, w, 85, 86.0, (15.2, 11.2), (15.2, 11.2)); frustum(mb, c, w, 86, 89, (11.5, 7.6), (11, 7.2))
            for q in (-1, 1):                                          # tall recessed windows
                for zz, h in ((58, 14), (20, 16)):
                    d = (17.0 if zz > 50 else 20.0)/2; mb.beam(P3(c+q*(d-.25), w, zz), P3(c+q*(d-.45), w, zz+h), 2.0, .5, ROAD, up=(*D, 0))
                    for o in (-1.4, 1.4): mb.beam(P3(c+q*(d-.1), w+o, zz), P3(c+q*(d-.3), w+o, zz+h), .7, .9, GRAN, up=(*D, 0))
    for k, x in enumerate((-46, -82, -118, -154)):                       # approach piers and their trusses, city side
        zt = float(deck(np.array(x))) - 7.5
        for w in (-13.5, 13.5): b = P3(x, w, 0); g = float(G.height(b[0], b[1])); frustum(mb, x, w, g-3, zt, (5.2, 8.0), (3.6, 6.2)); frustum(mb, x, w, zt, zt+1.0, (4.8, 7.6), (4.8, 7.6))
    xs = np.r_[np.linspace(-26, -190, 19)]
    for w in (-13.5, 13.5):
        z = deck(xs); 
        for i in range(len(xs)-1):
            a, b = xs[i], xs[i+1]; mb.beam(P3(a, w, z[i]-3.2), P3(b, w, z[i+1]-3.2), .7, .8, STEEL); mb.beam(P3(a, w, z[i]-7), P3(b, w, z[i+1]-7), .7, .8, STEEL); mb.beam(P3(a, w, z[i]-3.2), P3(a, w, z[i]-7), .4, .5, STEEL)
            u, v = (3.2, 7) if i % 2 else (7, 3.2); mb.beam(P3(a, w, z[i]-u), P3(b, w, z[i+1]-v), .4, .5, STEEL)
    b = P3(-198, 0, 0); g = float(G.height(b[0], b[1])); frustum(mb, -200, 0, g-6, float(deck(np.array(-196)))-.6, (22, 56), (20, 52))

def build(c):
    M = mats(); mb = MB(); truss(mb); n1 = len(mb.f); deck_mesh(mb); masonry(mb); return mb.ob("au_bridge", c, M)

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); c = coll("au_bridge", bpy.context.scene.collection); ob = build(c); print("BRIDGE tris", tris(ob.data), "span", SPAN, "top", max(v.co.z for v in ob.data.vertices)); ws.save("countries/au/assets/bridge.blend")
