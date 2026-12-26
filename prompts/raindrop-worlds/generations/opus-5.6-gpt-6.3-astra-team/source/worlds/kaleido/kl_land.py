"""KALEIDO skyline: domes, onion towers, clock, mountains. Z up, base at z = 0, front toward -Y."""
import bpy, random, math
import numpy as np
from math import *
from kl_util import *
# material slots: 0 pale stone, 1 glazed dome, 2 gold, 3 lit window, 4 dark stone
def arch_win(b, w, h, M, m=3, frame=.12):
    """arched window: glowing pane set back inside a real stone frame. Local: x across, z up, looks toward -Y"""
    n = 10; P = [(-w/2, 0), (w/2, 0)]+[(w/2*cos(a), h-w/2+w/2*sin(a)) for a in np.linspace(0, pi, n)]
    b.add([(x, .10, z) for x, z in P], [tuple(range(len(P)))], m, M); Q = [(x*(1+2*frame/w), z*(1+frame/h)-.02) for x, z in P]; k = len(P)
    b.add([(x, -.16, z) for x, z in P]+[(x, -.16, z) for x, z in Q]+[(x, .12, z) for x, z in P], [(i, (i+1) % k, k+(i+1) % k, k+i) for i in range(k)]+[(i, 2*k+i, 2*k+(i+1) % k, (i+1) % k) for i in range(k)], 0, M)
    b.box(-.03, .03, -.02, .08, 0, h, 2, M)
def ring_of(b, n, r, z, f, a0=0.):
    for i in range(n): a = 2*pi*(i+a0)/n; M = Mrot("z", a, (r*sin(a), -r*cos(a), z)); f(M)
def dome(name, mats, R=11., H=20., seed=0, ribs=16):
    """cathedral dome: square body with a pillared front, two rows of lit windows, drum with columns, ribbed glazed dome, gold lantern"""
    b = B(); W = R*1.30; b.box(-W, W, -W, W, -2, H*.62, 0)
    for z in (H*.30, H*.60): b.box(-W-.35, W+.35, -W-.35, W+.35, z, z+.5, 0)
    for q in range(4):
        for i in range(7):
            x = (i-3)*W*2/7.6; c, s = cos(q*pi/2), sin(q*pi/2); M = Mrot("z", q*pi/2, (x*c+W*s+.02*s, x*s-W*c-.02*c, 0))
            for z, h in ((1.2, H*.24), (H*.345, H*.20)): M2 = M.copy(); M2[2, 3] = z; arch_win(b, W*.16, h, M2)
    for sx in (-1, 1):          # corner turrets
        for sy in (-1, 1): b.lathe([(1.7, 0), (1.7, H*.78), (2.1, H*.80), (2.1, H*.84), (1.5, H*.86)], 12, 0, Mrot("z", 0, (sx*W, sy*W, 0))); b.lathe([(1.6, H*.86), (1.75, H*.93), (1.3, H*1.02), (.45, H*1.10), (.12, H*1.22), (.001, H*1.30)], 14, 1, Mrot("z", 0, (sx*W, sy*W, 0)))
    z0 = H*.62; z1 = H*1.05; b.lathe([(R*1.08, z0), (R*1.08, z0+1.), (R*.90, z0+1.), (R*.90, z1), (R*1.10, z1), (R*1.12, z1+.7), (R*1.0, z1+.8)], 48, 0)
    ring_of(b, 24, R*1.0, z0+1., lambda M: b.lathe([(.36, 0), (.30, .3), (.27, z1-z0-1.4), (.42, z1-z0-1.)], 8, 0, M)); ring_of(b, 24, R*.905, z0+1.6, lambda M: arch_win(b, R*.13, z1-z0-2.4, M), .5)
    pr = [(R*1.0*cos(t)**.92, z1+.8+R*1.18*sin(t)) for t in np.linspace(0, 1.40, 22)]; b.lathe(pr, 64, 1)
    for k in range(ribs): a = 2*pi*k/ribs; b.tube([(r*1.012*cos(a), r*1.012*sin(a), z) for r, z in pr], .20, 6, 2)
    zt = pr[-1][1]; rt = pr[-1][0]; b.lathe([(rt*1.5, zt-.2), (rt*1.5, zt+.35), (rt, zt+.4)], 24, 2); ring_of(b, 8, rt*1.05, zt+.3, lambda M: b.lathe([(.2, 0), (.2, 3.)], 6, 0, M)); b.lathe([(rt*.75, zt+.3), (rt*.75, zt+3.2)], 16, 3)
    b.lathe([(rt*1.4, zt+3.2), (rt*1.4, zt+3.6), (rt*1.05, zt+4.4), (rt*.35, zt+5.4), (.12, zt+6.2), (.12, zt+8.), (.001, zt+8.2)], 20, 2); return b.mesh(name, mats)
