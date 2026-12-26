"""Props: clock wheels and telescoping towers, bridges, lamps, lantern strings, boats"""
from io_geo import *
# material slots shared by all props
SLOTS = ["brass", "copper", "iron", "stone", "slate", "wood", "opal", "lamp", "window", "gold", "paper", "awning", "goods", "enamel", "ruby"]
BRASS, COPPER, IRON, STONE, SLATE, WOOD, OPAL, LAMP, WINDOW, GOLD, PAPER, AWNING, GOODS, ENAMEL, RUBY = range(15)
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def gear_ring(m, r_in, r_root, r_tip, n, y0, y1, mat, a0=0., spokes=0, hub=0., bev=.12):
    """flat gear in the xz plane, axis y, trapezoid teeth"""
    out = []
    for k in range(n):
        a = a0+2*pi*k/n; w = pi/n
        for da, r in ((-w, r_root), (-w*.52, r_root), (-w*.28, r_tip), (w*.28, r_tip), (w*.52, r_root)): out.append((a+da, r))
    P = lambda a, r, y: (r*math.sin(a), y, r*math.cos(a)); N = len(out); V = []; F = []
    rb = lambda r: r-bev
    rings = [[P(a, r_in, y0) for a, r in out], [P(a, rb(r), y0) for a, r in out], [P(a, r, y0+bev) for a, r in out], [P(a, r, y1-bev) for a, r in out], [P(a, rb(r), y1) for a, r in out], [P(a, r_in, y1) for a, r in out]]
    for q in rings: V += q
    for i in range(6):
        for j in range(N): F.append((i*N+j, i*N+(j+1) % N, ((i+1) % 6)*N+(j+1) % N, ((i+1) % 6)*N+j))
    m.add(V, F, mat, None, False)
    for k in range(spokes):
        a = a0+2*pi*(k+.5)/spokes; L = r_in-hub*.7; m.box(np.array(P(a, hub*.7+L/2, (y0+y1)/2)), (max(.12, r_in*.13), (y1-y0)*.7, L+.1), mat, ry(a))
    if hub: m.lathe([(0, y0-.15), (hub, y0-.15), (hub, y1+.15), (0, y1+.15)], 24, mat, M=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]), smooth=False)
