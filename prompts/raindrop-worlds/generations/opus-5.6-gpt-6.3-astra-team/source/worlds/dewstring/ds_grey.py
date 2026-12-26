"""grey-box planets: right sizes, big shapes, real colours. Replaced one by one by ds_planet_*.py"""
from ds_beads import *
def flat(name, col, rough=.7, emit=0.):
    m = bpy.data.materials.get(name)
    if m: return m
    m, nt = new_mat(name); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": c4(col), "Roughness": rough}); b.inputs["Emission Color"].default_value = c4(col); b.inputs["Emission Strength"].default_value = emit; finish(nt, b); return m
def fib(n, seed=0, z0=-1.):
    k = np.arange(n)+.5; z = 1-2*k/n; a = pi*(1+5**.5)*k+seed; r = np.sqrt(1-z*z); return np.stack([r*np.cos(a), r*np.sin(a), z], 1)
def stand(n, yaw):
    n = unit(n); a = A([0, 1., 0]) if abs(n[1]) < .9 else A([1., 0, 0]); x = unit(np.cross(a, n)); y = np.cross(n, x); return np.stack([x*cos(yaw)+y*sin(yaw), -x*sin(yaw)+y*cos(yaw), n], 1)
CUBE = A([(x, y, z) for z in (0, 1) for y in (-.5, .5) for x in (-.5, .5)], float); CF = A([(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)])
def house(J, M, w, d, h, rh, wall, roof, win):
    J.add((CUBE*A([w, d, h+1.2])-A([0, 0, 1.2])) @ M[:, :3].T+M[:, 3], CF, wall)
    e = .25; V = A([(-w/2-e, -d/2-e, h), (w/2+e, -d/2-e, h), (-w/2-e, d/2+e, h), (w/2+e, d/2+e, h), (0, -d/2-e, h+rh), (0, d/2+e, h+rh)]); J.add(V @ M[:, :3].T+M[:, 3], A([(0, 2, 5, 4), (1, 4, 5, 3), (0, 1, 3, 2)]), roof); J.add(V @ M[:, :3].T+M[:, 3], A([(0, 4, 1), (2, 3, 5)]), wall)
    for sx in (-1, 1):
        for y in np.arange(-d/2+.5, d/2-.3, .9): J.add((CUBE*A([.06, .4, .55])+A([sx*(w/2+.02), y, h*.45])) @ M[:, :3].T+M[:, 3], CF, win)
def planet(i, c, ground, wall, roof, win, tree, seed, trees=60, houses=70, tree_h=(1.5, 3.), cone=False):
    J = Join(); rnd = np.random.default_rng(seed); V, F = ico(5); J.add(V*9., F, 0); S, SF = ico(2); K, KF = uvs(10, 3)
    for n in fib(houses, seed):
        M = np.zeros((3, 4)); M[:, :3] = stand(n+rnd.normal(0, .05, 3), rnd.uniform(0, 6.3)); M[:, 3] = M[:, 2]*8.9; house(J, M, rnd.uniform(1.3, 2), rnd.uniform(1.6, 2.6), rnd.uniform(1.2, 2.2), rnd.uniform(.8, 1.3), 1, 2, 3)
    for n in fib(trees, seed+9):
        n = unit(n+rnd.normal(0, .1, 3)); h = rnd.uniform(*tree_h); M = stand(n, 0)
        if cone: a = np.linspace(0, 2*pi, 9)[:-1]; V = np.concatenate([np.stack([np.cos(a)*h*.35, np.sin(a)*h*.35, 0*a], 1), [[0, 0, h*1.5]]]); J.add(V @ M.T+M[:, 2]*9, A([(k, (k+1) % 8, 8) for k in range(8)]), 4)
        else: J.add(S*h*.5 @ M.T+M[:, 2]*(9+h*.8), SF, 4)
    return J
def place(o, i): o.matrix_world = Matrix.Translation(P.C[i].tolist()) @ Matrix(frame_of(i).tolist()).to_4x4()
GREY = {
 "cherry":   dict(g=(.35, .45, .30), w=(.80, .72, .62), r=(.45, .07, .05), win=(1, .6, .3), t=(1., .30, .50), sky=((.10, .42, .50), (.02, .13, .20)), sun=((1, .93, .85), 6.5, (.55, -.5, .7)), halo=(.4, 1.0, .9)),
 "lagoon":   dict(g=(.03, .55, .52), w=(.85, .70, .48), r=(.55, .36, .14), win=(.2, .1, .05), t=(.12, .42, .06), sky=((.30, .72, 1.1), (.02, .16, .62)), sun=((1, .95, .85), 8, (-.5, -.4, .75)), halo=(1.2, .7, .3)),
 "autumn":   dict(g=(.20, .09, .04), w=(.55, .36, .22), r=(.10, .06, .06), win=(1, .5, .15), t=(.95, .16, .02), sky=((1.3, .30, .04), (.22, .015, .02)), sun=((1, .55, .22), 4, (.6, .6, .35)), halo=(.6, .8, 1.)),
 "arctic":   dict(g=(.80, .86, .95), w=(.30, .14, .08), r=(.85, .9, 1.), win=(1, .55, .2), t=(.55, .70, .75), sky=((.02, .26, .16), (.004, .010, .035)), sun=((.55, .8, 1), 1.6, (-.4, -.6, .6)), halo=(.6, .2, 1.)),
 "mushroom": dict(g=(.03, .02, .06), w=(.14, .08, .20), r=(.35, .03, .55), win=(1, .5, .9), t=(.10, .75, .95), sky=((.16, .02, .30), (.008, .003, .03)), sun=((.7, .4, 1), .6, (.4, -.6, .6)), halo=(1., .7, .3)),
 "desert":   dict(g=(.80, .50, .24), w=(.72, .46, .26), r=(.80, .55, .32), win=(.1, .05, .03), t=(.10, .28, .08), sky=((.85, .55, .36), (.10, .22, .34)), sun=((1, .82, .6), 6, (-.75, .1, .4)), halo=(.2, .25, .5))}
