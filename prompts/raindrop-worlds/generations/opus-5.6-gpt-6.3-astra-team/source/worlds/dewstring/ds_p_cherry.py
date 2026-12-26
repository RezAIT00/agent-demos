"""Bead 1: cherry-blossom storm. Old wooden town with blue-black tiled, curved roofs, a vermilion pagoda, one giant cherry tree the lens flies through, a ring of petals."""
from ds_kit import *
VERM, INK, IVORY, SLATE = (.62, .055, .02), (.05, .034, .026), (.80, .74, .62), (.050, .075, .105)
PINKS = [(.95, .42, .55), (.98, .58, .68), (.92, .30, .46), (1., .72, .78), (.88, .22, .38)]
def jroof(m, a, b, r, H, z, up=.5, col=SLATE, pitch_rib=.30, over=0., ends=True, rows=12, c=(0, 0), deck=INK):
    """curved, ribbed hip roof. eave half sizes a (x), b (y), ridge half length r along x"""
    cx, cy = c
    def slope(A_, B_, R_, turn):                                              # eave along local x at y=+B_
        n = max(6, int(round(2*A_/pitch_rib))); x = np.linspace(-A_, A_, n*4+1); vm_ = np.clip((A_-np.abs(x))/max(1e-3, A_-R_), 0, 1); t = np.linspace(0, 1, rows)[:, None]; v = t*vm_[None]
        rib = .055*np.abs(np.cos(np.pi*np.linspace(0, n, n*4+1)))**.6; zz = H*(.42*v+.58*v*v)+up*(np.abs(x)[None]/A_)**5*(1-v)**2; y = B_*(1-v); P_ = np.stack([np.broadcast_to(x, v.shape), y, z+zz+rib[None]*(1-.3*v)], -1)
        Q = P_ @ rz(turn).T+A([cx, cy, 0]); uv = np.stack([np.broadcast_to(x, v.shape), v*B_*1.3], -1); m.grid(Q, TILE, uv=uv, out=A([0, 0, 1.]), smooth=True, col=col, rnd=m.r.random())
        lo = P_[[0, 0, -1]].copy(); lo[0, :, 2] -= .0; lo[1, :, 2] -= .20; lo[1, :, 1] -= .02; lo[2] = P_[0]*A([.72, .72, 0])+A([0, 0, 1.])*(z-.12); m.grid(lo @ rz(turn).T+A([cx, cy, 0]), WOOD, smooth=False, col=deck)
        for k in np.arange(-A_+.35, A_-.3, .42):                              # rafters
            zk = z-.17+up*(abs(k)/A_)**5; q = [(k+dx, yy, zk-.10*dz+(0 if yy > B_*.8 else .06)) for dz in (1, 0) for yy in (B_*.62, B_*.97) for dx in (-.05, .05)]; m.hexa(A(q) @ rz(turn).T+A([cx, cy, 0]), WOOD, along=1, col=VERM if deck is VERM else INK)
    slope(a, b, r, 0); slope(a, b, r, pi); slope(b, a, 0 if r < a-b+1e-3 else 0, -pi/2) if False else None
    for s_ in (1, -1):                                                        # short sides
        n = max(6, int(round(2*b/pitch_rib))); y = np.linspace(-b, b, n*4+1); vm_ = np.clip(1-np.abs(y)/b, 0, 1); t = np.linspace(0, 1, rows)[:, None]; v = t*vm_[None]; rib = .055*np.abs(np.cos(np.pi*np.linspace(0, n, n*4+1)))**.6
        zz = H*(.42*v+.58*v*v)+up*(np.abs(y)[None]/b)**5*(1-v)**2; x = a-(a-r)*v; m.grid(np.stack([s_*x+cx, np.broadcast_to(y, v.shape)+cy, z+zz+rib[None]*(1-.3*v)], -1), TILE, uv=np.stack([np.broadcast_to(y, v.shape), v*(a-r)*1.3], -1), out=A([s_*.5, 0, 1.]), smooth=True, col=col)
        m.grid(A([[(s_*a+cx, q+cy, z+up*(abs(q)/b)**5) for q in np.linspace(-b, b, 13)], [(s_*(a-.02)+cx, q+cy, z-.2+up*(abs(q)/b)**5) for q in np.linspace(-b, b, 13)], [(s_*a*.72+cx, q*.72+cy, z-.12) for q in np.linspace(-b, b, 13)]]), WOOD, smooth=False, col=deck)
    if ends and r > .05:                                                      # ridge with horned ends
        x = np.linspace(-r-.15, r+.15, 15); pz = z+H+.14+.35*(np.abs(x)/(r+.15))**6; pipe(m, np.stack([x+cx, 0*x+cy, pz], 1), .17, TILE, 8, col=tuple(.8*q for q in col), smooth=True)
        for s_ in (1, -1): pipe(m, A([(s_*(r+.1)+cx, cy, z+H+.3), (s_*(r+.42)+cx, cy, z+H+.75), (s_*(r+.25)+cx, cy, z+H+1.15)]), [.17, .12, .03], TILE, 6, col=tuple(.8*q for q in col))
    for sx in (1, -1):                                                        # hip ridges
        for sy in (1, -1): t = np.linspace(0, 1, 9); v = t; zz = z+H*(.42*v+.58*v*v)+up*(1-v)**2+.10; pipe(m, np.stack([cx+sx*(a-(a-r)*v), cy+sy*b*(1-v), zz], 1), .11, TILE, 6, col=tuple(.8*q for q in col), smooth=True)
