"""KALEIDO hero pieces. All return mesh datablocks. Piece plane = local XY, +Z = toward the lens."""
import bpy, random, math
import numpy as np
from math import sin, cos, tan, pi, radians, sqrt, hypot
from kl_util import *

def curve_mesh(name, loops, depth, bevel, mats, res=2):
    """2D outline with holes -> solid with real chamfered edges"""
    cu = bpy.data.curves.new("tmp", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = depth/2; cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = -bevel
    for L in loops:
        sp = cu.splines.new("POLY"); sp.points.add(len(L)-1); sp.use_cyclic_u = True; sp.points.foreach_set("co", np.array([(x, y, 0, 1) for x, y in L], np.float32).ravel())
    ob = bpy.data.objects.new("tmp", cu); bpy.context.scene.collection.objects.link(ob); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); me.name = name
    bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); me.materials.clear()
    for m in mats: me.materials.append(m)
    return me
def circle(r, n=96, cx=0, cy=0, a0=0): return [(cx+r*cos(a0+2*pi*i/n), cy+r*sin(a0+2*pi*i/n)) for i in range(n)]

def gear(name, rp, teeth, mats, spokes=6, depth=1.1, hub=.24, rim=.76, style=0):
    """rp = pitch radius"""
    mod = 2*rp/teeth; ra, rf = rp+mod*.95, rp-mod*1.15; L = []; st = 2*pi/teeth
    for i in range(teeth):
        a = i*st
        for da, r in ((-.27, rf), (-.235, rf+mod*.25), (-.17, rp+mod*.3), (-.10, ra-mod*.06), (-.075, ra), (.075, ra), (.10, ra-mod*.06), (.17, rp+mod*.3), (.235, rf+mod*.25), (.27, rf)): L.append((r*cos(a+da*st), r*sin(a+da*st)))
    loops = [L]; ri = rp*rim; rh = rp*hub
    for i in range(spokes):
        a0 = 2*pi*i/spokes; w = 2*pi/spokes; g = .13*w; P = []
        if style == 0:      # classic crossings
            go, gi = .055*rp/ri*2, .055*rp/rh*1.6
            P += [(ri*cos(a0+go+(w-2*go)*t), ri*sin(a0+go+(w-2*go)*t)) for t in np.linspace(0, 1, 16)]; P += [(rh*1.35*cos(a0+w-gi-(w-2*gi)*t), rh*1.35*sin(a0+w-gi-(w-2*gi)*t)) for t in np.linspace(0, 1, 8)]
        elif style == 1:    # round windows
            rc = (ri+rh)/2; rr = min((ri-rh)/2*.92, rc*sin(w/2)*.86); P = [(rc*cos(a0+w/2)+rr*cos(q), rc*sin(a0+w/2)+rr*sin(q)) for q in np.linspace(0, 2*pi, 28, endpoint=False)]
        else:               # swirling spokes
            tw = .55; go, gi = .09, .16
            P += [(ri*cos(a0+go+(w-2*go)*t), ri*sin(a0+go+(w-2*go)*t)) for t in np.linspace(0, 1, 14)]
            P += [(lerp(ri, rh*1.4, t)*cos(a0+w-lerp(go, gi, t)-tw*t), lerp(ri, rh*1.4, t)*sin(a0+w-lerp(go, gi, t)-tw*t)) for t in np.linspace(.1, 1, 8)]
            P += [(rh*1.4*cos(a0+w-gi-tw-(w-2*gi)*t), rh*1.4*sin(a0+w-gi-tw-(w-2*gi)*t)) for t in np.linspace(.15, 1, 6)]
            P += [(lerp(rh*1.4, ri, t)*cos(a0+lerp(gi, go, t)-tw*(1-t)), lerp(rh*1.4, ri, t)*sin(a0+lerp(gi, go, t)-tw*(1-t))) for t in np.linspace(.1, .9, 7)]
        loops.append(P)
    me = curve_mesh(name, loops, depth, min(.09, mod*.12), mats[:1]); return me
