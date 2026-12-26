"""DEWSTRING far things: spider, pond, forest edge, small beads"""
from ds_grey import *
def bez(p0, p1, p2, p3, n): t = np.linspace(0, 1, n)[:, None]; return p0*(1-t)**3+3*p1*t*(1-t)**2+3*p2*t*t*(1-t)+p3*t**3
def spider_grey(c):
    m = flat("G_spider", (.05, .025, .02), .45); S, SF = ico(4); K = 1.7; J = Join()
    J.add(S*A([13, 11, 18])*K+A([0, -4, 17])*K, SF); J.add(S*A([8.5, 7, 9.5])*K+A([0, -5, -7])*K, SF); body = J.make("DS_spider", [m], True, col=c); legs = []
    for sx in (-1, 1):
        for a, L in ((-62, 74), (-28, 58), (22, 52), (58, 70)):
            d = A([sx*cos(radians(a)), 0, sin(radians(a))]); p0 = (d*6+A([0, -6, -8]))*K; e = (d*L+A([0, 2, -6]))*K; X = bez(0*p0, d*L*.25*K+A([0, -22, 0])*K, d*L*.55*K+A([0, -22, 0])*K, e-p0, 18)
            J = Join(); V, F, u = tube(X, np.interp(np.arange(18), [0, 6, 7, 12, 17], [2., 2.2, 1.7, 1.4, .5])*K, 8); J.add(V, F); o = J.make("DS_leg_%d_%d" % (sx, a), [m], True, col=c); o.location = p0; legs.append(o)
            if (sx, a) == (1, -62):                                            # this leg lifts, waits and hits the thread
                o.rotation_mode = "AXIS_ANGLE"; ax = unit(np.cross(d, A([0, -1., 0])))
                for f, r in ((900, 0), (909, 10), (917, 46), (922, 50), (925, -3), (927, 2), (931, 12), (940, 30)): o.rotation_axis_angle = (radians(r), *ax); o.keyframe_insert("rotation_axis_angle", frame=f)
    return body
def pond(c):
    """still water with wind ripples in real metres: calm at the sides, livelier under the sun, so its reflection breaks into gold flashes"""
    m, nt = new_mat("DS_pond"); tc = node(nt, "ShaderNodeNewGeometry").outputs["Position"]; f = fval(nt); x, y, z = xyz(nt, tc); r = (x*x+y*y).sqrt(); az = math.atan2(SUN[0], SUN[1]); cr = (x*cos(az)-y*sin(az))/(r+400.); wedge = (cr*cr*-34.).exp()
    q = lambda sx, sy, vx, vy, vt, d, ro: noise(nt, vec(nt, x*sx+f*vx, y*sy+f*vy, f*vt), 1., d, ro)
    gust = noise(nt, vec(nt, x*.0011, y*.0028+f*.004, 0.), 1., 3); amp = wedge*(gust.step(.30, .60)*.55+.60)+gust.step(.50, .70)*.16+.05
    h = (q(.0105, .026, .010, .016, .020, 2, .5)*10.+q(.026, .062, -.018, .03, .045, 2, .5)*6.4+q(.07, .15, .03, -.04, .08, 1, .5)*1.9)*amp; b = node(nt, "ShaderNodeBump", {"Distance": 1., "Strength": 1.}); put(nt, h, b.inputs["Height"])
    g = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": (.014, .012, .018, 1), "Roughness": .02, "IOR": 1.33}); nt.links.new(b.outputs[0], g.inputs["Normal"]); gl = node(nt, "ShaderNodeBsdfAnisotropic", {"Color": (.92, .80, .84, 1), "Roughness": 0}); nt.links.new(b.outputs[0], gl.inputs["Normal"])
    fo = r.step(1900., 5200.)*(noise(nt, vec(nt, x*.0009, y*.0024, f*.004), 1., 4, .6).step(.34, .64)*.55+.18); gg = ((1-(x*sin(az)+y*cos(az))/r.max(1.))*-9.).exp(); em = node(nt, "ShaderNodeEmission", {0: mix(nt, gg, (.56, .20, .25), (1.35, .56, .44)), 1: 1.}); sh = mixs(nt, fo, mixs(nt, .42, g, gl), em)
    # gold flashes: a facet lights up only where a small tilt of the water really throws the sun at the lens (half vector), and only for a few frames
    I = node(nt, "ShaderNodeNewGeometry").outputs["Incoming"]; hz = xyz(nt, vm(nt, "NORMALIZE", vm(nt, "ADD", I, tuple(SUN))))[2]; tl2 = (1-hz*hz).max(0); prob = (tl2*(-1/.0125)).exp(); dist = out(node(nt, "ShaderNodeLightPath"), "Ray Length"); sm = 0
    for sx, sy, lo, hi, sd in ((30., 52., 1500., 2100., 0.), (15., 24., 700., 1000., 7.), (8., 13., 200., 300., 3.)):
        vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": vec(nt, x*(1/sx)+sd, y*(1/sy)+(x*.021+sd).sin()*.35, sd), "Scale": 1., "Randomness": .9}); c1, c2, c3 = xyz(nt, vo.outputs["Color"]); fl = (f*(c2*.35+.38)+c1*40.).sin().step(.35, .80); ok = (prob*.95-c3).step(0., .05); bell = dist.step(lo, hi)*(1-dist.step(hi*1.9, hi*2.6) if hi < 2000 else 1); sm = (1-out(vo, "Distance").step(.13, .25))*fl*ok*bell+sm
    ge = node(nt, "ShaderNodeEmission", {0: (1., .44, .105, 1)}); put(nt, sm*8.5, ge.inputs[1]); ad = node(nt, "ShaderNodeAddShader"); nt.links.new(sh, ad.inputs[0]) if not hasattr(sh, "outputs") else nt.links.new(sh.outputs[0], ad.inputs[0]); nt.links.new(ge.outputs[0], ad.inputs[1]); finish(nt, ad)
    Z = P.POND; return mesh("DS_pond", A([(-40000, -40000, Z), (40000, -40000, Z), (40000, 40000, Z), (-40000, 40000, Z)]), A([(0, 1, 2, 3)]), [m], col=c)