def onion(name, mats, R=3.2, H=34., n=12):
    """slender tower with balconies and an onion dome"""
    b = B(); b.lathe([(R*1.25, -2), (R*1.25, H*.10), (R, H*.12), (R*.94, H*.44), (R*1.3, H*.47), (R*1.3, H*.50), (R*.86, H*.505), (R*.80, H*.74), (R*1.16, H*.765), (R*1.16, H*.79), (R*.7, H*.795)], 24, 0)
    for z, r, h in ((.16, 1.0, .10), (.31, .975, .10), (.545, .86, .13)): ring_of(b, 8, R*r, H*z, lambda M: arch_win(b, R*.34, H*h, M))
    for z, r in ((.505, 1.24), (.795, 1.1)):
        ring_of(b, 24, R*r, H*z, lambda M: b.lathe([(.05, 0), (.05, .9)], 5, 2, M)); b.tube([(R*r*cos(a), R*r*sin(a), H*z+.95) for a in np.linspace(0, 2*pi, 33)[:-1]], .08, 5, 2, closed=True)
    ring_of(b, 8, R*.62, H*.795, lambda M: b.lathe([(.16, 0), (.16, H*.055)], 6, 0, M)); b.lathe([(R*.45, H*.795), (R*.45, H*.85)], 12, 3); z = H*.85; pr = [(.82, 0), (.86, .02), (1.02, .30), (1.10, .62), (1.02, 1.0), (.74, 1.42), (.40, 1.78), (.17, 2.15), (.06, 2.6)]; b.lathe([(R*r, z+R*q) for r, q in pr], 32, 1)
    for k in range(n): a = 2*pi*k/n; b.tube([(R*r*1.015*cos(a), R*r*1.015*sin(a), z+R*q) for r, q in pr], .07, 5, 2)
    zt = z+R*2.6; b.lathe([(.10, zt-.3), (.10, zt+.6), (.42, zt+1.0), (.10, zt+1.4), (.08, zt+3.0), (.001, zt+3.3)], 10, 2); return b.mesh(name, mats)
def clock(name, mats, R=2.4):
    """tower clock toward -Y: amber glass between gold numerals. slots: 0 gold, 1 amber glass, 2 dark enamel"""
    b = B(); M = Mrot("x", pi/2)     # local xy plane -> xz, +z -> -Y
    b.lathe([(R*1.02, -.1), (R*1.14, .0), (R*1.16, .22), (R*1.06, .34), (R*.98, .22), (R*.97, .05)], 48, 0, M); b.lathe([(R*.97, .06), (R*.66, .07)], 48, 2, M); b.lathe([(R*.68, .07), (R*.66, .16), (R*.62, .16), (R*.60, .07)], 48, 0, M); b.lathe([(R*.61, .06), (.001, .06)], 48, 1, M)
    for k in range(12): a = 2*pi*k/12; c, s = cos(a), sin(a); w = R*(.055 if k % 3 else .10); b.add([(c*r-s*q, s*r+c*q, z) for z in (.07, .20) for r in (R*.72, R*.92) for q in (-w, w)], [(4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], 0, M)
    for k in range(6): a = 2*pi*k/6+pi/6; b.tube([(R*.10*cos(a), R*.10*sin(a), .12), (R*.60*cos(a), R*.60*sin(a), .12)], .05, 5, 0, M=M)
    for a, l, w in ((pi/2, .80, .09), (pi/2-2*pi/6, .55, .13)): c, s = cos(a), sin(a); b.add([(c*r-s*q, s*r+c*q, z) for z in (.24, .32) for r, q in ((-R*.12, -w*.6), (-R*.12, w*.6), (R*l*.7, w*1.5), (R*l, 0), (R*l*.7, -w*1.5))], [(5, 6, 7, 8, 9), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8), (4, 0, 5, 9)], 0, M)
    b.lathe([(.22, .2), (.2, .42), (.001, .46)], 14, 0, M); return b.mesh(name, mats)
def lamp_posts(name, mats, spots):
    """quay lamps in one mesh: 0 iron, 1 glowing glass, 2 gold. spots: (x, y, z, side)"""
    b = B(); L = B(); L.lathe([(.16, 0), (.10, .25), (.06, .5), (.055, 3.1), (.09, 3.15), (.05, 3.3)], 8, 0)
    for a in (-1, 1): L.tube([(0, 0, 3.0), (a*.35, 0, 3.35), (a*.62, 0, 3.25)], .035, 5, 0); L.lathe([(.10, 2.55), (.24, 2.75), (.26, 2.95), (.14, 3.2)], 8, 1, Mrot("z", 0, (a*.62, 0, 0))); L.lathe([(.29, 3.16), (.16, 3.32), (.03, 3.45)], 8, 2, Mrot("z", 0, (a*.62, 0, 0)))
    V = np.concatenate(L.V)
    for x, y, z, s in spots: b.V.append(V*1.25+np.array((x, y, z))); b.F += [tuple(i+b.n for i in f) for f in L.F]; b.M += L.M; b.n += len(V)
    return b.mesh(name, mats, True)
def ridge(name, mats, y, x0, x1, base, amp, seed, inner=60., nx=260, ny=26, depth=60.):
    """mountain chain across the view, open in the middle so the light comes through"""
    rn = np.random.default_rng(seed); X = np.linspace(x0, x1, nx); H = np.zeros(nx)
    for o in range(7): f = .010*2**o; p = rn.uniform(0, 6.28, 2); H += (1-np.abs(np.sin(X*f+p[0])+.35*np.sin(X*f*1.7+p[1]))/1.35)*.5**(o*.92)
    H = (H-H.min())/np.ptp(H); side = np.clip((np.abs(X)-inner*.55)/(inner*1.6), 0, 1); H = lerp(-46., 0., side**.5)+base+amp*(.14+.86*H**1.35)*(side*side*(3-2*side)); V = []
    jag = [np.interp(X, np.linspace(x0, x1, nx//2), rn.uniform(-1, 1, nx//2)) for _ in range(ny+1)]
    for j in range(ny+1): t = j/ny; V.append(np.stack([X+jag[j]*1.6*t, np.full(nx, y-depth*t)+jag[j]*2., (H+60)*(1-t)**1.25-60+jag[j]*amp*.055*sin(pi*t)], 1))
    b = B(); b.add(np.concatenate(V), [(j*nx+i, (j+1)*nx+i, (j+1)*nx+i+1, j*nx+i+1) for j in range(ny) for i in range(nx-1)], 0); return b.mesh(name, mats)