def gear_trim(name, rp, mats, hub=.24, rim=.76, depth=1.1):
    """raised rings, hub, jewel, screws: material 0 brass, 1 steel, 2 jewel, 3 jewel2"""
    b = B(); d = depth/2; ro, ri = rp*(rim+.13), rp*(rim+.02)
    b.lathe([(ri, d-.05), (ri, d+.10), (ri+.05, d+.15), (ro-.05, d+.15), (ro, d+.10), (ro, d-.05)], 96, 0)
    r = rp*hub; b.lathe([(r*1.25, d-.05), (r*1.25, d+.16), (r*1.15, d+.24), (r*.86, d+.24), (r*.80, d+.36), (r*.60, d+.40), (r*.54, d+.28), (r*.5, d+.2)], 48, 0)
    b.lathe([(r*.56, d+.16), (r*.52, d+.40), (r*.40, d+.56), (r*.22, d+.66), (.0001, d+.70)], 40, 2)
    for i in range(12):
        a = 2*pi*(i+.5)/12; q = (ro+ri)/2; b.lathe([(.17, 0), (.17, .10), (.13, .16), (.0001, .17)], 14, 1 if i % 2 else 3, Mrot("z", 0, (q*cos(a), q*sin(a), d+.12)))
    return b.mesh(name, mats, True)

def fluke(name, mats, span=20., bend=0.):
    """humpback tail seen from below: stock comes from -Y, flukes spread at y 0..7, tips at x = +-span/2. Thickness in Z."""
    S = span/2; b = B(); nu, nv = 72, 26; V, F, M = [], [], []
    def le(t): return -1.2+5.6*t**1.35+1.6*t**4               # leading edge (toward the body), t = |x|/S
    def te(t):                                                # serrated S-shaped trailing edge with the notch
        return 4.4-1.15*math.exp(-(t/.055)**2)+1.0*sin(min(t, .75)/.75*pi)*.9+2.35*t**1.6-.10*sin(t*46)*(t > .08)*(1-t)**.5
    for i in range(nu+1):
        u = 2*i/nu-1; t = abs(u); x = S*u*(1-.02*t**3); a, c = le(t), te(t)
        if c < a+.05: c = a+.05
        L = c-a; th = (.62*(1-t)**.8+.05)*1.0; dz = bend*(t**1.8)*S*.5
        for j in range(2*nv):
            v = j/nv if j < nv else (2*nv-j)/nv; s = 1 if j < nv else -1; prof = 2.9*(.30*sqrt(max(v, 0))-.126*v-.35*v*v+.28*v**3-.104*v**4)
            V.append((x, a+L*v, s*prof*th+dz))
    n = 2*nv
    F = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(nu) for j in range(n)]; F += [tuple(range(n))[::-1], tuple(nu*n+j for j in range(n))]; b.add(V, F, 0)
    P, ns, nn = [], 40, 28                                     # stock
    for i in range(ns+1):
        y = -13+15.2*i/ns; k = (y+13)/15.2; w = lerp(2.5, .75, k**.7)*(1-.75*ss(k, .9, 1)); hh = lerp(2.9, 1.05, k**.6)*(1-.8*ss(k, .86, 1)); 
        for j in range(nn): a = 2*pi*j/nn; P.append((w*cos(a), y, hh*sin(a)))
    b.add(P, [(i*nn+j, i*nn+(j+1) % nn, (i+1)*nn+(j+1) % nn, (i+1)*nn+j) for i in range(ns) for j in range(nn)]+[tuple(range(nn))[::-1], tuple(ns*nn+j for j in range(nn))], 0)
    me = b.mesh(name, mats); ob = bpy.data.objects.new("tmp", me); bpy.context.scene.collection.objects.link(ob)
    r = ob.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = .11; r.use_smooth_shade = True; s = ob.modifiers.new("s", "SMOOTH"); s.factor = .5; s.iterations = 6
    dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); m2.name = name; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    m2.materials.clear(); [m2.materials.append(m) for m in mats]; m2.shade_smooth(); return m2