def screen(m, x0, x1, z0, z1, y, side, lit=1., axis=0, col=(1., .60, .27)):
    """paper screens with a wooden lattice, lit from inside"""
    R_ = rz(0 if axis == 0 else pi/2)
    def bx(a0, a1, b0, b1, c0, c1, mat, **k): m.hexa(A([(x, yy, zz) for zz in (c0, c1) for yy in (b0, b1) for x in (a0, a1)]) @ R_.T, mat, **k)
    yy = y*side; m.quads([A([(x0, yy, z0), (x1, yy, z0), (x1, yy, z1), (x0, yy, z1)])[:: (1 if side < 0 else -1)] @ R_.T], [(0, 0), (1, 0), (1, 1), (0, 1)], GLOW, col=col, lit=lit); n = max(2, int((x1-x0)/.38)); k = max(3, int((z1-z0)/.34))
    for x in np.linspace(x0, x1, n+1): bx(x-.028, x+.028, *sorted((yy, yy+side*.05)), z0, z1, WOOD, col=INK)
    for z in np.linspace(z0, z1, k+1): bx(x0, x1, *sorted((yy, yy+side*.045)), z-.022, z+.022, WOOD, along=0, col=INK)
def jhouse(m, w, d, st, roofcol, wall=IVORY, lit=.8, shop=False):
    r = m.r; h = 2.7; z = .55; a, b = w/2, d/2; box(m, -a-.7, a+.7, -b-.7, b+.7, -2.5, .35, STONE, col=(.75, .75, .72)); box(m, -a-.55, a+.55, -b-.55, b+.55, .35, z, WOOD, along=0, col=(.20, .12, .07))
    for s_ in range(st):
        z0 = z+s_*(h+.35); k = 1-.10*s_; aa, bb = a*k, b*k; box(m, -aa, aa, -bb, bb, z0, z0+h, PLASTER, col=wall)
        for x in np.linspace(-aa, aa, max(3, int(w/1.6)+1)):
            for yy in (-bb, bb): box(m, x-.09, x+.09, yy-.09, yy+.09, z0, z0+h, WOOD, col=INK)
        for yy in np.linspace(-bb, bb, max(3, int(d/1.6)+1)):
            for x in (-aa, aa): box(m, x-.09, x+.09, yy-.09, yy+.09, z0, z0+h, WOOD, col=INK)
        for zz in (z0+.05, z0+h*.72, z0+h-.12):
            box(m, -aa-.1, aa+.1, -bb-.11, bb+.11, zz-.07, zz+.07, WOOD, along=0, col=INK)
        for ax, (p, q) in enumerate(((aa, bb), (bb, aa))):
            for sd in (-1, 1):
                cells = np.linspace(-p, p, max(3, int(2*p/1.6)+1))
                for x0, x1 in zip(cells[:-1], cells[1:]):
                    if r.random() < .72: screen(m, x0+.14, x1-.14, z0+.35, z0+h*.70, q+.02, sd, lit=lit*r.uniform(.35, 1.2) if r.random() < .8 else .04, axis=ax)
        if s_ < st-1: jroof(m, aa+.95, bb+.95, max(0., aa-bb)+.2, .75, z0+h-.05, .22, roofcol, rows=5, ends=False)
    k = 1-.10*(st-1); aa, bb = a*k, b*k; H = bb*1.15; jroof(m, aa+1.05, bb+1.05, max(.2, aa+1.05-(bb+1.05)*.9), H, z+st*(h+.35)-.4, .5, roofcol)
    if shop:
        for x in np.linspace(-a+.4, a-.4, 5): lantern(m, (x, b+.75, z+h-.55), .2)
    return z+st*(h+.35)+H