WHEEL = dict(n=14, root=18.0, tip=31.0, half=2.2)
def clock_wheel(name, mats, lod=1):
    """axis along local y; spires radiate in the xz plane; a double-sided clock face"""
    m = MB(); W = WHEEL; n, ro, tip, h = W["n"], W["root"], W["tip"], W["half"]; Y = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]])
    # rim: stone drum with brass bands
    prof = [(13.2, -h), (13.6, -h-.35), (14.4, -h-.35), (14.7, -h), (17.0, -h), (17.3, -h-.3), (18.0, -h-.3), (18.3, -h+.2), (18.3, h-.2), (18.0, h+.3), (17.3, h+.3), (17.0, h), (14.7, h), (14.4, h+.35), (13.6, h+.35), (13.2, h), (13.2, -h)]
    m.lathe(prof, 112, BRASS, M=Y, smooth=False)
    for sgn in (1, -1):
        y = sgn*(h+.02)
        for k in range(56):                                      # lit arched windows and studs in the rim
            a = 2*pi*(k+.5)/56; c = np.array((15.85*math.sin(a), y, 15.85*math.cos(a)))
            m.box(c+np.array((0, sgn*.05, 0)), (.95, .10, 1.55), WINDOW, ry(a)); [m.box(c+np.array((0, sgn*.09, 0))+ry(a) @ np.array((q*.55, 0, 0)), (.16, .22, 1.8), COPPER, ry(a)) for q in (-1, 1)]; [m.box(c+np.array((0, sgn*.09, 0))+ry(a) @ np.array((0, 0, q*.86)), (1.24, .22, .17), COPPER, ry(a)) for q in (-1, 1)]; m.box(c+np.array((0, sgn*.12, 0)), (.05, .08, 1.5), COPPER, ry(a))
            for rr_ in (14.0, 17.65): m.lathe([(0, 0), (.17, .03), (.17, .13), (.10, .23), (0, .26)], 10, LAMP, c=(rr_*math.sin(a), sgn*(h+(.36 if rr_ < 15 else .30)), rr_*math.cos(a)), M=np.array([[1, 0, 0], [0, 0, sgn], [0, -sgn, 0.]]))
            b = 2*pi*k/56; m.box(np.array((15.85*math.sin(b), y+sgn*.12, 15.85*math.cos(b))), (.28, .4, 2.5), BRASS, ry(b))
        # face: opal glass, marks, tracery
        yf = sgn*(h-.55); m.lathe([(0, 0.), (9.6, 0.)], 72, OPAL, c=(0, yf, 0), M=Y, smooth=True); m.lathe([(9.6, 0.), (13.3, 0.)], 96, ENAMEL, c=(0, yf+sgn*.05, 0), M=Y, smooth=True)
        for k in range(60):
            a = 2*pi*k/60; big = k % 5 == 0
            if big:                                              # hour marks: a gold flame, a ruby boss, two leaves
                m.box(np.array((11.7*math.sin(a), yf+sgn*.2, 11.7*math.cos(a))), (.95, .30, 2.3), GOLD, ry(a), .25); m.box(np.array((11.7*math.sin(a), yf+sgn*.26, 11.7*math.cos(a))), (.45, .34, 1.5), BRASS, ry(a), .2)
                m.lathe([(0, 0), (.36, .02), (.36, .12), (.26, .26), (0, .34)], 14, RUBY, c=(10.3*math.sin(a), yf+sgn*.12, 10.3*math.cos(a)), M=np.array([[1, 0, 0], [0, 0, sgn], [0, -sgn, 0.]])); m.lathe([(.36, 0), (.5, 0), (.5, .16), (.36, .16)], 14, GOLD, c=(10.3*math.sin(a), yf+sgn*.12, 10.3*math.cos(a)), M=np.array([[1, 0, 0], [0, 0, sgn], [0, -sgn, 0.]]), smooth=False)
                for q in (-1, 1): m.box(np.array((11.0*math.sin(a+q*.075), yf+sgn*.16, 11.0*math.cos(a+q*.075))), (.22, .2, 1.2), GOLD, ry(a+q*.42), .2)
            else: m.box(np.array((12.55*math.sin(a), yf+sgn*.14, 12.55*math.cos(a))), (.15, .22, .9), GOLD, ry(a))
        for r, w_ in ((13.15, .13), (9.65, .22), (9.2, .07), (5.0, .16), (4.6, .06), (12.0, .045)): m.lathe([(r-w_, -.16), (r+w_, -.16), (r+w_, .16), (r-w_, .16), (r-w_, -.16)], 96, BRASS, c=(0, yf+sgn*.18, 0), M=Y, smooth=False)
        for k in range(12):                                      # tracery: twelve linked circles and pointed rays
            a = 2*pi*(k+.5)/12; c0 = np.array((7.2*math.sin(a), yf+sgn*.16, 7.2*math.cos(a))); m.tube([c0+1.95*np.array((math.sin(t), 0, math.cos(t))) for t in np.linspace(0, 2*pi, 37)], .075, 5, BRASS)
            a = 2*pi*k/12; m.box(np.array((7.1*math.sin(a), yf+sgn*.13, 7.1*math.cos(a))), (.30, .18, 4.2), IRON, ry(a), .15); m.lathe([(0, 0), (.24, 0), (.24, .14), (0, .22)], 10, GOLD, c=(5.3*math.sin(a), yf+sgn*.2, 5.3*math.cos(a)), M=np.array([[1, 0, 0], [0, 0, sgn], [0, -sgn, 0.]]))
        # visible clockwork in the middle of the face
        for (gx, gz, gr, gn_) in ((2.6, 1.6, 2.5, 26), (-2.2, 2.4, 1.9, 20), (-1.2, -2.8, 2.7, 28), (3.3, -2.5, 1.7, 18)):
            g = MB(); gear_ring(g, gr*.74, gr*.88, gr, gn_, -.13, .13, BRASS, spokes=5, hub=gr*.24, bev=.03); m.add(np.concatenate(g.v)+np.array((gx, yf+sgn*.42, gz)), g.f, g.m)
    for k in range(112):                                         # outer band between the spires: gold rosettes and ribs
        a = 2*pi*(k+.5)/112; n_ = np.array((math.sin(a), 0, math.cos(a))); m.box(n_*18.32, (.14, 3.6, .18), GOLD, ry(a))
        for y_ in (-1.2, 0., 1.2): a2 = 2*pi*k/112; m.box(np.array((math.sin(a2), 0, math.cos(a2)))*18.34+np.array((0, y_, 0)), (.42, .42, .16), COPPER if y_ else RUBY, ry(a2) @ rz(pi/4))
    # spires: turret, lit windows, slate roof with rolls, gold finial. Local: z = outwards
    s = MB()
    for k in range(8):                                           # corner shafts, string courses and little lit slits, so the turret walls are never bare
        b = pi/8+k*pi/4; s.tube([(2.62*math.cos(b), 2.62*math.sin(b), z) for z in (18.7, 20.3, 22.0)], .13, 6, COPPER); s.lathe([(0, 0), (.22, .06), (.2, .3), (0, .42)], 8, GOLD, c=(2.62*math.cos(b), 2.62*math.sin(b), 21.75))
        b = k*pi/4; [s.box((2.42*math.cos(b)-q*.72*math.sin(b), 2.42*math.sin(b)+q*.72*math.cos(b), 20.1), (.14, .16, .95), WINDOW, rz(b)) for q in (-1, 1)]
    for z in (19.05, 19.25, 21.35): s.lathe([(2.42, z-.07), (2.68, z), (2.42, z+.07)], 8, COPPER, smooth=False, a0=pi/8, a1=2*pi+pi/8)
    s.lathe([(2.95, 17.4), (3.1, 18.0), (3.1, 18.5), (2.6, 18.9), (2.45, 21.6), (2.75, 22.0), (3.05, 22.35), (3.05, 22.6)], 8, STONE, smooth=False, a0=pi/8, a1=2*pi+pi/8)
    s.lathe([(3.06, 22.3), (3.12, 22.45), (3.12, 22.65)], 8, BRASS, smooth=False, a0=pi/8, a1=2*pi+pi/8)
    s.lathe([(3.0, 22.6), (2.35, 23.8), (1.72, 25.4), (1.1, 27.2), (.5, 29.1), (.1, 30.3)], 8, SLATE, smooth=False, a0=pi/8, a1=2*pi+pi/8)
    for k in range(8):
        a = pi/8+k*pi/4; prev = None
        for r, z in ((3.03, 22.6), (2.38, 23.8), (1.75, 25.4), (1.13, 27.2), (.53, 29.1), (.12, 30.3)):
            p = np.array((r*math.cos(a), r*math.sin(a), z))
            if prev is not None: s.tube([prev, p], .075, 5, COPPER)
            prev = p
        b = k*pi/4
        s.box((2.44*math.cos(b), 2.44*math.sin(b), 20.2), (.12, .72, 1.6), WINDOW, rz(b)); s.box((2.40*math.cos(b), 2.40*math.sin(b), 20.2), (.12, 1.0, 1.95), COPPER, rz(b))
    s.lathe([(.12, 30.1), (.34, 30.35), (.12, 30.6), (.06, 30.7), (.02, 31.6)], 10, GOLD)
    for r, z in ((2.72, 23.2), (2.05, 24.6), (1.42, 26.3), (.82, 28.15)): s.lathe([(r*.985, z-.05), (r*1.025, z), (r*.985, z+.05)], 8, COPPER, smooth=False, a0=pi/8, a1=2*pi+pi/8)
    for k in range(4):
        b = k*pi/2; r, z = 2.05, 24.0; s.box((r*math.cos(b), r*math.sin(b), z), (.9, .62, .8), WINDOW, rz(b)); s.box(((r-.06)*math.cos(b), (r-.06)*math.sin(b), z+.08), (.95, .84, 1.1), COPPER, rz(b), .35)
    for k in range(16): b = 2*pi*k/16; s.box((2.98*math.cos(b), 2.98*math.sin(b), 22.05), (.22, .22, .34), STONE, rz(b))
    SV = np.concatenate(s.v)
    for k in range(n):
        a = 2*pi*k/n; m.add(SV @ ry(a).T, s.f, s.m); m.uv[-len(s.f):] = [list(u_) for u_ in s.uv]      # keep the texture coordinates: stone courses and lit panes
        for sgn in (1, -1): b = a+pi/n; m.box(np.array((18.7*math.sin(b), 0, 18.7*math.cos(b))), (1.6, h*1.5, .9), BRASS, ry(b), .6) if sgn > 0 else None
    return m.mesh(name, mats)