SLIM = False      # True: five clearly separate, notched petals
def petal(b, L, W, M, m=0, cup=.35, notch=.16, nu=10, nv=12, curl=.25):
    V = []
    for j in range(nv+1):
        v = j/nv; w = W*(.16+.84*sin(pi*(v**1.25*.80+.02))**1.1)*(1 if v < 1 else .80)
        for i in range(nu+1):
            u = 2*i/nu-1; y = L*v*(1-notch*max(0, 1-abs(u)*2.2)*v**5)-L*.20*u*u*v**4
            V.append((w*u/2, y, cup*L*(v*(1-v)*.2+.42*v*v*curl*4)+.16*W*u*u*(1-v*.4)+.012*L*sin(9*u+7*v)*v))
    F = [(j*(nu+1)+i, j*(nu+1)+i+1, (j+1)*(nu+1)+i+1, (j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]
    b.add(V, F, m, M)
def blossom(name, mats, r=1., open_=.3, seed=0, n=5, double=False):
    """cherry flower: mats 0 petal, 1 stamen, 2 anther, 3 sepal"""
    rnd = random.Random(seed); b = B()
    for layer in range(2 if double else 1):
        for i in range(n):
            a = 2*pi*(i+.5*layer)/n+rnd.uniform(-.05, .05); k = (1-.28*layer)
            M = Mrot("z", a)@Mrot("x", open_+.28*layer+rnd.uniform(-.06, .06), (0, .06*r, .02*r+.05*layer*r)); (petal(b, r*k, r*.76*k, M, 0, notch=.27, nu=14, nv=18) if SLIM else petal(b, r*k, r*.86*k, M, 0, nu=12, nv=14))
    for i in range(26):
        a = rnd.uniform(0, 2*pi); t = rnd.uniform(.15, .75); l = r*rnd.uniform(.28, .5); p1 = np.array([cos(a)*sin(t), sin(a)*sin(t), cos(t)])*l
        b.tube([(0, 0, 0), p1*.5+(0, 0, .02*r), p1], [.014*r, .011*r, .009*r], 5, 1); b.lathe([(.0001, -.03*r), (.028*r, 0), (.0001, .03*r)], 6, 2, Mrot("z", 0, p1))
    b.lathe([(.0001, -.16*r), (.05*r, -.12*r), (.09*r, .0), (.05*r, .04*r), (.0001, .05*r)], 10, 3)
    me = b.mesh(name, mats, True); co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', co); me.attributes.new('KLr', 'FLOAT', 'POINT').data.foreach_set('value', (np.linalg.norm(co.reshape(-1, 3), axis=1)/r).astype(np.float32)); return me

def branch(name, mats, pts, r0, r1, seed=1, twigs=14, fl=None):
    """returns wood mesh and a list of flower spots (pos, normal)"""
    rnd = random.Random(seed); b = B(); P = np.array(pts, float); t = np.linspace(0, 1, len(P)); T = np.linspace(0, 1, 60); C = np.stack([np.interp(T, t, P[:, i]) for i in range(3)], 1)
    for _ in range(6): C[1:-1] = (C[:-2]+2*C[1:-1]+C[2:])/4
    C += np.stack([np.convolve(np.array([rnd.gauss(0, 1) for _ in T]), np.ones(9)/9, "same")*r0*.8 for _ in range(3)], 1); R = r0+(r1-r0)*T; R = R*(1+.12*np.sin(T*70)*np.array([rnd.random() for _ in T])); b.tube(C, R, 12, 0); spots = []
    for k in range(twigs):
        i = int(lerp(6, 57, (k+rnd.random()*.6)/twigs)); d = C[i+1]-C[i]; d /= np.linalg.norm(d); s = np.cross(d, (0, 0, 1)); s *= rnd.choice((-1, 1)); L = rnd.uniform(1.4, 3.4)*(1-.35*i/60)
        q = [C[i]]; dr = d*.55+s*rnd.uniform(.6, 1)+np.array((0, 0, rnd.uniform(-.1, .5)))
        for j in range(1, 7): dr = dr+np.array([rnd.gauss(0, .16) for _ in range(3)]); q.append(q[-1]+dr/np.linalg.norm(dr)*L/6)
        b.tube(q, np.linspace(R[i]*.5, r1*.35, 7), 7, 0)
        for j in range(2, 7):
            for _ in range(2): n = np.array([rnd.gauss(0, .55), rnd.gauss(0, .55), 1.]); spots.append((q[j]+n*rnd.uniform(.05, .35)+np.array([rnd.gauss(0, .2), rnd.gauss(0, .2), 0]), n/np.linalg.norm(n)))
    return b.mesh(name, mats, True), spots

def boat(name, mats, L=15., W=3.9):
    """long lantern boat, bow at +Y, seen from above (+Z). mats: 0 hull lacquer, 1 deck wood, 2 gold, 3 cloth"""
    b = B(); ns, nr = 48, 12; V = []
    wid = lambda t: W/2*(sin(pi*min(1, max(0, t*.94+.03)))**.72); keel = lambda t: -1.25*sin(pi*t)**.6+.1; sheer = lambda t: .45+2.6*abs(2*t-1)**3.2
    for shell in (0, 1):
        k0 = 1-.09*shell
        for i in range(ns+1):
            t = i/ns; y = (t-.5)*L; w = wid(t)*k0; z0, z1 = keel(t)+.12*shell, sheer(t)
            for j in range(nr+1): a = pi*j/nr; V.append((-w*cos(a), y, z1-(z1-z0)*sin(a)**.8))
    m = nr+1; N = (ns+1)*m
    b.add(V, [(i*m+j, (i+1)*m+j, (i+1)*m+j+1, i*m+j+1) for i in range(ns) for j in range(nr)]+[(N+i*m+j, N+i*m+j+1, N+(i+1)*m+j+1, N+(i+1)*m+j) for i in range(ns) for j in range(nr)], 0)
    for s in (-1, 1): b.tube([(s*wid(t)*.985, (t-.5)*L, sheer(t)+.03) for t in np.linspace(0, 1, 49)], .11, 8, 2)
    for i in range(3, 22): t = .14+.72*(i-3)/18; w = wid(t)*.9; b.box(-w, w, (t-.5)*L-.24, (t-.5)*L+.24, .02, .12, 1)
    for e in (0, 1): t = .004 if e == 0 else .996; s = -1 if e == 0 else 1; y = (t-.5)*L; b.tube([(0, y-s*.4, sheer(t)-.5), (0, y+s*.25, sheer(t)+.5), (0, y+s*.15, sheer(t)+1.2), (0, y-s*.35, sheer(t)+1.45), (0, y-s*.6, sheer(t)+1.1)], [.2, .19, .15, .11, .04], 10, 2)
    # small roofed cabin
    for k in range(7):
        a0, a1 = pi*k/7, pi*(k+1)/7; r = W*.36
        b.add([(-r*cos(a0), -2.4, .3+r*1.0*sin(a0)), (-r*cos(a1), -2.4, .3+r*sin(a1)), (-r*cos(a1), 1.6, .3+r*sin(a1)), (-r*cos(a0), 1.6, .3+r*sin(a0))], [(0, 1, 2, 3)], 3)
    for yy in (-2.4, -.4, 1.6): b.tube([(-W*.37*cos(a), yy, .3+W*.37*sin(a)) for a in np.linspace(0, pi, 15)], .07, 6, 2)
    me = b.mesh(name, mats, True); return me
def lantern(name, mats, r=.8):
    """round ribbed paper lantern. mats: 0 glowing paper, 1 gold"""
    b = B(); n = 28; pr = []
    for i in range(65): a = pi*i/64; q = sin(a)**.8*r*(1-.035*abs(sin(a*16))); pr.append((max(q, .28*r) if i in (0, 64) else max(q, .28*r), -cos(a)*r*.86))
    b.lathe(pr, n, 0); b.lathe([(.0001, -.86*r), (.3*r, -.86*r), (.32*r, -.95*r), (.0001, -.97*r)], 16, 1); b.lathe([(.0001, .86*r), (.31*r, .84*r), (.33*r, .97*r), (.0001, 1.0*r)], 16, 1)
    return b.mesh(name, mats, True)
def gem(name, mats, r=1., n=8):
    """brilliant cut, table toward +Z"""
    b = B(); c = 2*pi/n; V = [(.56*r*cos(c*i), .56*r*sin(c*i), .34*r) for i in range(n)]+[(.82*r*cos(c*(i+.5)), .82*r*sin(c*(i+.5)), .2*r) for i in range(n)]+[(r*cos(c*i), r*sin(c*i), 0) for i in range(n)]+[(r*cos(c*(i+.5)), r*sin(c*(i+.5)), 0) for i in range(n)]
    V += [(r*cos(c*i), r*sin(c*i), -.05*r) for i in range(n)]+[(r*cos(c*(i+.5)), r*sin(c*(i+.5)), -.05*r) for i in range(n)]+[(.38*r*cos(c*(i+.5)), .38*r*sin(c*(i+.5)), -.55*r) for i in range(n)]+[(0, 0, -.8*r)]; F = [tuple(range(n))]
    for i in range(n):
        j = (i+1) % n; T, K, G, H, G2, H2, P = 0, n, 2*n, 3*n, 4*n, 5*n, 6*n
        F += [(T+i, K+i, T+j), (T+i, G+i, K+i), (T+i, K+(i-1) % n, G+i), (G+i, H+i, K+i), (K+i, H+i, G+j), (G+i, G2+i, H2+i, H+i), (H+i, H2+i, G2+j, G+j), (G2+i, P+i, H2+i), (H2+i, P+i, G2+j), (P+i, G2+j, P+j), (P+i, P+j, 7*n)]
    b.add(V, F, 0); return b.mesh(name, mats)
def neon_star(name, mats, seed=0):
    """abstract neon for one 60 deg wedge (angles measured from -Y). Tubes in the plane, materials 0 magenta, 1 cyan, 2 amber, 3 bracket metal"""
    b = B(); pol = lambda r, a, z=0: (r*sin(radians(a)), -r*cos(radians(a)), z); T = .30
    b.tube([pol(5, a) for a in (-30, 0, 30)], T, 10, 1); b.tube([pol(6.4, a, .2) for a in (-30, 0, 30)], T*.7, 10, 0)
    b.tube([pol(9, -30), pol(15.5, 0), pol(9, 30)], T*1.25, 10, 0); b.tube([pol(9.6, -30, .5), pol(13.2, 0, .5), pol(9.6, 30, .5)], T*.7, 10, 2)
    b.tube([pol(20.5, -30), pol(13.8, 0, -.4), pol(20.5, 30)], T*1.25, 10, 1); b.tube([pol(22.5, -30), pol(17.5, 0, -.4), pol(22.5, 30)], T*.8, 10, 1)
    b.tube([pol(r, a, .3) for r, a in ((25, -30), (22, -20), (25.5, -10), (22, 0), (25.5, 10), (22, 20), (25, 30))], T, 10, 2)
    b.tube([pol(29, a) for a in np.linspace(-30, 30, 25)], T*1.2, 10, 0); b.tube([pol(30.4, a) for a in np.linspace(-30, 30, 25)], T*.7, 10, 1)
    for s in (-1, 1):
        for q in (.0, 1.1): b.tube([pol(6.4+q*.3, s*16), pol(9.4, s*16)], T*.6, 8, 1); 
        b.tube([pol(18, s*17)[0:2]+(0.,)] and [(pol(18.0, s*15)[0]+1.5*cos(t), pol(18.0, s*15)[1]+1.5*sin(t), .2) for t in np.linspace(0, 2*pi, 24, endpoint=False)], T*.8, 10, 0, closed=True)
    return b.mesh(name, mats, True)

def splash(name, mats, r=5., seed=1):
    """crown of water: a thin wall that breaks into fingers and beads"""
    rn = np.random.default_rng(seed); b = B(); N, K = 240, 16; a = np.arange(N)*2*pi/N; fing = sum(rn.uniform(.3, 1)*np.cos(a*k+rn.uniform(0, 6)) for k in (18, 24, 30)); fing = (fing-fing.min())/np.ptp(fing); V = []
    for side in (0, 1):
        for i in range(K):
            t = i/(K-1); h = (2.0+3.6*fing**3)*t; rr = r+1.3*t+1.6*t*t+(.16*(1-t)+.05)*(1 if side else -1)*.5; V.append(np.stack([rr*np.cos(a), rr*np.sin(a), h-1.5], 1))
    V = np.concatenate(V); ix = lambda s, i, j: (s*K+i)*N+j % N
    F = [(ix(0, i, j), ix(0, i+1, j), ix(0, i+1, j+1), ix(0, i, j+1)) for i in range(K-1) for j in range(N)]+[(ix(1, i, j), ix(1, i, j+1), ix(1, i+1, j+1), ix(1, i+1, j)) for i in range(K-1) for j in range(N)]+[(ix(0, K-1, j), ix(1, K-1, j), ix(1, K-1, j+1), ix(0, K-1, j+1)) for j in range(N)]+[(ix(0, 0, j), ix(0, 0, j+1), ix(1, 0, j+1), ix(1, 0, j)) for j in range(N)]
    b.add(V, F, 0); return b.mesh(name, mats, True)