def lantern(m, c, r, col=(1., .24, .06), lit=1.6, h=1.35):
    t = np.linspace(0, 1, 27); a = np.linspace(0, 1, 21); prof = [(r*(.55+.45*np.sin(pi*q)**.7)*(1+.030*np.cos(q*13*2*pi)), (q-.5)*2*r*h) for q in t]; lathe(m, prof, PAPER, c, 20, col=col, lit=lit, smooth=True, uv=np.stack(np.broadcast_arrays(a[None], t[:, None]), -1))
    for s_ in (-1, 1): lathe(m, [(r*.0, s_*(r*h+.09*r)), (r*.60, s_*(r*h+.09*r)), (r*.63, s_*r*h), (r*.55, s_*(r*h-.05*r))][::s_], DARK, c, 14, col=(.30, .10, .04))
    pipe(m, A(c)+A([(0, 0, -r*h), (0, 0, -r*h*1.75)]), [r*.05, r*.13], CLOTH, 6, col=(.75, .07, .03))
def pagoda(m, tiers=5):
    z = .8; a = 3.0; box(m, -4.4, 4.4, -4.4, 4.4, -3, .5, STONE, col=(.8, .8, .78)); box(m, -3.9, 3.9, -3.9, 3.9, .5, .8, STONE, col=(.9, .9, .86))
    for k in range(tiers):
        h = 2.5-.12*k; box(m, -a, a, -a, a, z, z+h, PLASTER, col=IVORY)
        for ax in (0, 1):
            for sd in (-1, 1):
                for x0, x1 in ((-a*.9, -a*.38), (-a*.3, a*.3), (a*.38, a*.9)): screen(m, x0, x1, z+.3, z+h*.66, a+.02, sd, lit=1., axis=ax)
        for x in np.linspace(-a, a, 4):
            for y in (-a, a): box(m, x-.13, x+.13, y-.13, y+.13, z, z+h, WOOD, col=VERM); box(m, y-.13, y+.13, x-.13, x+.13, z, z+h, WOOD, col=VERM)
        for zz in (z+.1, z+h*.74, z+h-.1): box(m, -a-.16, a+.16, -a-.16, a+.16, zz-.09, zz+.09, WOOD, along=0, col=VERM)
        for q in np.linspace(-a-.7, a+.7, 9):                                  # rail
            for s_ in (-1, 1): box(m, q-.04, q+.04, s_*(a+.7)-.04, s_*(a+.7)+.04, z, z+.6, WOOD, col=VERM); box(m, s_*(a+.7)-.04, s_*(a+.7)+.04, q-.04, q+.04, z, z+.6, WOOD, col=VERM)
        for s_ in (-1, 1): box(m, -a-.8, a+.8, s_*(a+.7)-.05, s_*(a+.7)+.05, z+.55, z+.65, WOOD, along=0, col=VERM); box(m, s_*(a+.7)-.05, s_*(a+.7)+.05, -a-.8, a+.8, z+.55, z+.65, WOOD, along=1, col=VERM)
        e = a+1.9; last = k == tiers-1; jroof(m, e, e, .05, 3.0 if last else 1.35, z+h-.1, .65, SLATE, deck=VERM, rows=10 if last else 7, ends=False)
        for sx in (-1, 1):
            for sy in (-1, 1): lathe(m, [(.02, .12), (.12, 0), (.15, -.2)], GOLD, (sx*e*.97, sy*e*.97, z+h+.2), 8)
        z += h+(1.0 if not last else 2.9); a *= .885
    for q in range(9): lathe(m, [(.05, 0), (.52-.035*q, .05), (.05, .1)], GOLD, (0, 0, z+.5+q*.3), 14)
    pipe(m, A([(0, 0, z-.6), (0, 0, z+3.6)]), .07, GOLD, 8); lathe(m, [(.02, .5), (.2, .2), (.02, 0)], GOLD, (0, 0, z+3.5), 10); return z+4.