def clock_hand(name, mats, L, w):
    m = MB(); m.box((0, 0, L*.42), (w, .18, L*.95), GOLD, top=.25); m.box((0, 0, L*.93), (w*1.6, .16, w*1.6), GOLD, ry(pi/4)); m.lathe([(0, -.2), (w*1.5, -.2), (w*1.5, .2), (0, .2)], 20, GOLD, M=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]), smooth=False); return m.mesh(name, mats)
def arch_window(m, c, w, h, Mz, d=.16):
    """gothic window on a wall that faces -y of Mz: lit pane, stone frame, pointed head, lead bars"""
    c = np.asarray(c, float); P = lambda x, y, z: c+Mz @ np.array((x, y, z)); hh = w*.62
    m.box(P(0, 0, 0), (w, .08, h), WINDOW, Mz); V = [P(-w/2, -.04, h/2), P(w/2, -.04, h/2), P(w*.30, -.04, h/2+hh*.62), P(0, -.04, h/2+hh), P(-w*.30, -.04, h/2+hh*.62)]; m.add(V, [(0, 1, 2, 3, 4)], WINDOW, [(0, .95), (1, .95), (.8, 1), (.5, 1), (.2, 1)])
    for sx in (-1, 1): m.box(P(sx*(w/2+.11), -.02, 0), (.22, d+.14, h), STONE, Mz)
    pts = [(-w/2-.1, h/2), (-w*.33, h/2+hh*.64), (0, h/2+hh+.12), (w*.33, h/2+hh*.64), (w/2+.1, h/2)]
    m.tube([P(x, -.06, z) for x, z in pts], .15, 5, STONE); m.box(P(0, -.10, -h/2-.12), (w+.7, .42, .24), STONE, Mz)
    n = max(2, int(h/1.0)); [m.box(P(0, -.07, -h/2+h*k/n), (w, .06, .06), IRON, Mz) for k in range(1, n+1)]; k = max(1, int(w/.75)); [m.box(P(-w/2+w*(q+1)/(k+1), -.07, hh*.2), (.07, .06, h+hh*.4), IRON, Mz) for q in range(k)]
