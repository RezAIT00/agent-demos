f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('SAYA = dict(p=(.10, .215, .06), d=(-.84, .36, -.33), e=(-.30, 0, .92))','SAYA = dict(p=(.12, .235, .125), d=(-.86, .40, -.27), e=(-.25, .1, .95))')
sub('def elbow_pole(','''def do_clear(D, w):
    """metres from point w (pose space) to the outside of the cuirass / skirt top (elliptic fit to the published part)"""
    m = 9.
    for b, za, zb, rx, yf, yb in (("spine", 1.0, 1.24, .195, .185, .14), ("chest", 1.22, 1.45, .195, .185, .145), ("pelvis", .72, 1.05, .215, .20, .17)):
        q = D[b].inverted() @ w
        if za - .03 < q.z < zb + .03: m = min(m, (math.sqrt((q.x / rx) ** 2 + (q.y / (yf if q.y < 0 else yb)) ** 2) - 1) * .19)
    return m
def elbow_pole(''')
a=s.index('        for x, k in ((E, 1), ((E + W2) / 2, 1)):'); b=s.index('        return c\n',a)
s=s[:a]+'        for x in (E, (E + W2) / 2, E * .2 + W2 * .8): c += (max(0, .058 - do_clear(D, x)) * 40) ** 2\n'+s[b:]
# real-mesh settling
sub('# ------------------------------------------------------------------ motion per shot','''def _wm(o, dg, n=None):
    e = o.evaluated_get(dg); m = e.data; k = len(m.vertices); a = np.empty(k * 3, np.float32); m.vertices.foreach_get("co", a); a = a.reshape(-1, 3); M = np.array(o.matrix_world); return a @ M[:3, :3].T + M[:3, 3], m
def _bvh(obs, dg):
    from mathutils.bvhtree import BVHTree
    V_, T_, k = [], [], 0
    for o in obs:
        a, m = _wm(o, dg); m.calc_loop_triangles(); t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", t); V_.append(a); T_.append(t.reshape(-1, 3) + k); k += len(a)
    return BVHTree.FromPolygons(np.concatenate(V_).tolist(), np.concatenate(T_).tolist()) if V_ else None
def _deep(bvh, pts, reach=.03):
    d = 9.
    for p in pts:
        h = bvh.find_nearest(p, reach)
        if h[0] is not None: d = min(d, (Vector(p) - h[0]).dot(h[1]))
    return d
def settle(c, rig):
    """after hang(): lay skirt panels on the real thigh aprons, slide the neck guard up where it hits the back or shoulders. Stored on the objects, re-used in animation."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); by = lambda *k: [o for o in c.objects if o.type == 'MESH' and not o.hide_render and any(x in o.name for x in k)]
    hb = _bvh(by("haidate"), dg); rng = np.random.default_rng(5)
    if hb:
        for o in by("kusazuri"):
            pv = Vector(o["pivot"]); base = o.matrix_basis.copy(); ax = Vector(o["hang_axis"]); a, _ = _wm(o, dg); i = rng.choice(len(a), 260); loc = [(o.matrix_world.inverted() @ Vector(a[j])) for j in i]; P0 = o.matrix_world @ base.inverted(); best = None
            for k in range(26, -1, -1):
                th = math.radians(k * 2); M = P0 @ Matrix.Translation(pv) @ Matrix.Rotation(th, 4, ax) @ Matrix.Translation(-pv) @ base
                if _deep(hb, [M @ q for q in loc if (base @ q - pv).length > .07]) < .004: break
                best = th
            o["hang_off"] = best if best is not None else math.radians(52); o.matrix_basis = Matrix.Translation(pv) @ Matrix.Rotation(o["hang_off"], 4, ax) @ Matrix.Translation(-pv) @ base
    lm = sorted(by("_lame"), key=lambda o: o.name); lm = [o for o in lm if o.get("part") == "KABUTO"]; body_ = by("_do", "_straps", "sode", "robe"); body_ = [o for o in body_ if "lacing" not in o.name and "cords" not in o.name]
    if lm and body_:
        cb = _bvh(body_, dg); S_ = {}
        for o in lm: a, _ = _wm(o, dg); S_[o] = [o.matrix_world.inverted() @ Vector(a[j]) for j in rng.choice(len(a), 300)]
        n = len(lm); done = None
        def fit(o, i, h, t):
            pv = Vector(o["pivot"]); f = (i + 1) / n; return Matrix.Translation((0, 0, h * f)) @ Matrix.Translation(pv) @ Matrix.Rotation(math.radians(t) * f, 4, 'X') @ Matrix.Translation(-pv)
        best = (9e9, 0, 0)
        for h in (0, .015, .03, .045, .06):
            for t in (0, 5, 10, 15, 20):
                pen = 0
                for i, o in list(enumerate(lm))[-3:]:
                    M = o.matrix_world @ o.matrix_basis.inverted() @ fit(o, i, h, t) @ o.matrix_basis; pen += max(0, .003 - _deep(cb, [M @ q for q in S_[o]], .05))
                sc = pen * 100 + h * 12 + t * .02
                if sc < best[0]: best = (sc, h, t, pen)
        for i, o in enumerate(lm): o.matrix_basis = fit(o, i, best[1], best[2]) @ o.matrix_basis
        print("POSE: neck guard up %.0f mm, tilt %d deg, left-over %.1f mm" % (best[1] * 1000, best[2], best[3] * 1000))
    bpy.context.view_layer.update()

# ------------------------------------------------------------------ motion per shot''')
sub('            if sway: t0 += sway(o, k)','            o["hang_axis"] = [float(x) for x in ax]\n            t0 += o.get("hang_off", 0.) * 1.0\n            if sway: t0 += sway(o, k)')
sub('cloth_rig(c, key, rig, D); body(*BODYARGS);','settle(c, rig); cloth_rig(c, key, rig, D); body(*BODYARGS);')
sub('pad = .034 if "kusazuri" in k.lower() else 0 ','pad = 0 ')
open(f,'w').write(s)
g='work/POSE/opt4.py'; open(g,'w').write('''import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, random
random.seed(int(args()[0]))
W=S.place_matrix
def ev(p):
    r=[]; D=S.solve(p,r); f=lambda k,l:float(re.search(k+r' ([\\d.]+)',l).group(1)); b=[(f('reach',l),f('gap',l),f('wrist-bend',l)) for l in r[:2]]
    cg=min(S.do_clear(D,D['sword']@Vector((0,.02,-.02-.03*i))) for i in range(9)); cw=min(S.do_clear(D,D['hand.'+s]@S.J['hand.'+s][0]) for s in 'RL'); ce=min(S.do_clear(D,D['forearm.'+s]@S.J['forearm.'+s][0]) for s in 'RL')
    return D,b,cg,cw,ce
res=[]
if args()[1]=='clash':
  for it in range(1500):
    c=dict(p=(0,0,1.42),n=(1,random.uniform(.45,.95),0),spread=random.uniform(37,46),along=random.uniform(.34,.44)); y=random.uniform(0,.09); cy=random.uniform(-22,6); sp=random.uniform(2,14); pz=random.uniform(.66,.72); pp=random.uniform(8,22); cp=random.uniform(0,10); sep=random.uniform(.255,.285); tot=0; info=[]
    for k,sg in (('A_CLASH',1),('B_CLASH',-1)):
        p=S.copy.deepcopy(S.POSES[k]); p['contact']=c; p['chest']=(cy,cp,p['chest'][2]); p['spine']=(p['spine'][0],sp,0); p['pelvis']=(0,0,pz); p['pelvis_r']=(p['pelvis_r'][0],pp,0)
        D=S.solve(p); e=W(p)@D['head']@Vector((0,-.13,1.635)); p['place']=(p['place'][0]-sep*sg-e.x,y*sg,p['place'][2]); D,b,cg,cw,ce=ev(p); e=W(p)@D['head']@Vector((0,-.13,1.635))
        tot+=sum(max(0,q[2]-15)**2/250 for q in b)+60*(b[0][1]+b[1][1])+((1.32-e.z)/.02)**2*.4+max(0,.05-cg)*250+max(0,.055-cw)*250+max(0,.05-ce)*200+max(0,20-pp-sp-cp)*.1; info.append((k,[round(v) for q in b for v in (q[0]*100,q[2])],'clr',[round(x*100,1) for x in (cg,cw,ce)],[round(v,2) for v in e],[round(v,3) for v in p['place'][:2]]))
    tot+=(sep-.255)*40+max(0,42-c['spread'])*.15
    res.append((round(tot,2),{a:(tuple(round(v,3) for v in b) if isinstance(b,tuple) else round(b,3)) for a,b in c.items()},dict(cy=round(cy,1),cp=round(cp,1),sp=round(sp,1),pz=round(pz,3),pp=round(pp,1)),info))
else:
  for k in ('A_STANCE','B_STANCE','A_AFTER','B_AFTER'):
    D,b,cg,cw,ce=ev(S.POSES[k]); print('OPT',k,b,'clear grip/wrist/elbow',[round(x*100,1) for x in (cg,cw,ce)])
res.sort(key=lambda r:r[0]); [print('OPT',r) for r in res[:4]]
''')