def gate(m, w=4.4, h=5.2):
    for s_ in (-1, 1): pipe(m, A([(s_*w/2*1.06, 0, -1.5), (s_*w/2*.97, 0, h)]), [.30, .24], WOOD, 14, col=VERM, smooth=True); lathe(m, [(.42, -1.5), (.42, .55), (.34, .6)], DARK, (s_*w/2*1.05, 0, 0), 14, col=(.12, .12, .12))
    box(m, -w/2-.5, w/2+.5, -.14, .14, h*.74, h*.74+.42, WOOD, along=0, col=VERM); x = np.linspace(-w/2-1.3, w/2+1.3, 17); up = .5*(np.abs(x)/(w/2+1.3))**2.4
    for dz, hh, dd, c in ((h, .42, .24, VERM), (h+.42, .20, .36, (.05, .05, .06))): m.grid(np.stack([np.stack([x*(1+.02*(dz > h)), 0*x+sy*dd, dz+up+q], 1) for sy, q in ((-1, 0), (-1, hh), (1, hh), (1, 0), (-1, 0))]), WOOD, smooth=False, col=c)
    box(m, -.18, .18, -.1, .1, h*.74+.4, h, WOOD, col=VERM)
def bridge(m, L=7., w=2.2, rise=1.7):
    t = np.linspace(-1, 1, 25); y = t*L/2; z = rise*(1-t*t)
    for k in range(24): q = [(sx*w/2, y[k+j], z[k+j]+dz) for dz in (-.12, 0) for j in (0, 1) for sx in (-1, 1)]; m.hexa(q, WOOD, along=0, col=(.42, .06, .03))
    for s_ in (-1, 1):
        for zz, r in ((.95, .075), (.5, .045)): pipe(m, np.stack([0*y+s_*w/2, y, z+zz], 1), r, WOOD, 8, col=VERM, smooth=True)
        for k in range(0, 25, 3): pipe(m, A([(s_*w/2, y[k], z[k]-.2), (s_*w/2, y[k], z[k]+1.15)]), .09, WOOD, 8, col=VERM); lathe(m, [(.02, .32), (.12, .16), (.05, 0)], GOLD, (s_*w/2, y[k], z[k]+1.15), 8)
def stone_lamp(m): lathe(m, [(.4, -.4), (.4, .15), (.17, .25), (.14, 1.1), (.36, 1.25), (.36, 1.32)], STONE, sides=8, col=(.8, .8, .76)); lathe(m, [(.22, 1.32), (.22, 1.72)], GLOW, sides=6, col=(1, .55, .2), lit=1.4); lathe(m, [(.55, 1.72), (.5, 1.82), (.16, 2.1), (.02, 2.35)], STONE, sides=8, col=(.7, .72, .68))
def cherry(m, seed, H, dens, kids=(4, 4, 3), size=.10, cols=PINKS, spread=(.55, 1.15), up=.10, trunk=.10, jit=.30):
    rnd = np.random.default_rng(seed); L = limbs(rnd, A([0, 0, -.6]), unit(A([rnd.normal(0, .15), rnd.normal(0, .15), 1])), H*.36, H*trunk*.42, 0, kids, up, .55, spread=spread); bark_limbs(m, L, (.16, .10, .09)); lv = len(kids)
    P_ = along(rnd, L, dens, (lv, lv-1), jit); N_ = rnd.normal(0, 1, P_.shape)+A([0, 0, .5]); flowers(m, P_, N_, size*rnd.uniform(.75, 1.2, len(P_)), cols, rnd); return L, P_