def tower_segment(name, mats, w, h, nwin, head=False):
    """square storey, z = 0 at its foot, open for the next one to slide out of it"""
    m = MB(); t = w/2; m.box((0, 0, h/2), (w, w, h), STONE); nf = 3 if h > 18 else 2; fh = h/nf
    for q in range(nf+1):
        z = min(max(q*fh, .35), h-.2); m.box((0, 0, z), (w+.7, w+.7, .34), BRASS if q in (0, nf) else STONE); m.box((0, 0, z-.32), (w+.36, w+.36, .3), STONE)
        for k in range(4):
            Mz = rz(k*pi/2)
            for x in np.arange(-t+.8, t-.6, .85): m.box(Mz @ np.array((x, -t-.22, z-.62)), (.34, .36, .36), STONE, Mz)            # corbels
    for i in (-1, 1):
        for j in (-1, 1):
            m.lathe([(.95, 0), (.95, h), (1.15, h+.2), (1.15, h+.9), (.95, h+.9)], 8, STONE, c=(i*t, j*t, 0), smooth=False); m.lathe([(1.22, h+.9), (.8, h+2.1), (.35, h+4.0), (.04, h+5.6)], 8, SLATE, c=(i*t, j*t, 0), smooth=False); m.lathe([(0, 0), (.17, .16), (0, .34), (.02, .9)], 6, GOLD, c=(i*t, j*t, h+5.5))
            for z in np.arange(1.5, h, 2.4): m.lathe([(1.0, 0), (1.06, .1), (1.0, .2)], 8, COPPER, c=(i*t, j*t, z), smooth=False)
    for k in range(4):
        Mz = rz(k*pi/2)
        for q in range(nf):
            if h > 18 and q == 0:                                  # great door with a lit porch
                arch_window(m, Mz @ np.array((0, -t-.05, 3.0)), 3.0, 4.4, Mz, .5)
                for x in (-t*.62, t*.62): arch_window(m, Mz @ np.array((x, -t-.05, 3.4)), 1.1, 2.6, Mz)
                continue
            for i in range(nwin): x = ((i+.5)/nwin-.5)*w*.80; arch_window(m, Mz @ np.array((x, -t-.05, q*fh+fh*.44)), min(1.5, w*.8/nwin*.5), fh*.46, Mz)
        for x in np.arange(-t+1.5, t-1.2, 1.1): m.box(Mz @ np.array((x, -t-.1, h+.75)), (.55, .4, 1.1), STONE, Mz)               # battlements
    return m.mesh(name, mats)
def tower_fork(name, mats, L=33.):
    """two arms that hold the wheel's axle; z = 0 at the axle, the tower is below"""
    m = MB(); h = WHEEL["half"]+1.5
    for s in (-1, 1):
        m.box((0, s*h, -L/2+1), (2.6, 1.0, L), BRASS, top=.7); m.box((0, s*(h+.35), -L/2+1), (1.2, .7, L*.96), COPPER, top=.7)
        for k in range(9): z = -3.2-k*3.3; w = 1.3+.11*k; m.box((0, s*(h+.2), z), (w*2, 1.2, .5), IRON)
        m.lathe([(0, h-1.6), (2.4, h-1.6), (2.4, h+.7), (1.7, h+1.1), (0, h+1.3)], 32, BRASS, M=np.array([[1, 0, 0], [0, 0, s], [0, -s, 0.]]) , smooth=False)
    m.box((0, 0, -L+.5), (9.0, 2*h+3, 3.4), BRASS); m.box((0, 0, -L-1.2), (8.0, 8.0, 1.4), COPPER); return m.mesh(name, mats)

def moon_bridge(name, mats, span=13.4, rise=7.6, w=3.4):
    """half-round stone bridge across the canal: local x = across, y = along the canal, z = up, z = 0 water level"""
    m = MB(); n = 40; rI, rO = span/2, span/2+1.0; el = rise/rI; A = np.linspace(0, pi, n+1); I = [(rI*math.cos(a), rI*el*math.sin(a)) for a in A]; O = [(rO*math.cos(a)*1.05, (rI*el+.9)*math.sin(a)) for a in A]; y = w/2
    L = np.concatenate([[0], np.cumsum([math.hypot(p[0]-q[0], p[1]-q[1]) for p, q in zip(O, O[1:])])])
    def strip(A_, B_, ya, yb, mat, flip=False): m.grid([[(a[0], ya, a[1]), (b[0], yb, b[1])] for a, b in zip(A_, B_)], mat, [[(l, 0), (l, max(1., abs(yb-ya)))] for l in L], True, flip=flip)
    strip(I, I, -y, y, STONE); strip(O, O, -y, y, STONE, True); strip(I, O, -y, -y, STONE); strip(I, O, y, y, STONE, True)
    for s in (-1, 1):
        m.tube([(p[0]*1.0, s*(y-.12), p[1]+1.05) for p in O[3:-3]], .10, 6, IRON)
        for k in range(3, n-2, 2): p = O[k]; m.box((p[0], s*(y-.12), p[1]+.5), (.07, .07, 1.1), IRON)
        for k in range(4, n-3, 6): p = O[k]; m.lathe([(.05, 0), (.17, .10), (.2, .3), (.14, .48), (.04, .56)], 8, LAMP, c=(p[0], s*(y-.12), p[1]+1.15)); m.late.append(lambda c=(p[0], s*(y-.12), p[1]+1.15): m.lathe([(.05, -.01), (.176, .10), (.208, .3), (.147, .487), (.04, .57)], 24, LAMP, c=c))
        for k in range(0, n, 1):                       # voussoirs stand a little proud
            a = (A[k]+A[k+1])/2; c = np.array(((rI+.32)*math.cos(a), s*(y+.03), (rI*el+.3)*math.sin(a))); m.box(c, (.62, .12, rI*el*pi/n*.88), STONE, ry(pi/2-a) @ ry(-pi/2))
    for x in (-4.6, -2.7, 2.7, 4.6):                       # paper lanterns under the arch light its stones for whoever passes below
        for y_ in (-.95, .95): z = rI*el*math.sqrt(1-(x/rI)**2); m.box((x, y_, z-.22), (.014, .014, .5), IRON); paper_ball(m, (x, y_, z-.72), .27)
    return m.mesh(name, mats)