def forest_grey(c):
    rnd = np.random.default_rng(4); J = Join()
    for r, h, k, m in ((5200, 520, 260, 0), (8200, 900, 300, 1), (13000, 1500, 320, 2)):
        for a in np.linspace(0, 2*pi, k, endpoint=False):
            a += rnd.uniform(-.01, .01); b = A([sin(a)*r, cos(a)*r, P.POND]); t = A([cos(a), -sin(a), 0]); hh = h*rnd.uniform(.5, 1.2); w = hh*.24; J.add(A([b-t*w, b+t*w, b+A([0, 0, hh])]), A([(0, 1, 2)]), m)
            w = r*.02; J.add(A([b-t*w, b+t*w, b+t*w+A([0, 0, h*.42]), b-t*w+A([0, 0, h*.42])]), A([(0, 1, 2, 3)]), m)
    ms = [flat("G_f%d" % k, x, 1., 1.) for k, x in enumerate([(.050, .018, .035), (.16, .055, .08), (.42, .15, .16)])]; return J.make("DS_forest", ms, col=c)
def mini_types(c, mats):
    """six little dew beads with a low-poly planet each"""
    top = coll("DS_mini", c); V, F = ico(4); D, DF = ico(3)
    for i, b in enumerate(P.BEADS):
        k = coll("DS_mini_%d_%s" % (i, b["name"]), top); G = GREY[b["name"]]; mesh("DS_mskin_%d" % i, V, F, [mats["water"]], True, col=k)
        ms = [flat("G_%s_%s" % (b["name"], q), G[q], .7, 3. if q == "win" else 0) for q in ("g", "w", "r", "win", "t")]; J = planet(i, k, *range(5), seed=20+i, cone=b["name"] == "arctic", trees=22, houses=24); o = J.make("DS_mplanet_%d" % i, ms, False, col=k); o.scale = (1/P.R,)*3
        m, nt = new_mat("DS_mdome_%d" % i); tc = node(nt, "ShaderNodeTexCoord").outputs["Object"]; n = vm(nt, "NORMALIZE", tc); _, _, z = xyz(nt, n); lo, hi = G["sky"]; em = node(nt, "ShaderNodeEmission", {0: ramp(nt, z*.5+.5, [(0, tuple(.4*x for x in hi)), (.45, lo), (1, hi)]), 1: 1.})
        geo = node(nt, "ShaderNodeNewGeometry"); lp = node(nt, "ShaderNodeLightPath"); tr = node(nt, "ShaderNodeBsdfTransparent"); finish(nt, mixs(nt, out(geo, "Backfacing")*(1-out(lp, "Is Shadow Ray"))*.82, tr, em)); mesh("DS_mdome_%d" % i, D*.93, DF, [m], True, col=k)
    return top

def rain_off(c, mats):
    """dew shaken off the whole web by the pluck: falls with the last drop, so it seems to float round the lens"""
    rnd = np.random.default_rng(8); n = 2600; V, F = ico(3); src = coll("DS_dropsrc", c); mesh("DS_dropball", V, F, [mats["water"]], True, col=src); src.hide_render = True
    p = P.C7+rnd.normal(0, 1, (n, 3))*A([75, 75, 60])+A([0, -25, 25]); me = bpy.data.meshes.new("DS_shaken"); me.vertices.add(n); me.vertices.foreach_set("co", p.astype(np.float32).ravel())
    for k, a in dict(t0=P.LETGO+rnd.uniform(-5, 5, n), r=np.clip(rnd.lognormal(-.6, .55, n), .12, 2.4), g=rnd.uniform(.26, .34, n)).items(): me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", a.astype(np.float32))
    o = bpy.data.objects.new("DS_shaken", me); c.objects.link(o); g, gi, go = geo_tree("DS_shaken"); t = (frame_value(g)-attr(g, "t0")).max(0)
    st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, vec(g, 0., 0., t*t*attr(g, "g")*-1), st.inputs["Offset"]); mp = node(g, "GeometryNodeMeshToPoints"); g.links.new(st.outputs[0], mp.inputs[0])
    ci = node(g, "GeometryNodeCollectionInfo", {"Separate Children": True, "Reset Children": True}); ci.inputs["Collection"].default_value = src; ip = node(g, "GeometryNodeInstanceOnPoints"); g.links.new(mp.outputs["Points"], ip.inputs["Points"]); g.links.new(ci.outputs[0], ip.inputs["Instance"])
    r = attr(g, "r")*t.step(0, 3); w = (frame_value(g)*.9+attr(g, "t0")*7).sin()*.10; put(g, vec(g, r*(1-w), r*(1-w), r*(1+w)), ip.inputs["Scale"]); g.links.new(ip.outputs[0], go.inputs[0]); o.modifiers.new("fall", "NODES").node_group = g; return o