def sky(nt, n, f):
    """storm-teal sky with torn, sunlit cloud"""
    x, y, z = xyz(nt, n); q = vm(nt, "ADD", vm(nt, "MULTIPLY", n, (1.3, 1.3, 2.6)), vec(nt, f*.004, 0., 0.)); w = noise(nt, q, 1.4, 8, .62, .6); base = ramp(nt, y*.35+z*.5+.5, [(0, (.002, .03, .055)), (.35, (.006, .10, .14)), (.6, (.012, .24, .29)), (1, (.008, .12, .21))])
    c = mix(nt, w.step(.47, .72), base, (.55, .95, .92)); return mix(nt, noise(nt, q, 2.6, 6, .6).step(.5, .75)*.55, c, (.006, .05, .07))
def build(i, c, path):
    rnd = np.random.default_rng(12); B_ = Ball(i, c, path); K = kit_mats("K1", 4.5)
    # ground: moss, raked paths, petals drifted into the hollows
    m, nt = new_mat("DS_K1_ground"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); s = lambda k: vm(nt, "SCALE", oc, 1./k); moss = mix(nt, .55, tex(nt, "mossy_rock", "diff", s(1.2), True), (.10, .17, .035)); n1 = noise(nt, oc, .55, 5, .6); n2 = noise(nt, oc, 5., 4)
    path_ = out(node(nt, "ShaderNodeAttribute", attribute_name="lane"), "Fac"); st = mix(nt, 1., hsv(nt, tex(nt, "cobblestone_floor_04", "diff", s(1.0), True), .5, .4, 1.8), (.95, .9, .82), "MULTIPLY"); col = mix(nt, path_.step(.4, .6), moss, st); pet = (n1*.6+n2*.4).step(.46, .56)*.85; vor = node(nt, "ShaderNodeTexVoronoi", {"Vector": oc, "Scale": 16.}); pc = mix(nt, bw(nt, vor.outputs["Color"]), (.90, .30, .44), (1., .70, .76)); col = mix(nt, pet, col, pc)
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col, "Roughness": .8}); put(nt, bump(nt, n2+out(vor, "Distance")*.5, .05, .8), b.inputs["Normal"]); finish(nt, b)
    V, F = ico(7); lane = np.maximum(np.exp(-(np.abs(V[:, 0]*1.+.15*np.sin(V[:, 1]*4))/.07)**4), np.exp(-(np.abs(V[:, 1]+.12*np.sin(V[:, 0]*5))/.06)**4)); lane = np.maximum(lane, np.exp(-(np.abs(V[:, 2]-.15+.1*np.sin(V[:, 0]*4))/.06)**4)); h = fbm(V, 2.5, 4, 3)*.22*(1-lane)-.05*lane
    B_.add("DS_1_ground", mesh("DS_1_ground", V*(RP+h)[:, None], F, [m], True, link=False, lane=lane))
    k = .27; mk = lambda nm, fn: (lambda mb: (fn(mb), to_mesh(mb, nm, K)[0]))(MB(hash(nm) % 999 if False else sum(map(ord, nm))))
    H, pag = mk("DS_1_pagoda", pagoda); B_.put(pag, (.50, -.10, .86), .35, k*1.12, .05, 1.35, name="DS_1_pagoda")
    # the giant cherry tree: its crown hangs over the lens path; blossoms next to the lens are taken out
    # giant trees. A tunnel is bent through their crowns for the lens and for its view: d -> sqrt(d^2 + a^2), so the branches grow round it
    fine = P.spline(np.arange(len(B_.cam)), B_.cam, np.linspace(0, len(B_.cam)-1, len(B_.cam)*8)); wid = np.interp(fine[:, 1], [-30, -22, -15], [1.25, 1.7, 3.0]); vw = [B_.cam[int(q_-B_.f[0])] for q_ in (735, 738, 741)]
    for e_ in vw: q = np.linspace(0, 1, 40)[:, None]; fine = np.concatenate([fine, e_+(A([.3, -4., 6.5])-e_)*q]); wid = np.concatenate([wid, 1.5+2.6*q[:, 0]])
    vw_ = np.concatenate([fine[len(B_.cam)*8:], fine[(fine[:, 1] > -32) & (np.arange(len(fine)) < len(B_.cam)*8)]]); vr_ = np.concatenate([np.tile(np.linspace(1.0, 4.4, 40), 3), np.full(len(vw_)-120, 1.35)])
    def bend(X, k_):
        i_ = np.concatenate([np.argmin(np.linalg.norm(q[:, None]-fine[None], axis=2)-wid[None]*.8, 1) for q in np.array_split(X, max(1, len(X)//4000))]); v = X-fine[i_]; d = np.linalg.norm(v, axis=1)[:, None]; a_ = wid[i_][:, None]*k_; n_ = np.sqrt(d*d+a_*a_); Y = fine[i_]+v/(d+1e-6)*n_; pth = fine[:len(B_.cam)*8]
        for _ in range(4):                                                      # nothing closer than .85 to the lens itself
            i_ = np.concatenate([np.argmin(np.linalg.norm(q[:, None]-pth[None], axis=2), 1) for q in np.array_split(Y, max(1, len(Y)//4000))]); v = Y-pth[i_]; d = np.linalg.norm(v, axis=1)[:, None]; Y = np.where(d < .85, pth[i_]+v/(d+1e-6)*.87, Y)
        return Y, np.maximum(d, .85)[:, 0]
    for gi_, (b0, top, yaw, kt, sd, H_, kid, den, ka) in enumerate([(unit(A([-.36, .10, .93]))*8.9, None, .8, .30, 31, 30, (5, 4, 4, 3), 26., .6), (unit(A([-.66, -.58, .48]))*8.8, A([-3.4, -19.6, 14.6]), 2.1, .50, 34, 78, (6, 5, 4, 4), 30., 1.), (unit(A([.45, .78, .42]))*8.9, None, 1.0, .27, 35, 28, (5, 4, 4, 3), 22., .6)]):
        big = MB(5+gi_); g_ = np.random.default_rng(sd); L = limbs(g_, A([0, 0, -.6]), unit(A([g_.normal(0, .15), g_.normal(0, .15), 1])), H_*.36, H_*(.0357 if gi_ != 1 else .015), 0, kid, .02, .55, spread=(.5, 1.0)); BS = B_.basis(b0, yaw); L2 = []; lv = len(kid)
        if top is not None:                                                     # turn and scale the tree so that the middle of its crown sits exactly at top
            cv = np.concatenate([p for p, r, l in L if l >= lv-1]).mean(0); kt = np.linalg.norm(top-b0)/np.linalg.norm(cv); f1 = B_.basis(cv, 0); f2 = B_.basis(top-b0, yaw); BS = f2 @ f1.T
        for p, r, l in L:
            t_ = np.linspace(0, 6, 25); q = np.stack([np.interp(t_, np.arange(7), p[:, k_]) for k_ in range(3)], 1); q = q*kt @ BS.T+b0
            if gi_ == 1 and l >= 1 and len(vw_) and np.min(np.linalg.norm(q[:, None]-vw_[None], axis=2)-vr_[None]) < 0: continue      # no branch across the view
            q = bend(q, ka)[0]; w5 = np.stack([np.convolve(np.pad(q[:, k_], 3, mode="edge"), A([1, 3, 6, 7, 6, 3, 1.])/27, "valid") for k_ in range(3)], 1); q = w5 if gi_ == 1 else q; L2.append(((q-b0) @ BS/kt, np.interp(t_, np.arange(7), r), l))
        bark_limbs(big, L2, (.16, .10, .09)); P_ = along(rnd, L2, den, (lv, lv-1), .34 if gi_ != 1 else .5); P_ = P_[rnd.permutation(len(P_))[:150000]]; Q_, d = bend(P_*kt @ BS.T+b0, ka*.8); P_ = (Q_-b0) @ BS/kt; flowers(big, P_, rnd.normal(0, 1, P_.shape)+A([0, 0, .4]), .20*rnd.uniform(.75, 1.25, len(P_)), PINKS, rnd); print("CHERRY giant", gi_, "flowers", len(P_), "nearest %.2f" % d.min(), "centre", Q_.mean(0).round(1), "spread", Q_.std(0).round(1))
        o = bpy.data.objects.new("DS_1_giant%d" % gi_, to_mesh(big, "DS_1_giant%d" % gi_, K)[0]); c.objects.link(o); o.matrix_world = B_.world(Matrix(np.block([[BS*kt, b0[:, None]], [np.zeros((1, 3)), 1.]]).tolist())); B_.taken.append((unit(b0), 1.2))
    hs = []
    for q, (w, d_, st_, rc, sh) in enumerate([(7, 5, 2, SLATE, 1), (6, 5, 1, (.10, .085, .08), 0), (5, 4.5, 3, SLATE, 0), (8, 5.5, 1, (.06, .09, .08), 1), (5.5, 5.5, 2, (.12, .05, .04), 0), (6.5, 4.6, 2, (.07, .085, .11), 1)]):
        zz, me = mk("DS_1_house%d" % q, lambda mb: jhouse(mb, w, d_, st_, rc, shop=sh)); hs.append((me, .62*max(w, d_)*1.05, zz, (k*.95, k*1.12), 1.))
    trees = []
    for q, (H_, sd) in enumerate([(9, 1), (7.5, 2), (11, 3)]):
        mb = MB(40+q); cherry(mb, 50+q, H_, 24., (4, 3, 3), size=.19, jit=.36, cols=PINKS if q else PINKS[2:3]+PINKS[:2]); trees.append((to_mesh(mb, "DS_1_tree%d" % q, K)[0], 1.7, H_, (k*.9, k*1.25), 1.))
    _, g = mk("DS_1_gate", gate); _, br = mk("DS_1_bridge", bridge); _, sl = mk("DS_1_lamp", stone_lamp)
    B_.put(g, (.02, -.62, .78), 0, k*1.15, .05, .9); B_.put(g, (.0, -.80, .60), 0, k*1.15, .05, .9); B_.put(br, (-.02, .35, .94), .1, k*1.1, .02, 1.); B_.put(g, (-.55, -.75, -.3), .6, k*1.2, .05, .9)
    low = lambda d: True
    a = B_.scatter(rnd, 46, [(m_, r*1., h*1., s_, w) for m_, r, h, s_, w in hs], pad=.72, sink=.02); b_ = B_.scatter(rnd, 62, trees, pad=.62, gap=1.4); e = B_.scatter(rnd, 60, [(sl, .5, 2.4, (k, k*1.2), 1.)], pad=.8); print("CHERRY houses", a, "trees", b_, "lamps", e)
    petal = MB(1); flowers(petal, A([(0, 0, 0.)]), A([(0, 0, 1.)]), 1., PINKS[:1], np.random.default_rng(0), petals=1, cup=.5); pm = to_mesh(petal, "DS_1_petal", K)[0]; ax = unit(A([.25, -.35, .9]))
    def ring(rnd, n): r = 13+np.abs(rnd.normal(0, 1, n))*5.5; return r, rnd.normal(0, 1, n)*(.35+(r-13)*.16)
    swarm("DS_1_storm", B_, pm, 24000, ring, ax, .030, rnd, scale=(.10, .24), clear=1.0)
    lamp("SUN", "DS_sun_1", c, 7.5, (1, .90, .80), direction=(.55, -.55, .62), angle=.8, i=i, recv=c)
SKY, HALO = sky, (.30, .80, .75)