def lamp_post(name, mats):
    m = MB(); m.lathe([(.20, -.2), (.20, .25), (.11, .45), (.07, 1.2), (.06, 3.1), (.10, 3.2), (.05, 3.3)], 8, IRON); m.box((0, 0, 3.3), (.5, .06, .06), IRON)
    m.lathe([(.12, 3.35), (.22, 3.85), (.20, 3.9)], 6, LAMP, smooth=False); m.lathe([(.27, 3.88), (.05, 4.15), (.03, 4.35)], 6, IRON, smooth=False)
    for k in range(6): a = k*pi/3; m.tube([(.13*math.cos(a), .13*math.sin(a), 3.33), (.23*math.cos(a), .23*math.sin(a), 3.9)], .014, 4, IRON)
    return m.mesh(name, mats)
def bulb(m, c, out, r, mb, ms):
    """round glass bulb, 24 segments, in a small metal socket; out = direction away from the wall, c = centre of the bulb"""
    z = np.asarray(out, float)/np.linalg.norm(out); x = np.cross((0, 0, 1.) if abs(z[2]) < .9 else (1., 0, 0), z); x /= np.linalg.norm(x); M_ = np.stack([x, np.cross(z, x), z], 1)
    m.lathe([(max(.004*r, r*math.cos(t)), r*math.sin(t)) for t in np.linspace(-pi/2, pi/2, 15)], 24, mb, c=c, M=M_); m.lathe([(r*.50, -r*1.30), (r*.74, -r*1.22), (r*.86, -r*.62), (r*.80, -r*.50)], 20, ms, c=c, M=M_)
def wheel_bulbs(name, mats):
    m = MB(); h = WHEEL["half"]
    for sgn in (1, -1):
        for k in range(56):
            a = 2*pi*(k+.5)/56
            for rr_ in (14.0, 17.65): bulb(m, (rr_*math.sin(a), sgn*(h+(.36 if rr_ < 15 else .30)+.12), rr_*math.cos(a)), (0, sgn, 0), .215, 0, 1)
    return m.mesh(name, mats)
def paper_ball(m, c, r):
    """round paper lantern with twelve wire ribs; uv = 0..1 round and up, so the paper can glow between the ribs"""
    c = np.asarray(c, float); nu, nr = (44, 12) if r > .2 else (20, 6); T_ = np.linspace(-pi/2*.86, pi/2*.86, nr*2+1); A = np.linspace(0, 2*pi, nu+1)
    P = [[c+np.array((r*math.cos(t)*(1+(.022 if k % 2 == 0 else -.012))*math.cos(a), r*math.cos(t)*(1+(.022 if k % 2 == 0 else -.012))*math.sin(a), r*.9*math.sin(t))) for k, t in enumerate(T_)] for a in A]
    m.grid(P, PAPER, [[(a/(2*pi), k/(2*nr)) for k in range(2*nr+1)] for a in A], True)
    m.lathe([(0, -r*.86), (r*.3, -r*.86), (r*.3, -r*.72)], 8, IRON, c=c, smooth=False); m.lathe([(r*.3, r*.72), (r*.3, r*.86), (0, r*.86)], 8, IRON, c=c, smooth=False); m.box(c-np.array((0, 0, r*1.25)), (.02, .02, r*.7), IRON)
    if r > .2: m.late.append(lambda: [m.lathe(q, 28, IRON, c=c, smooth=False) for q in ([(0, -r*.875), (r*.31, -r*.875), (r*.31, -r*.71)], [(r*.31, r*.71), (r*.31, r*.875), (0, r*.875)])])      # round caps over the octagons
def lantern_string(name, mats, w, n, seed=0):
    """across a street: local x = across, hangs from z = 0"""
    g = random.Random(seed); m = MB(); sag = w*.13; f = lambda x: -sag*(1-(2*x/w)**2)
    m.tube([(x, 0, f(x)) for x in np.linspace(-w/2, w/2, 13)], .012, 4, IRON)
    for k in range(n): x = ((k+.5)/n-.5)*w*.92; r = g.choice((.24, .3, .36)); z = f(x); m.box((x, 0, z-.08), (.012, .012, .2), IRON); paper_ball(m, (x, g.uniform(-.05, .05), z-.16-r), r)
    return m.mesh(name, mats)