def hero(name, i, c):
    J = Join(); S, SF = ico(3); add = lambda V, F, m: J.add(V, F, m); G = GREY[name]; mats = [flat("G_%s_a" % name, G["t"], .6, 1.2 if name in ("autumn", "mushroom") else 0), flat("G_%s_b" % name, G["w"]), flat("G_%s_c" % name, G["r"])]
    if name == "cherry":
        V, F, _ = tube(A([(-3.2, 1, 8.5), (-3, 1.2, 11), (-2.2, 1.6, 13.5), (-1, 2, 16)]), [1., .8, .6, .4], 8); add(V, F, 1); rnd = np.random.default_rng(1)
        for k in range(60):
            r_ = rnd.uniform(.7, 1.5); q = A([-1.5, 2, 16.2])+rnd.normal(0, 1, 3)*A([3.6, 2.8, 1.6])
            if np.hypot(q[0], q[2]-16.4) > r_+1.1: add(S*r_+q, SF, 0)
        for k in range(5): add(CUBE*A([4.4-k*.7, 4.4-k*.7, .35])+A([6.0, -1.0, 9+k*2.0]), CF, 2); add(CUBE*A([2.8-k*.4, 2.8-k*.4, 1.7])+A([6.0, -1., 9.3+k*2.]), CF, 1)
    if name == "lagoon":
        for k in range(9): a = k*.7; V, F, _ = tube(A([(cos(a)*3, sin(a)*3-1, 8.8), (cos(a)*3.8, sin(a)*3.8-1, 11.2), (cos(a)*5, sin(a)*5-1, 13)]), [.25, .2, .15], 6); add(V, F, 1); add(S*A([1.7, 1.7, .5])+A([cos(a)*5, sin(a)*5-1, 13]), SF, 0)
    if name == "autumn":
        rnd = np.random.default_rng(2)
        for n in fib(170, 3): add(S[:, :]*A([.38, .38, .5])+n*rnd.uniform(14, 25), SF, 0)
    if name == "arctic":
        for k in range(11): a = k*.57+.3; b = A([cos(a)*5.2, sin(a)*5.2, 0])*(1+.2*(k % 3)); h = 5+4*((k*7) % 5)/5; n = unit(b+A([0, 0, 7.])); V, F, _ = tube(A([n*8.5, n*(8.5+h)]), [.9, .02], 6); add(V, F, 2)
    if name == "mushroom":
        for k, (x, y, h, r) in enumerate([(-4.2, 0, 9, 4.2), (4.6, 2.5, 7, 3.4), (1.5, -6, 5, 2.6), (-6, -5, 6, 3.), (6, -4, 6, 2.6)]):
            n = unit(A([x, y, 8.])); V, F, _ = tube(A([n*8.5, n*(8.5+h)]), [.8, .5], 10); add(V, F, 1); M = stand(n, 0); q = S*A([r, r, r*.55]); q = q[:, :]; q[:, 2] = np.maximum(q[:, 2], -.1*r); add(q @ M.T+n*(8.5+h), SF, 0)
    if name == "desert":
        V, F = ico(5); add(V*8.5+A([-13.5, 9, 14.5]), F, 1)
        a = np.linspace(0, pi, 24); V, F, _ = tube(np.stack([np.cos(a)*6.2, 0*a+4.5, 8.3+np.sin(a)*13.4], 1), 1.1, 8); add(V, F, 2)
    return J.make("DS_G_hero_%s" % name, mats, True, col=c)
def sky_grey(name):
    lo, hi = GREY[name]["sky"]
    def f(nt, n, fr):
        z = dot(nt, n, (0, .35, .94))
        return ramp(nt, z*.5+.5, [(0, tuple(.5*x for x in hi)), (.35, lo), (.62, lo), (1, hi)])
    return f
def build(i, name, c):
    G = GREY[name]; ms = [flat("G_%s_%s" % (name, k), G[k], .35 if (name, k) == ("lagoon", "g") else .7, dict(win=3.).get(k, 1.5 if (name, k) == ("mushroom", "t") else 0)) for k in ("g", "w", "r", "win", "t")]
    J = planet(i, c, *range(5), seed=i+1, cone=name in ("arctic",), trees=dict(desert=10, lagoon=26).get(name, 60), houses=dict(lagoon=26, mushroom=34).get(name, 60)); o = J.make("DS_G_planet_%s" % name, ms, False, col=c); place(o, i); h = hero(name, i, c); place(h, i)