def sky_lantern(name, mats):
    """floating paper lantern, open at the bottom with a flame in it. z = up, about 1.5 m tall"""
    m = MB(); A = np.linspace(0, 2*pi, 25); prof = [(.40, -.62), (.44, -.3), (.50, .1), (.55, .45), (.50, .70), (.34, .86), (.0, .92)]
    m.grid([[(r*(1+.02*math.cos(8*a))*math.cos(a), r*(1+.02*math.cos(8*a))*math.sin(a), z) for r, z in prof] for a in A], PAPER, [[(a/(2*pi), .42+.05*k) for k in range(len(prof))] for a in A], True)
    m.tube([(.405*math.cos(a), .405*math.sin(a), -.62) for a in A], .018, 5, COPPER)
    for k in range(2): b = k*pi/2; m.box((0, 0, -.62), (.8, .015, .015), IRON, rz(b))
    m.lathe([(.0, -.66), (.09, -.62), (.10, -.5), (.05, -.36), (0, -.2)], 16, LAMP); return m.mesh(name, mats)
def sign(name, mats, kind):
    """gilded guild sign on a wrought iron arm. Wall at x = 0, reaches out along +x, faces +-y, z = 0 is the arm. No letters: moon, star, crown, key, sun"""
    m = MB(); L = lambda k, n: 2*pi*k/n
    if kind == 0: pts = [(.62*math.cos(t), .62*math.sin(t)) for t in np.linspace(.75, 2*pi-.75, 30)]+[(.24+.50*math.cos(t), .50*math.sin(t)) for t in np.linspace(2*pi-1.05, 1.05, 24)]
    elif kind == 1: pts = [((.66 if k % 2 == 0 else .27)*math.cos(L(k, 16)), (.66 if k % 2 == 0 else .27)*math.sin(L(k, 16))) for k in range(16)]
    elif kind == 2: pts = [(-.55, -.4), (.55, -.4), (.66, .42), (.33, .02), (0, .60), (-.33, .02), (-.66, .42)]
    elif kind == 3: pts = [(-.62+.30*math.cos(t), .30*math.sin(t)) for t in np.linspace(.25, 2*pi-.25, 22)]+[(.42, -.07), (.42, -.34), (.54, -.34), (.54, -.07), (.62, -.07), (.62, -.28), (.72, -.28), (.72, .07)]
    else: pts = [((.40+.26*(.5+.5*math.cos(12*L(k, 96))))*math.cos(L(k, 96)), (.40+.26*(.5+.5*math.cos(12*L(k, 96))))*math.sin(L(k, 96))) for k in range(96)]
    c = np.array((1.05, 0, -1.0)); n = len(pts); V = [c+np.array((x, y, z)) for y in (-.05, .05) for x, z in pts]; m.add(V, [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]+[(k, n+k, n+(k+1) % n, (k+1) % n) for k in range(n)], GOLD, None, False)
    m.tube([c+np.array((x, 0, z)) for x, z in pts+pts[:1]], .035, 6, BRASS)
    m.tube([(0, 0, 0), (1.9, 0, 0)], .035, 6, IRON); m.tube([(0, 0, -.9)]+[(1.2*math.sin(t), 0, -.9*math.cos(t)) for t in np.linspace(.1, pi/2, 9)], .022, 5, IRON); m.tube([(1.9+.16*math.cos(t)*(1-t/12), 0, .16+.16*math.sin(t)*(1-t/12)) for t in np.linspace(-pi/2, 2*pi, 16)], .022, 5, IRON)
    for x in (.75, 1.35): m.tube([(x, 0, 0), (x, 0, -.45)], .012, 4, IRON)
    paper_ball(m, (1.82, 0, -.34), .15); m.late.append(lambda: m.box((1.82, 0, -.105), (.012, .012, .23), IRON)); return m.mesh(name, mats)
def laundry(name, mats, w, seed=0):
    """washing on a line across a street, forgotten in the rain: local x = across, hangs from z = 0"""
    g = random.Random(seed+40); m = MB(); sag = w*.07; f = lambda x: -sag*(1-(2*x/w)**2); m.tube([(x, 0, f(x)) for x in np.linspace(-w/2, w/2, 13)], .014, 4, IRON); x = -w*.44
    while x < w*.40:
        b, h, ph = g.uniform(.45, 1.15), g.uniform(.7, 1.5), g.uniform(0, 6); us, vs = np.linspace(0, 1, 13), np.linspace(0, 1, 11)
        m.grid([[(x+u*b+.03*math.sin(v*4+ph), .10*v*math.sin(u*9+ph)+.12*v*v*math.sin(ph), f(x+u*b)-v*h*(1+.03*math.sin(u*7+ph))) for u in us] for v in vs], GOODS if g.random() < .72 else AWNING, [[(u*b, v*h) for u in us] for v in vs], True)
        for u in (.08, .92): m.box((x+u*b, 0, f(x+u*b)+.01), (.03, .05, .12), WOOD)
        x += b+g.uniform(.08, .35)
    return m.mesh(name, mats)
def boat(name, mats, seed=0):
    """lantern boat, local y = forward, z = 0 waterline"""
    g = random.Random(seed); m = MB(); L, W = 10.5, 1.25; n = 28; secs = []
    for i in range(n+1):
        t = i/n*2-1; b = W*(1-abs(t)**2.6)**.62+.02; sheer = .62+1.05*abs(t)**3.0; keel = -.45+.95*abs(t)**4; y = t*L/2*(1+.03*0)
        secs.append([(b*math.sin(a)**.8 if a > 0 else 0, y, keel+(sheer-keel)*(1-math.cos(a))) for a in np.linspace(0, pi/2, 9)])
    S = np.array(secs)
    for sg in (1, -1):
        P = S*np.array((sg, 1, 1)); uv = [[(y/ L*8, k*.18) for k in range(9)] for y in np.linspace(0, L, n+1)]; m.grid(P, WOOD, uv, True, flip=sg < 0); Q = P*np.array((.93, .985, 1))+np.array((0, 0, .015)); m.grid(Q, WOOD, uv, True, flip=sg > 0)
        m.tube([P[i, -1]+np.array((0, 0, .03)) for i in range(n+1)], .055, 6, COPPER)
        for k in (3, 5, 7): m.tube([P[i, k]*np.array((1.01, 1, 1)) for i in range(1, n)], .022, 5, WOOD)
    for k in range(30):                              # deck planks with gaps
        y = -4.1+k*.283; t = y/(L/2); b = W*(1-abs(t)**2.6)**.62*.9; m.box((0, y, .22+.55*abs(t)**3), (2*b, .255, .05), WOOD, uvs=1.)
    for y in (-2.6, 0., 2.6):                        # hoops with paper lanterns
        A = np.linspace(0, pi, 15); m.tube([(1.12*math.cos(a), y, .5+2.3*math.sin(a)) for a in A], .035, 6, IRON)
        for a in (pi*.22, pi*.5, pi*.78): c = np.array((1.12*math.cos(a), y, .5+2.3*math.sin(a))); paper_ball(m, c-np.array((0, 0, .46)), .27); m.late.append(lambda c=c: m.box(c-np.array((0, 0, .11)), (.014, .014, .24), IRON))      # cord
    m.tube([(0, -2.6, 2.8), (0, 0, 2.74), (0, 2.6, 2.8)], .03, 6, IRON)
    for y in (-1.3, 1.3): paper_ball(m, (0, y, 2.2), .36); m.late.append(lambda y=y: m.box((0, y, 2.64), (.014, .014, .26), IRON))
    for k in range(9): x, y, s = g.uniform(-.55, .55), g.uniform(-3.4, 3.4), g.uniform(.3, .62); g.uniform(-.4, .4); m.box((0, y*.8, .12), (.02, .02, .02), WOOD)      # real cargo: io_market.cargo
    m.lathe([(.02, 1.55), (.13, 1.62), (.17, 1.8), (.12, 1.98), (.02, 2.04)], 8, LAMP, c=(0, L/2-.35, 0)); m.late.append(lambda: m.lathe([(.02, 1.54), (.136, 1.615), (.178, 1.8), (.127, 1.986), (.02, 2.05)], 24, LAMP, c=(0, L/2-.35, 0))); m.tube([(0, L/2-.15, 1.4), (0, L/2-.3, 2.15), (0, L/2-.35, 2.05)], .03, 6, IRON)
    for y in (-3.1, -1.0, 1.0, 3.1):                 # small lamps along both sides of the hull, so the planks are lit when the boat hangs over the lens
        for sg in (1, -1): b = W*(1-abs(y/(L/2))**2.6)**.62; paper_ball(m, (sg*(b+.16), y, .12), .13); m.late.append(lambda sg=sg, b=b, y=y: m.tube([(sg*(b-.02), y, .34), (sg*(b+.10), y, .37), (sg*(b+.16), y, .33), (sg*(b+.16), y, .22)], .012, 5, IRON))      # iron hook
    m.tube([(.35, -3.9, .6), (.9, -5.6, -.5)], .04, 6, WOOD); return m.mesh(name, mats)
def spire_tower(name, mats, H=60., w=7.4, seed=0):
    """tall lantern-lit bell tower with a slate needle. z = 0 ground, tip at H"""
    m = MB(); g = random.Random(seed); hb = H*.50; t = w/2
    m.box((0, 0, hb/2-1), (w, w, hb+2), STONE)
    for i in (-1, 1):
        for j in (-1, 1):
            for k, (o, z1) in enumerate(((1.1, hb*.38), (.75, hb*.7), (.45, hb+1))): m.box((i*t, j*t, z1/2-1), (1.2+o, 1.2+o, z1+2), STONE)
            m.lathe([(.85, hb+.8), (.95, hb+1.1), (.6, hb+2.2), (.3, hb+4.4), (0, hb+6.6)], 8, SLATE, c=(i*t, j*t, 0), smooth=False); m.lathe([(0, 0), (.16, .15), (0, .32)], 6, GOLD, c=(i*t, j*t, hb+6.5))
    for z in (hb*.38, hb*.68, hb-.2): m.box((0, 0, z), (w+.9, w+.9, .45), COPPER); m.box((0, 0, z-.4), (w+.5, w+.5, .3), STONE)
    for k in range(4):
        Mz = rz(k*pi/2)
        def win(x, z, a, b, mat=WINDOW):
            arch_window(m, Mz @ np.array((x, -t-.05, z)), a, b*.86, Mz)
        for z in np.arange(4., hb*.36, 5.): win(g.uniform(-1.2, 1.2), z, .8, 1.7)
        for z in (hb*.53,): win(-1.3, z, 1.1, hb*.17); win(1.3, z, 1.1, hb*.17)
        for x in (-1.75, 0, 1.75): win(x, hb*.84, 1.15, hb*.19)
    m.lathe([(t*1.12, hb), (t*1.12, hb+1.0), (t*.99, hb+1.0)], 4, STONE, smooth=False, a0=pi/4, a1=2*pi+pi/4)
    r0 = t*.92; prof = [(r0, hb+.6), (r0, hb+3.4), (r0*1.12, hb+3.7), (r0*1.12, hb+4.1)]; m.lathe(prof, 8, COPPER, smooth=False, a0=pi/8, a1=2*pi+pi/8); z0 = hb+4.1; sp = [(r0*1.14, z0), (r0*.86, z0+(H-z0)*.12), (r0*.6, z0+(H-z0)*.34), (r0*.30, z0+(H-z0)*.66), (.08, H-1.6)]; m.lathe(sp, 8, SLATE, smooth=False, a0=pi/8, a1=2*pi+pi/8)
    for k in range(8):
        a = pi/8+k*pi/4; m.tube([(r*1.01*math.cos(a), r*1.01*math.sin(a), z) for r, z in sp], .085, 5, COPPER); b = k*pi/4; q = r0*.925
        m.box((q*math.cos(b), q*math.sin(b), hb+2.1), (.12, .95, 2.0), WINDOW, rz(b)); m.box((q*.985*math.cos(b), q*.985*math.sin(b), hb+2.1), (.12, 1.35, 2.4), COPPER, rz(b))
    for f_, rr in ((.18, .83), (.42, .51)):
        for k in range(4): b = k*pi/2+(pi/4 if f_ > .3 else 0); z = z0+(H-z0)*f_; m.box((r0*rr*math.cos(b), r0*rr*math.sin(b), z), (.7, .75, 1.3), WINDOW, rz(b)); m.box((r0*rr*math.cos(b)-.1*math.cos(b), r0*rr*math.sin(b)-.1*math.sin(b), z+.1), (.7, 1.1, 1.7), COPPER, rz(b), .5)
    m.lathe([(.06, H-1.7), (.32, H-1.4), (.1, H-1.1), (.05, H-.9), (.02, H)], 10, GOLD); return m.mesh(name, mats)

def stall(name, mats, seed=0):
    """market stall 3.2 x 2.2 m, front faces +y"""
    g = random.Random(seed); m = MB()
    for x in (-1.5, 1.5):
        for y, h in ((-1., 2.9), (1., 2.35)): m.box((x, y, h/2), (.09, .09, h), WOOD)
    P = [[(x, y, 2.95-.30*(y+1.05)-.10*math.sin(pi*(x+1.75)/3.5*4)**2*(.3+.2*(y+1)) -.03*math.sin(x*9)) for y in np.linspace(-1.15, 1.45, 9)] for x in np.linspace(-1.75, 1.75, 29)]; UV = [[(x, y) for y in np.linspace(0, 2.7, 9)] for x in np.linspace(0, 3.5, 29)]; m.grid(P, AWNING, UV, True)
    F = [[(p[-1][0], p[-1][1]+.02, p[-1][2]-q*(.42+.10*math.cos(p[-1][0]*11))) for q in (0, .5, 1)] for p in P]; m.grid(F, AWNING, [[(u[0][0], q) for q in (0, .5, 1)] for u in UV], True)
    B = [[(x, -1.02, z) for z in (.5, 1.6, 2.85)] for x in np.linspace(-1.5, 1.5, 7)]; m.grid(B, AWNING, [[(x, z) for z in (0, 1, 2)] for x in np.linspace(0, 3, 7)], True)
    m.box((0, .75, .85), (3.1, .8, .07), WOOD); m.box((0, .1, 1.15), (3.0, .6, .06), WOOD); m.box((0, 1.1, .45), (3.1, .05, .8), WOOD)
    for k in range(34):
        x, y, z = g.uniform(-1.4, 1.4), g.choice((.55, .75, .95, .1, -.05)), 0; z = .89 if y > .4 else 1.18; r = g.uniform(.05, .13)
        if g.random() < .6: m.lathe([(0, 0), (r*.7, r*.25), (r, r), (r*.7, r*1.7), (0, r*2)], 9, GOODS, c=(x, y, z))
        else: m.box((x, y, z+r), (r*2, r*1.6, r*2), GOODS, rz(g.uniform(0, 1)))
    for x in (-.9, .2, 1.05): paper_ball(m, (x, .9, 2.05), .19)
    for k in range(3): s = g.uniform(.35, .55); m.box((g.uniform(-1.6, 1.6), 1.7, s/2), (s, s, s), WOOD, rz(g.uniform(0, 1))); m.lathe([(0, s), (s*.35, s+.1), (0, s+.2)], 8, GOODS, c=(g.uniform(-1.6, 1.6), 1.7, 0))
    return m.mesh(name, mats)
def pool_ring(name, mats, r0=11.8, r1=16.2):
    """stone kerbs of the round mirror pool; flat disc coordinates, bent onto the ball by the caller"""
    m = MB()
    for r in (r0, r1): m.lathe([(r-.35, -.6), (r-.35, .42), (r-.25, .52), (r+.25, .52), (r+.35, .42), (r+.35, -.6)], 160, 3, smooth=False)
    return m
