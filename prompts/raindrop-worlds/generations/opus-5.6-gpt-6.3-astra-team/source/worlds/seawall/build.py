"""RAINDROP WORLDS / world 2 SEAWALL. Builds the scene headless and saves seawall.blend (dev: seawall_dev.blend).
blender -b -P build_dev.py -- [out.blend]"""
import os, sys, time
if sys.platform == "win32":
    import ctypes
    k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, r"{{FOLDER}}\shared")
import ramgate; ramgate.enter(heavy=False)
import bpy
from swlib import *
import cam as C, mats as M, whale_pose as WP
T0 = time.time()
def say(*a): print("[SW %.0fs]" % (time.time()-T0), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.name = "SW_scene"
S.render.fps = 30; S.frame_start, S.frame_end = F0, F1; S.render.resolution_x, S.render.resolution_y = 1080, 1350
RNG = np.random.default_rng(7); ALLF = np.arange(FP0-2, F1+3)
ROOT = coll("SW_world")

def controls():
    """SW_ctl.location = (splash clock s, sea bulge m, film seconds)"""
    o = obj("SW_ctl", None, ROOT); b = 26*np.exp(-((ALLF-549)/7.)**2)*(ALLF < 549)+26*np.exp(-((ALLF-549)/10.)**2)*(ALLF >= 549)
    key(o, "location", ALLF, np.stack([C.tau(ALLF), b, ALLF/30.], -1)); o2 = obj("SW_ctl2", None, ROOT); key(o2, "location", ALLF, np.stack([C.ship_s(ALLF), 0*ALLF, 0*ALLF], -1))
    o3 = obj("SW_ctl3", None, ROOT); a = pchip([496, 546, 560], [250., 14., 0.], ALLF); st = smooth(500, 522, ALLF)*(1-smooth(548, 553, ALLF)); key(o3, "location", ALLF, np.stack([C.W[2]-R+a*.70, C.W[1]+a*.71+18*np.sin(a/60.), st], -1))   # the whale under the surface: s, y, strength
    o4 = obj("SW_ctl4", None, ROOT); key(o4, "location", ALLF, np.stack([np.maximum(C.w2s(ALLF)-548, 0)/30.*1.5, 0*ALLF, 0*ALLF], -1)); o5 = obj("SW_ctl5", None, ROOT); key(o5, "location", ALLF, np.stack([C.tau_c(ALLF), ALLF, 0*ALLF], -1))      # y = film frame; return o

def camera():
    p, m = C.camera(); d = bpy.data.cameras.new("SW_cam"); d.sensor_width = 36; d.sensor_fit = "AUTO"; d.clip_start = .01; d.clip_end = 60000; o = obj("SW_cam", d, ROOT); S.camera = o; o.rotation_mode = "QUATERNION"
    q = [Matrix(a.tolist()).to_quaternion() for a in m]
    for i in range(1, len(q)):
        if q[i].dot(q[i-1]) < 0: q[i].negate()
    key(o, "location", C.FR, p); key(o, "rotation_quaternion", C.FR, [list(a) for a in q]); key(d, "lens", C.FR, C.LENS); return o

def world():
    import OpenImageIO as oiio
    src = DL+r"\ph\kloofendal_48d_partly_cloudy_puresky\kloofendal_48d_partly_cloudy_puresky_8k.exr"
    im = bpy.data.images.load(src); im.colorspace_settings.name = "Linear Rec.709"
    b = oiio.ImageBufAlgo.resize(oiio.ImageBuf(src), roi=oiio.ROI(0, 1024, 0, 512)); px = b.get_pixels(oiio.FLOAT)[..., :3]; i = np.unravel_index(px.sum(-1).argmax(), px.shape[:2]); el = 90-(i[0]+.5)/512*180; u = (i[1]+.5)/1024
    say("HDRI sun elevation %.1f u %.3f max %.0f" % (el, u, px.max()))
    w = bpy.data.worlds.new("SW_sky"); S.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); n = N(w.node_tree)
    az = 180-u*360  # image u -> azimuth from +X (Blender equirect: u=.5 is +Y? checked by render)
    tc = n("ShaderNodeTexCoord", out=None); mp = n("ShaderNodeMapping", tc.outputs["Generated"]); mpn = n.last; e = n("ShaderNodeTexEnvironment", mp, image=im)
    # Blender: u = -atan2(y, x)/(2pi)+.5 -> azimuth of the photo sun
    a = (.5-u)*360; mpn.inputs["Rotation"].default_value = (0, 0, math.radians(a-C.SUN_AZ))
    cl = n.v("MINIMUM", e, (24., 24., 24.)); zz = n("ShaderNodeSeparateXYZ", tc.outputs["Generated"], out=None).outputs[2]
    hs = n("ShaderNodeHueSaturation", out=None, Saturation=1.38, Value=.80); n.put(hs.inputs["Color"], cl); lum = n("ShaderNodeRGBToBW", cl); sky = n.mix(n.mr(lum, .55, 1.5), n.mix(1., hs.outputs[0], (.62, .86, 1.10, 1), "MULTIPLY"), cl)   # blue gets deeper, clouds stay white
    sky = n.mix(n.m("MULTIPLY", n.m("POWER", n.mr(zz, .20, -.02, 0., 1., "LINEAR"), 1.6), .95), sky, M.HAZE); lp = n("ShaderNodeLightPath", out=None).outputs; gs = n.sc((1., 1., 1.), n("ShaderNodeRGBToBW", sky)); sky = n.mix(n.m("MULTIPLY", lp["Is Glossy Ray"], n.m("SUBTRACT", 1., lp["Is Transmission Ray"])), sky, n.mix(1., n.mix(.8, sky, gs), (.27, .48, .66, 1), "MULTIPLY")); bg = n("ShaderNodeBackground", sky, 1.0); o = n("ShaderNodeOutputWorld", out=None); n.put(o.inputs[0], bg)
    l = bpy.data.lights.new("SW_sun", "SUN"); l.energy = 6.0; l.angle = math.radians(.55); l.color = (1, .90, .74); s = obj("SW_sun", l, ROOT); s.rotation_mode = "QUATERNION"; key(s, "rotation_quaternion", ALLF, [list(Vector(d.tolist()).to_track_quat("Z", "Y")) for d in C.sun(ALLF)])

def ocean():
    """one grid in flat sea coordinates, waves from two ocean modifiers, then bent into the wall by nodes"""
    def axis(a, b, lo, hi, d, g=1.06):
        x = list(np.arange(a, b+d, d)); st = d
        while x[-1] < hi: st *= g; x.append(x[-1]+st)
        st = d
        while x[0] > lo: st *= g; x.insert(0, x[0]-st)
        return np.array(x)
    d = 3.; s = axis(-480, SL+140, -9000, SL+4000, d); y = axis(-640, 760, -7000, 9000, d); g = np.stack(np.meshgrid(s, y, indexing="ij"), -1).reshape(-1, 2)
    me = mesh("SW_sea", np.c_[g, np.zeros(len(g))], grid_faces(len(s), len(y)), [M.sea()]); o = obj("SW_sea", me, ROOT); say("sea grid", len(s), len(y))
    ds = np.maximum(np.maximum(-480-g[:, 0], g[:, 0]-SL-140), np.maximum(-640-g[:, 1], g[:, 1]-760)); attr(me, "far", smooth(400, 3000, ds)); attr(me, "sc", np.c_[g, 0*g[:, 0]])
    a = o.modifiers.new("SW_swell", "OCEAN"); a.geometry_mode = "DISPLACE"; a.spatial_size = 420; a.resolution = 18; a.wave_scale = 5.0; a.wave_scale_min = .6; a.choppiness = 1.15; a.wind_velocity = 17; a.wave_alignment = .35; a.random_seed = 3; a.use_foam = True; a.foam_layer_name = "foam"; a.foam_coverage = .05; a.use_normals = False
    key(o, 'modifiers["SW_swell"].time', ALLF, (ALLF-FP0)/30.*1.0+3)
    t, n, gi = gn("SW_bend"); ps = n("GeometryNodeInputPosition"); X = n("ShaderNodeSeparateXYZ", ps, out=None); s_, y_, h_ = X.outputs
    ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl"], out=None); L = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs
    far = nattr(n, "far", False); h_ = n.m("MULTIPLY", h_, n.m("SUBTRACT", 1., n.m("MULTIPLY", far, .8)))
    sw = C.W[2]-R; dd = n.m("SQRT", n.m("ADD", n.m("POWER", n.m("SUBTRACT", s_, float(sw)), 2.), n.m("POWER", n.m("SUBTRACT", y_, float(C.W[1])), 2.)))
    c3 = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl3"], out=None); L3 = n("ShaderNodeSeparateXYZ", c3.outputs["Location"], out=None).outputs; as_, ay_ = n.m("SUBTRACT", s_, L3[0]), n.m("SUBTRACT", y_, L3[1]); wu = n.m("ADD", n.m("MULTIPLY", as_, .702), n.m("MULTIPLY", ay_, .712)); wv_ = n.m("ADD", n.m("MULTIPLY", as_, -.712), n.m("MULTIPLY", ay_, .702))   # along and across the whale (tail behind)
    h_ = n.m("ADD", h_, n.m("MULTIPLY", n.m("MULTIPLY", L3[2], 7.), n.m("EXPONENT", n.m("MULTIPLY", n.m("ADD", n.m("POWER", n.m("DIVIDE", n.m("SUBTRACT", wu, 22.), 34.), 2.), n.m("POWER", n.m("DIVIDE", wv_, 17.), 2.)), -1.))))
    h2 = n.m("ADD", h_, n.m("MULTIPLY", L[1], n.m("EXPONENT", n.m("MULTIPLY", n.m("POWER", n.m("DIVIDE", dd, 34.), 2.), -1.))))
    al = n("ShaderNodeClamp", n.m("DIVIDE", n.m("SUBTRACT", s_, A0), R), 0., math.pi/2); be = n("ShaderNodeClamp", n.m("DIVIDE", n.m("SUBTRACT", s_, SL), RL), 0., math.pi/2); sa, ca, sb, cb = n.m("SINE", al), n.m("COSINE", al), n.m("SINE", be), n.m("COSINE", be)
    x = n.m("ADD", n.m("ADD", n.m("MULTIPLY_ADD", sa, R, -R), n.m("MINIMUM", n.m("SUBTRACT", s_, A0), 0.)), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", 1., cb), RL), n.m("MAXIMUM", n.m("SUBTRACT", s_, AL), 0.)))
    z = n.m("ADD", n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", 1., ca), R), n("ShaderNodeClamp", s_, 0., SL)), n.m("MULTIPLY", sb, RL)); cu = n.m("POWER", n("ShaderNodeClamp", n.m("DIVIDE", n.m("SUBTRACT", y_, 1000.), 2500.), 0., 1.2), 2.); x = n.m("SUBTRACT", x, n.m("MULTIPLY", n.m("MULTIPLY", cu, 330.), n.m("POWER", n.m("DIVIDE", n.m("MAXIMUM", z, 0.), 1200.), 1.8))); th = n.m("SUBTRACT", al, be)
    pos = n("ShaderNodeCombineXYZ", n.m("SUBTRACT", x, n.m("MULTIPLY", n.m("SINE", th), h2)), y_, n.m("ADD", z, n.m("MULTIPLY", n.m("COSINE", th), h2)))
    # the ship's wake: churned strip and two arms, white and raised
    c2 = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl2"], out=None); sh = n("ShaderNodeSeparateXYZ", c2.outputs["Location"], out=None).outputs[0]; ds_ = n.m("SUBTRACT", n.m("ADD", sh, 30.), s_); on = n.m("GREATER_THAN", ds_, 0.); dy_ = n.m("ABSOLUTE", n.m("SUBTRACT", y_, float(C.SHIP_Y)))
    core = n.m("MULTIPLY", n("ShaderNodeMapRange", dy_, n.m("ADD", 11., n.m("MULTIPLY", ds_, .06)), n.m("ADD", 4., n.m("MULTIPLY", ds_, .035)), 0., 1.), n.m("EXPONENT", n.m("MULTIPLY", ds_, -1/330.))); arm = n.m("EXPONENT", n.m("MULTIPLY", n.m("POWER", n.m("DIVIDE", n.m("SUBTRACT", dy_, n.m("ADD", 9., n.m("MULTIPLY", ds_, .30))), n.m("ADD", 3.0, n.m("MULTIPLY", ds_, .035))), 2.), -1.)); arm = n.m("MULTIPLY", arm, n.m("EXPONENT", n.m("MULTIPLY", ds_, -1/170.))); wake = n.m("MULTIPLY", n.m("MAXIMUM", n.m("MULTIPLY", core, .74), n.m("MULTIPLY", arm, .62)), on)
    gi = n("GeometryNodeStoreNamedAttribute", gi, None, "wuv", n("ShaderNodeCombineXYZ", wv_, wu, L3[2]), data_type="FLOAT_VECTOR", domain="POINT")
    h2 = n.m("ADD", h2, n.m("MULTIPLY", n.m("MULTIPLY", arm, on), 3.4)); st = n("GeometryNodeStoreNamedAttribute", gi, None, "h", h_, data_type="FLOAT", domain="POINT"); exf = n.m("MULTIPLY", n("ShaderNodeMapRange", dd, 95., 25., 0., 1.), n("ShaderNodeMapRange", L[0], 0., .7, 0., 1.)); exf = n.m("MAXIMUM", exf, wake)
    for y0, z0, hw, hd, up, near, dy, dz in C.FALLS: q_ = n.m("SQRT", n.m("ADD", n.m("POWER", n.m("DIVIDE", n.m("SUBTRACT", s_, float(z0+dz-R)), hd*2.6), 2.), n.m("POWER", n.m("DIVIDE", n.m("SUBTRACT", y_, float(y0+dy)), hw*1.7), 2.))); exf = n.m("MAXIMUM", exf, n("ShaderNodeMapRange", q_, 2.6, .6, 0., .72))
    c4 = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl4"], out=None); t4 = n("ShaderNodeSeparateXYZ", c4.outputs["Location"], out=None).outputs[0]; d4 = n.m("SQRT", n.m("ADD", n.m("POWER", n.m("SUBTRACT", s_, float(C.W2[2]-R)), 2.), n.m("POWER", n.m("SUBTRACT", y_, float(C.W2[1])), 2.))); exf = n.m("MAXIMUM", exf, n.m("MULTIPLY", n("ShaderNodeMapRange", d4, 90., 20., 0., 1.), n("ShaderNodeMapRange", t4, 0., .5, 0., 1.))); st = n("GeometryNodeStoreNamedAttribute", st, None, "exf", exf, data_type="FLOAT", domain="POINT"); sp = n("GeometryNodeSetPosition", st, None, pos); gnout(n, sp); addgn(o, t)
    # spray torn off the far crest, lit by the sun: big soft puffs of drops, 1-6 km away
    r = np.random.default_rng(31); n_ = 70000; yy = 1100+r.random(n_)**1.3*5200; cl = fbm(np.c_[yy*.004, 0*yy, 0*yy], 4, 3); up = r.gamma(1.6, 34., n_)*np.clip(.6+1.9*cl, .05, 3.); zz = H+up*.50-r.random(n_)*60; q = np.c_[-C.curl(yy, np.full(n_, H))-up*.95+r.normal(0, 9, n_)+14, yy+r.normal(0, 14, n_), zz]; q[:, 2] -= (up/90)**2*26
    me = mesh("SW_crestspray", q, np.zeros((0, 3), int)); attr(me, "sz", np.clip(1.1*np.exp(r.normal(0, .6, n_))*(yy/2600), .4, 9.)); t_, n, gi = gn("SW_crestspray"); ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl"], out=None); T_ = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs[2]
    gnout(n, n("GeometryNodeSetMaterial", n("GeometryNodeMeshToPoints", n("GeometryNodeSetPosition", gi, None, None, n("ShaderNodeCombineXYZ", n.m("MULTIPLY", n.m("SUBTRACT", T_, 14.), -9.), 0., n.m("MULTIPLY", n.m("SUBTRACT", T_, 14.), 5.))), None, None, nattr(n, "sz", False)), None, M.crest())); addgn(obj("SW_crestspray", me, ROOT), t_); return o

def cull_city(margin=26.):
    """take out every building that no frame of the film ever has in the picture (bounding sphere against the view cone, plus a margin for its shadow)"""
    bpy.context.view_layer.update(); p, m = C.camera(); os_ = [o for o in bpy.data.collections["SW_city"].all_objects if o.name != "SW_slab"]; bb = {}
    for o in os_:
        if o.data.name not in bb: v = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); lo, hi = v.min(0), v.max(0); bb[o.data.name] = ((lo+hi)/2, float(np.linalg.norm(hi-lo)/2))
    ce = np.array([list(o.matrix_world @ Vector(bb[o.data.name][0].tolist())) for o in os_]); rad = np.array([bb[o.data.name][1]*max(o.matrix_world.to_scale()) for o in os_])+margin; see = np.zeros(len(os_), bool)
    for i in range(0, len(C.FR), 2):
        q = (ce-p[i])@m[i]; z = -q[:, 2]; ty = 18./C.LENS[i]; tx = ty*.8; see |= (z > -rad) & (np.abs(q[:, 0])-tx*z < rad*math.hypot(1, tx)) & (np.abs(q[:, 1])-ty*z < rad*math.hypot(1, ty))
    for o, k in zip(os_, see):
        if not k: bpy.data.objects.remove(o)
    say("city: never seen, taken out", int((~see).sum()), "of", len(see))

def city():
    sys.path.insert(0, os.path.join(HERE, "parts")); import city as CT; say("city objects", CT.build(coll("SW_city", ROOT), M, obj)); cull_city()
    # the hanging city gets its own low sun: the wall and the slab would shade it. Only city and whale cast shadows for it.
    l = bpy.data.lights.new("SW_citysun", "SUN"); l.energy = 8.0; l.angle = math.radians(.7); l.color = (1, .90, .76); s = obj("SW_citysun", l, ROOT); s.rotation_mode = "QUATERNION"; s.rotation_quaternion = Vector((.50, -.62, .60)).to_track_quat("Z", "Y")
    rc = bpy.data.collections.new("SW_citysun_on"); rc.children.link(bpy.data.collections["SW_city"]); bc = bpy.data.collections.new("SW_citysun_block"); bc.children.link(bpy.data.collections["SW_city"]); bc.children.link(coll("SW_whale", ROOT)); s.light_linking.receiver_collection = rc; s.light_linking.blocker_collection = bc
    nb_ = bpy.data.collections.new("SW_sun_noblock"); nb_.children.link(bpy.data.collections["SW_city"]); nb_.children.link(coll("SW_falls", ROOT)); nb_.children.link(coll("SW_whale", ROOT)); [setattr(q.light_linking, "link_state", "EXCLUDE") for q in nb_.collection_children]; so = bpy.data.objects["SW_sun"]; so.light_linking.blocker_collection = nb_   # the sun shines past the hanging city and the falls onto the sea
    nr_ = bpy.data.collections.new("SW_sun_nofalls"); nr_.children.link(coll("SW_falls", ROOT)); nr_.collection_children[0].light_linking.link_state = "EXCLUDE"; so.light_linking.receiver_collection = nr_
    def key_sun(name, energy, col, target, rot):
        """a sun of its own for one thing, which shades itself"""
        l = bpy.data.lights.new(name, "SUN"); l.energy = energy; l.angle = math.radians(.6); l.color = col; q = obj(name, l, ROOT); q.rotation_mode = "QUATERNION"; key(q, "rotation_quaternion", ALLF, [list(Vector(d.tolist()).to_track_quat("Z", "Y")) for d in rot]); c_ = bpy.data.collections.new(name+"_on"); c_.children.link(coll(target, ROOT)); q.light_linking.receiver_collection = c_; q.light_linking.blocker_collection = c_
    key_sun("SW_fallsun", 5.0, (1, .93, .82), "SW_falls", nrm(C.sun(ALLF)*.7+np.array([-.15, -.75, .2]))); key_sun("SW_whalesun", 5.5, (1, .92, .78), "SW_whale", np.repeat(C.WHALE_KEY[None], len(ALLF), 0))
    for q in bpy.data.collections["SW_city"].all_objects: q.visible_glossy = False   # the sea mirrors the sky, not the beige town

def falls():
    sys.path.insert(0, os.path.join(HERE, "parts")); import falls as FL; say("falls verts, drops", FL.build(coll("SW_falls", ROOT), M, obj))

def ship():
    """tall ship climbing the wall: bow to +Z, masts to -X"""
    n = "ship_pinnace"; obs = append(DL+rf"\ph\{n}\{n}.blend", lambda a: not a.startswith("wdg") and not a.lower().startswith("rig")); c = coll("SW_ship", ROOT)
    for im in bpy.data.images:      # 8 bits per channel are enough for the ship and take half the memory
        q = os.path.normpath(bpy.path.abspath(im.filepath, library=im.library)) if im.filepath else ""; q8 = q.replace("\\textures\\", "\\tex8\\")
        if n in q and q8 != q and os.path.exists(q8): im.filepath = q8; im.reload()
    e = obj("SW_ship", None, c); bpy.context.view_layer.update()
    for o in obs:
        print("  ship part", o.name, o.type, o.parent and o.parent.name, [m.type for m in o.modifiers], tuple(round(x, 1) for x in o.dimensions))
        if o.type != "MESH": continue
        if "sails" in o.name.lower() and "rigging" not in o.name.lower() and (o.name.endswith("_top") or "course_top" in o.name): bpy.data.objects.remove(o); continue
        c.objects.link(o); o.animation_data_clear(); o.hide_render = o.hide_viewport = False
        for m in list(o.modifiers):
            if m.type == "ARMATURE": o.modifiers.remove(m)
        o.parent = e
    # sails: the photographed cloth, bleached, with the sun shining through it
    for m_ in {s_.material for q in c.objects if q.type == "MESH" for s_ in q.material_slots if s_.material and "sail" in s_.material.name.lower()}:
        nt = m_.node_tree; pb = next((x for x in nt.nodes if x.type == "BSDF_PRINCIPLED"), None); ou = next((x for x in nt.nodes if x.type == "OUTPUT_MATERIAL" and x.is_active_output), None); print("  sail material", m_.name, bool(pb))
        if not (pb and ou): continue
        n = N(nt); lk = pb.inputs["Base Color"].links; src = lk[0].from_socket if lk else None; g_ = n("ShaderNodeRGBToBW", src) if src else .5; col = n.mix(n.mr(g_, .05, .55), (.55, .49, .40, 1), (.93, .90, .83, 1)); nt.links.new(col, pb.inputs["Base Color"]); tr = n("ShaderNodeBsdfTranslucent", col); nt.links.new(n("ShaderNodeMixShader", .45, pb.outputs[0], tr), ou.inputs[0])
    # a long red pennant on every mast, blown aft
    pm, pn = mat("SW_pennant"); cr = (.62, .012, .018, 1); mout(pn, pn("ShaderNodeMixShader", .45, pn("ShaderNodeBsdfPrincipled", Base_Color=cr, Roughness=.6), pn("ShaderNodeBsdfTranslucent", cr))); u_ = np.linspace(0, 1, 60); V_, F_ = [], []
    for i_, (y0, z0, L_) in enumerate(((1.6, 29.9, 8.5), (-9.1, 25.0, 6.), (11.5, 25.7, 6.))):
        w_ = np.linspace(-1, 1, 7); X_ = np.stack([np.zeros((60, 7)), y0+np.repeat(u_[:, None]*L_, 7, 1), z0-.4+w_[None]*(.62*(1-u_[:, None]*.86))], -1).reshape(-1, 3); F_.append(grid_faces(60, 7)+len(V_)*420); V_.append(X_)
    me = mesh("SW_pennant", np.concatenate(V_), np.concatenate(F_), [pm]); attr(me, "u", np.tile(np.repeat(u_, 7), 3)); t_, n, gi = gn("SW_flutter"); ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl"], out=None); T_ = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs[2]; u1 = nattr(n, "u", False); wv = lambda k_, w_, a_, h_: n.m("MULTIPLY", n("ShaderNodeMath", n.m("ADD", n.m("SUBTRACT", n.m("MULTIPLY", u1, k_), n.m("MULTIPLY", T_, w_)), h_), operation="SINE"), n.m("MULTIPLY", u1, a_))
    gnout(n, n("GeometryNodeSetPosition", gi, None, None, n("ShaderNodeCombineXYZ", n.m("ADD", wv(11., 15., .75, 0.), wv(23., 27., .22, 1.)), 0., wv(8., 11., .55, 2.)))); o = obj("SW_pennant", me, c); o.parent = e; addgn(o, t_)
    # bow spray, looping, in the ship's own space (its gravity points at the wall)
    r = np.random.default_rng(4); n_ = 26000; sd = r.choice([-1, 1], n_); P0 = np.c_[sd*r.uniform(.2, 3.2, n_), -15.5+r.uniform(-.5, 9, n_)**1.0, r.uniform(-1.2, .3, n_)]; V_ = np.c_[sd*r.gamma(2., 1.9, n_), r.normal(1.5, 1.6, n_), r.gamma(2.2, 2.3, n_)]; me = mesh("SW_bow", P0, np.zeros((0, 3), int)); [attr(me, a, q) for a, q in (("p0", P0), ("v0", V_), ("life", r.uniform(.7, 1.9, n_)), ("ph", r.random(n_)), ("sz", np.clip(.03*np.exp(r.normal(0, .55, n_)), .012, .12)))]
    t_, n, gi = gn("SW_bowspray"); ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl"], out=None); T_ = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs[2]; life = nattr(n, "life", False); a = n.m("MULTIPLY", n("ShaderNodeMath", n.m("ADD", n.m("DIVIDE", T_, life), nattr(n, "ph", False)), operation="FRACT"), life)
    p = n.v("ADD", n.v("ADD", nattr(n, "p0"), n.sc(nattr(n, "v0"), a)), n("ShaderNodeCombineXYZ", 0., 0., n.m("MULTIPLY", n.m("MULTIPLY", a, a), -4.6))); gnout(n, n("GeometryNodeSetMaterial", n("GeometryNodeMeshToPoints", n("GeometryNodeSetPosition", gi, None, p), None, None, nattr(n, "sz", False)), None, M.spray())); o = obj("SW_bow", me, c); o.parent = e; addgn(o, t_)
    k = C.SHIP_K; t = ALLF/30.; ss = C.ship_s(ALLF); loc = sea(ss, C.SHIP_Y+0*ss, 1.5+1.2*np.sin(t*1.1)); e.rotation_mode = "QUATERNION"; e.scale = (k,)*3; key(e, "location", ALLF, loc); q = []
    for a, s_ in zip(t, ss):
        d = nrm(sea(s_+1, 0)-sea(s_-1, 0)); u = nrm(sea(s_, 0, 1)-sea(s_, 0, 0)); B = Matrix(np.c_[np.cross(-d, u), -d, u].tolist())   # bow is -y, masts +z
        q.append(list((B @ Matrix.Rotation(.045*math.sin(a*1.3), 3, "X") @ Matrix.Rotation(.06*math.sin(a*.9+1), 3, "Y")).to_quaternion()))
    key(e, "rotation_quaternion", ALLF, q); return e

def gulls():
    """a flock that flies upright, by OUR gravity"""
    c = coll("SW_gulls", ROOT); wm, n = mat("SW_gull"); u = at_ = n("ShaderNodeAttribute", attribute_name="tip", out=None).outputs["Fac"]; mout(n, n("ShaderNodeAddShader", n("ShaderNodeBsdfPrincipled", Base_Color=n.mix(n.mr(u, .72, .84), n.mix(n.mr(u, .02, .10), (.86, .86, .85, 1), (.60, .63, .66, 1)), (.02, .02, .025, 1)), Roughness=.6), n("ShaderNodeEmission", (.10, .13, .16, 1), .5))); bm_ = simple("SW_beak", (.85, .42, .05), .4)
    # body along +y, wings along x, metres (span 2.6: big gulls)
    a = np.linspace(0, 2*np.pi, 14, endpoint=False); pr = np.array([(-.62, .010), (-.55, .05), (-.40, .075), (-.20, .13), (0, .155), (.18, .14), (.30, .09), (.38, .085), (.46, .075), (.52, .04), (.56, .015), (.66, .004)]); B = np.stack([np.stack([q*np.cos(a), 0*a+y, q*np.sin(a)*.95+(.03 if y > .33 else 0)], -1) for y, q in pr]).reshape(-1, 3); i, j = np.meshgrid(np.arange(len(pr)-1), np.arange(14), indexing="ij"); BF = np.stack([i*14+j, i*14+(j+1) % 14, (i+1)*14+(j+1) % 14, (i+1)*14+j], -1).reshape(-1, 4)
    s_ = np.linspace(0, 1, 22); ch = np.linspace(-1, 1, 9)
    def wings(ph):
        """dihedral of the inner and outer wing at stroke phase"""
        in_, out_ = .42*math.sin(ph)+.10, .55*math.sin(ph-.9)-.18; x = np.cumsum(np.r_[0, np.cos(in_+(out_)*smooth(.35, .62, s_[1:]))])*1.3/21; z = np.cumsum(np.r_[0, np.sin(in_+(out_)*smooth(.35, .62, s_[1:]))])*1.3/21; w = .155*(1-s_**2.6)*(1-.25*s_)+.012; y0 = .08+.16*np.sin(s_*2.4)*(s_ < 9)-.30*smooth(.45, 1, s_)*1.0; R_ = []
        for sg in (1, -1): R_.append(np.stack([np.repeat(sg*(x+.07), 9), (y0[:, None]+w[:, None]*ch[None]).ravel(), (z[:, None]+.05+.030*(1-ch[None]**2)*(1-s_[:, None])).ravel()], -1))
        return np.concatenate(R_)
    gf = grid_faces(22, 9); nb = len(B); F_ = np.concatenate([BF, gf+nb, gf[:, ::-1]+nb+198]); tail = np.array([[-.03, -.50, .0], [.03, -.50, 0], [.13, -.80, .0], [-.13, -.80, .0]]); F_ = np.concatenate([F_, [[nb+396, nb+397, nb+398, nb+399]]]); mi = np.zeros(len(F_), int); mi[:len(BF)][BF[:, 0] >= 9*14] = 1; tp = np.r_[np.zeros(nb), np.tile(np.repeat(s_, 9), 2), np.zeros(4)]
    r = np.random.default_rng(12); p, m = C.camera(); PH = np.linspace(0, 2*np.pi, 9)[:-1]
    for g in range(44):
        me = mesh("SW_gull%d" % g, np.concatenate([B, wings(PH[0]), tail]), F_, [wm, bm_], True, mi); attr(me, "tip", tp); o = obj("SW_gull%d" % g, me, c); o.shape_key_add(name="Basis"); [o.shape_key_add(name="p%d" % q).data.foreach_set("co", np.concatenate([B, wings(PH[q]), tail]).astype(np.float32).ravel()) for q in range(8)]
        w0 = r.uniform(5.5, 8.); ph0 = r.uniform(0, 6.28); ph = (ph0+ALLF/30*w0) % (2*np.pi)
        for q in range(8): d = np.abs((ph-PH[q]+np.pi) % (2*np.pi)-np.pi); key(me.shape_keys, 'key_blocks["p%d"].value' % q, ALLF, np.maximum(1-d/(2*np.pi/8), 0))
        f0 = r.uniform(452, 536); i = int(f0)-FP0; dep = r.uniform(13, 80); X_ = p[i]-m[i][:, 2]*dep+m[i][:, 0]*dep*r.uniform(-.32, .42)+m[i][:, 1]*dep*r.uniform(-.45, .5); vel = np.array([r.uniform(-.15, .3), 1., r.uniform(-.05, .28)])*r.uniform(9, 16); t = (ALLF-f0)/30.
        L_ = X_+vel*t[:, None]+np.stack([1.5*np.sin(t*1.3+g), 0*t, .8*np.sin(t*1.9+g)-.10*np.sin(ph)], -1); key(o, "location", ALLF, L_); yw = -math.atan2(vel[0], vel[1]); key(o, "rotation_euler", ALLF, np.stack([0*t+.12, .30*np.sin(t*1.3+g+1.2), yw+0*t], -1)); o.scale = (1.25,)*3; key(o, "hide_render", ALLF, (ALLF > 556).astype(float))
def close_holes(me, most=80):
    """small open rims in the whale's skin get a face; no point is moved or added. NOT the cause of the black tooth on a pleat at 576-586 (583: px 566/553): that is still there and unexplained"""
    import bmesh
    n = len(me.vertices); q = np.empty(len(me.loops), np.int32); me.loops.foreach_get("edge_index", q); ev = np.empty(len(me.edges)*2, np.int32); me.edges.foreach_get("vertices", ev); ev = ev.reshape(-1, 2); kd = np.empty(n, np.float32); me.attributes["kind"].data.foreach_get("value", kd)
    ed = np.flatnonzero((np.bincount(q, minlength=len(ev)) == 1) & (kd[ev] < .5).all(1)); up = {}
    def top(a):
        while up.setdefault(a, a) != a: up[a] = up[up[a]]; a = up[a]
        return a
    for a, b in ev[ed].tolist(): up[top(a)] = top(b)
    G = {}; [G.setdefault(top(int(ev[k, 0])), []).append(int(k)) for k in ed]; small = [g for g in G.values() if 3 <= len(g) <= most]
    print("HOLES rims", len(G), "edges each", sorted((len(g) for g in G.values()), reverse=True)[:12], "| closing", len(small), flush=True)
    if not small: return
    bm = bmesh.new(); bm.from_mesh(me); bm.edges.ensure_lookup_table(); fs = []
    for g in small: fs += bmesh.ops.holes_fill(bm, edges=[bm.edges[k] for k in g], sides=0)["faces"]
    for f_ in fs: f_.smooth = True
    new = bmesh.ops.triangulate(bm, faces=[f_ for f_ in fs if len(f_.verts) > 4])["faces"] if fs else []
    bm.to_mesh(me); bm.free(); me.update(); print("HOLES closed with", len(fs), "faces,", len(new), "triangles; points", n, "->", len(me.vertices), flush=True); assert len(me.vertices) == n
def whale():
    o = append(HERE+r"\parts\whale.blend", lambda a: a == "SW_whale")[0]; c = coll("SW_whale", ROOT); c.objects.link(o); M.whale(o.data.materials[0]); mk = np.load(HERE+r"\parts\marks.npz"); [attr(o.data, k, mk[k]) for k in ("sd", "mu", "fu")]
    close_holes(o.data)
    ar = bpy.data.armatures.new("SW_rig"); ro = obj("SW_rig", ar, c); bpy.context.view_layer.objects.active = ro; bpy.ops.object.mode_set(mode="EDIT")   # bones without parents: each pose is just a matrix
    for i, b_ in enumerate(WP.BONES): b = ar.edit_bones.new(b_); y = min(i, WP.NB)*5.; b.head = (0, y, 0); b.tail = (0, y+3, 0); b.roll = 0
    bpy.ops.object.mode_set(mode="OBJECT"); rest = [np.array(ar.bones[b].matrix_local) for b in WP.BONES]; fs = np.arange(520, F1+3); D = [WP.pose(f) for f in fs]
    m = o.modifiers.new("SW_arm", "ARMATURE"); m.object = ro; m.use_deform_preserve_volume = False; o.parent = ro
    for i, b in enumerate(WP.BONES):
        L, Q = [], []; inv = np.linalg.inv(rest[i])
        for d in D:
            l_, q_, _ = Matrix((inv@d[i]@rest[i]).tolist()).decompose()
            if Q and Quaternion(Q[-1]).dot(q_) < 0: q_.negate()
            L.append(list(l_)); Q.append(list(q_))
        ro.pose.bones[b].rotation_mode = "QUATERNION"; key(ro, 'pose.bones["%s"].location' % b, fs, L); key(ro, 'pose.bones["%s"].rotation_quaternion' % b, fs, Q)
    key(o, "hide_render", ALLF, ((ALLF < 545) | (ALLF > 616)).astype(float))      # only while it can be seen
    # a second whale, far behind the exit drop: the same leap, turned and later, in full motion while everything near is frozen
    lo = HERE+r"\parts\whale_lo.blend"; o2 = append(lo, lambda a: a == "SW_whale2")[0]; c.objects.link(o2); [attr(o2.data, k, mk[k+"2"]) for k in ("sd", "mu", "fu")]; o2.data.materials.clear(); o2.data.materials.append(o.data.materials[0])   # 140k verts, made once by parts/whale_lo.py
    r2 = ro.copy(); r2.name = "SW_rig2"; c.objects.link(r2); r2.animation_data_clear(); m = o2.modifiers.new("SW_arm", "ARMATURE"); m.object = r2; o2.parent = r2; F2 = ALLF[ALLF >= 612]; u2 = np.clip(C.w2s(F2)-fs[0], 0, 110.999); i2 = u2.astype(int); w2 = (u2-i2)[:, None]
    for i, b in enumerate(WP.BONES):
        L, Q = [], []; inv = np.linalg.inv(rest[i])
        for d in D[:112]:
            l_, q_, _ = Matrix((inv@d[i]@rest[i]).tolist()).decompose()
            if Q and Quaternion(Q[-1]).dot(q_) < 0: q_.negate()
            L.append(list(l_)); Q.append(list(q_))
        for p_, a_ in (("location", np.array(L)), ("rotation_quaternion", np.array(Q))): q_ = a_[i2]*(1-w2)+a_[i2+1]*w2; key(r2, 'pose.bones["%s"].%s' % (b, p_), F2, q_ if p_ == "location" else nrm(q_))
    A = Matrix.Translation(C.W2.tolist()) @ Matrix.Rotation(math.radians(C.W2_ROT), 4, "X") @ Matrix.Scale(C.W2_K, 4) @ Matrix.Translation((-C.W).tolist()); r2.matrix_world = A; key(o2, "hide_render", ALLF, (C.w2s(ALLF) < 545).astype(float)); return o

def flight(n, ctl="SW_ctl", g=None):
    """(position now, seconds in the air) for p0/v0/te data; age = te - (TF - splash clock)"""
    ci = n("GeometryNodeObjectInfo", bpy.data.objects[ctl], out=None); ta = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs[0]; ag = n.m("SUBTRACT", nattr(n, "te", False), n.m("SUBTRACT", C.TF, ta)); a = n.m("MAXIMUM", ag, 0.)
    return n.v("ADD", n.v("ADD", nattr(n, "p0"), n.sc(nattr(n, "v0"), a)), n("ShaderNodeCombineXYZ", n.m("MULTIPLY", n.m("MULTIPLY", a, a), (g or C.G)/2), 0., 0.)), ag
def bal_mesh(name, cull, g=None, ctl="SW_ctl"):
    t, n, gi = gn(name); p, ag = flight(n, ctl, g); k = n("ShaderNodeClamp", n.m("MULTIPLY", ag, 2.2), 0., 1.); p = n.v("ADD", p, n.sc(nattr(n, "off"), k)); s = n("GeometryNodeSetPosition", gi, None, p)
    if cull: s = n("GeometryNodeDeleteGeometry", s, n("FunctionNodeBooleanMath", n("FunctionNodeCompare", ag, .004, data_type="FLOAT", operation="LESS_THAN"), n("FunctionNodeCompare", ag, nattr(n, "am", False), data_type="FLOAT", operation="GREATER_THAN"), operation="OR"), domain="POINT")
    gnout(n, s); return t
def brk(n):
    """clock of the break-up: seconds since the freeze, film frame, how far this piece has pulled itself together (0..1)"""
    ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl5"], out=None); x = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs; s = n.m("MAXIMUM", n.m("SUBTRACT", x[0], C.TF), 0.); tb = nattr(n, "tb", False); return s, x[1], n.mr(x[1], tb, n.m("ADD", tb, nattr(n, "du", False)))
def break_mesh(name):
    t, n, gi = gn(name); s, F, e = brk(n); cc = nattr(n, "cc"); vf = nattr(n, "vf"); ve = n.v("ADD", vf, n.sc(n.v("SUBTRACT", nattr(n, "vc"), vf), e)); p = n.v("ADD", cc, n.sc(n.v("SUBTRACT", n("GeometryNodeInputPosition"), cc), n.m("SUBTRACT", 1., e)))
    p = n.v("ADD", n.v("ADD", p, n.sc(ve, s)), n("ShaderNodeCombineXYZ", n.m("MULTIPLY", n.m("MULTIPLY", s, s), C.G/2), 0., 0.)); g = n("GeometryNodeSetPosition", gi, None, p)
    g = n("GeometryNodeDeleteGeometry", g, n("FunctionNodeCompare", F, nattr(n, "sb", False), data_type="FLOAT", operation="GREATER_THAN"), domain="FACE"); gnout(n, n("GeometryNodeDeleteGeometry", g, n("FunctionNodeCompare", e, .985, data_type="FLOAT", operation="GREATER_THAN"), domain="POINT")); return t
def break_drops(name, m):
    t, n, gi = gn(name); s, F, e = brk(n); p = n.v("ADD", n.v("ADD", n("GeometryNodeInputPosition"), n.sc(nattr(n, "vc"), s)), n("ShaderNodeCombineXYZ", n.m("MULTIPLY", n.m("MULTIPLY", s, s), C.G/2), 0., 0.)); g = n("GeometryNodeSetPosition", gi, None, p)
    g = n("GeometryNodeDeleteGeometry", g, n("FunctionNodeCompare", e, .12, data_type="FLOAT", operation="LESS_THAN"), domain="POINT"); g = n("GeometryNodeMeshToPoints", g, None, None, n.m("MULTIPLY", nattr(n, "sz", False), n.mr(e, .1, .95))); gnout(n, n("GeometryNodeSetMaterial", g, None, m)); return t
def bal_points(name, m, inst=None, ctl="SW_ctl", g_=None):
    """drops: as a point cloud, or as instances of real drop meshes"""
    t, n, gi = gn(name); p, ag = flight(n, ctl, g_); g = n("GeometryNodeDeleteGeometry", n("GeometryNodeSetPosition", gi, None, p), n("FunctionNodeCompare", ag, .004, data_type="FLOAT", operation="LESS_THAN"), domain="POINT"); sz = nattr(n, "sz", False); g = n("GeometryNodeMeshToPoints", g, None, None, sz)
    if inst is None: gnout(n, n("GeometryNodeSetMaterial", g, None, m)); return t
    ci = n("GeometryNodeCollectionInfo", inst, True, True, out=None); q = n("GeometryNodeInstanceOnPoints", out=None); n.put(q.inputs["Points"], g); n.t.links.new(ci.outputs[0], q.inputs["Instance"]); q.inputs["Pick Instance"].default_value = True; rn = n("FunctionNodeRandomValue", data_type="FLOAT_VECTOR", out=None); rn.inputs[1].default_value = (6.28, 6.28, 6.28)
    n.put(q.inputs["Scale"], sz); n.t.links.new(n("FunctionNodeEulerToRotation", rn.outputs[0]), q.inputs["Rotation"]); gnout(n, q.outputs[0]); return t
def splash():
    c = coll("SW_splash", ROOT); w = M.water(); D = HERE+r"\parts\work\\"; vis = (ALLF < 541).astype(float); r = np.random.default_rng(9)
    fm = M.film(); d = np.load(D+"burst.npz"); me = mesh("SW_burst", d["v"], d["f"], [w, fm, M.spray()], mi=d["mi"]); [attr(me, k, d[k]) for k in ("p0", "v0", "te", "off", "am", "milk", "flow")]; o = obj("SW_burst", me, c); addgn(o, bal_mesh("SW_burst", True, C.G2)); key(o, "hide_render", ALLF, ((ALLF < 546) | (ALLF > 611)).astype(float)); say("burst", len(d["v"]))     # curtain and threads round the breaching whale
    d = np.load(D+"splash.npz"); nm = "SW_splash_sheets"; me = mesh(nm, d["v"], d["f"], [w, fm, M.spray()], mi=d["mi"]); [attr(me, k, d[k]) for k in ("p0", "v0", "te", "off", "milk", "flow")]; o = obj(nm, me, c); addgn(o, bal_mesh(nm, False, None, "SW_ctl5")); FZ = 614; key(o, "hide_render", ALLF, ((ALLF < 592) | (ALLF >= FZ)).astype(float)); say(nm, len(d["v"]))      # the crown splash we fly through; it has its own clock
    a_ = d["te"]; vz = d["p0"]+d["v0"]*a_[:, None]+np.c_[C.G/2*a_*a_, 0*a_, 0*a_]+d["off"]*np.clip(a_*2.2, 0, 1)[:, None]; me = mesh(nm+"_frozen", vz, d["f"], [w, fm, M.spray()], mi=d["mi"]); attr(me, "milk", d["milk"]); attr(me, "flow", d["flow"]); o = obj(nm+"_frozen", me, c); key(o, "hide_render", ALLF, ((ALLF < FZ) | (ALLF >= 623)).astype(float))      # while time stands still: a plain mesh, nothing to compute
    b = np.load(D+"break.npz"); nm = "SW_splash_break"; me = mesh(nm, b["v"], d["f"], [w, fm, M.spray()], mi=d["mi"]); [attr(me, k, d[k]) for k in ("milk", "flow")]; [attr(me, k, b[k]) for k in ("cc", "vf", "vc", "tb", "du")]; attr(me, "sb", b["sb"], "FACE"); o = obj(nm, me, c); addgn(o, break_mesh(nm)); key(o, "hide_render", ALLF, ((ALLF < 623) | (ALLF > 631)).astype(float))      # time runs again: the film tears from the top down
    nm = "SW_drops_break"; me = mesh(nm, b["dx"], np.zeros((0, 3), int)); [attr(me, a, b[q]) for a, q in (("vc", "dv"), ("sz", "dz"), ("tb", "dt"), ("du", "dd"))]; o = obj(nm, me, c); addgn(o, break_drops(nm, M.pt_water())); key(o, "hide_render", ALLF, ((ALLF < 623) | (ALLF > 680)).astype(float))
    me = mesh("SW_mist_coronet", d["qwp0"][b["kw"]], np.zeros((0, 3), int)); [attr(me, a, d["qw"+a][b["kw"]]) for a in ("p0", "v0", "te", "sz")]; o = obj("SW_mist_coronet", me, c); addgn(o, bal_points("SW_mist_coronet", M.spray(), None, "SW_ctl5")); key(o, "hide_render", ALLF, (ALLF < 592).astype(float))
    me = mesh("SW_drops_coronet", d["qp0"][b["kq"]], np.zeros((0, 3), int)); [attr(me, a, d["q"+a][b["kq"]]) for a in ("p0", "v0", "te", "sz")]; o = obj("SW_drops_coronet", me, c); addgn(o, bal_points("SW_drops_coronet", M.pt_water(), None, "SW_ctl5")); key(o, "hide_render", ALLF, (ALLF < 592).astype(float))
    lib = bpy.data.collections.new("SW_droplib")
    for i in range(5):
        v, f = ico(4); q = v*(1+.09*fbm(v*1.1+i*5, 2, i)[:, None])*[1, 1, r.uniform(.86, 1.12)]; lib.objects.link(bpy.data.objects.new("SW_drop%d" % i, mesh("SW_drop%d" % i, q, f, [w])))
    d = np.load(D+"stream.npz"); me = mesh("SW_drops_burst", d["bp0"], np.zeros((0, 3), int)); [attr(me, a, d[b]) for a, b in (("p0", "bp0"), ("v0", "bv0"), ("te", "bte"), ("sz", "bsz"))]; o = obj("SW_drops_burst", me, c); addgn(o, bal_points("SW_drops_burst", M.pt_water(), None, "SW_ctl", C.G2)); key(o, "hide_render", ALLF, ((ALLF < 546) | (ALLF > 612)).astype(float))
    big = (d["dsz"]/np.maximum(d["dnear"], 1) > .006) | (d["dsz"] > .35); say("real drops", big.sum(), "point drops", (~big).sum())
    for nm, k, m_, ins in (("SW_drops_near", big, w, lib), ("SW_drops_far", ~big, M.pt_water(), None)):
        me = mesh(nm, d["dp0"][k], np.zeros((0, 3), int)); [attr(me, a, d[b][k]) for a, b in (("p0", "dp0"), ("v0", "dv0"), ("te", "dte"), ("sz", "dsz"))]; o = obj(nm, me, c); addgn(o, bal_points(nm, m_, ins)); key(o, "hide_render", ALLF, vis)
    # one giant drop with the whole city in it hangs beside the lens at the freeze
    cp, cm = C.camera(); i = int(np.nonzero(C.FR == 612)[0][0]); X_ = cp[i]-cm[i][:, 2]*9.5-cm[i][:, 0]*4.6+cm[i][:, 1]*1.6; te_ = 1.55; p_ = C.W+(X_-C.W)*[0, .35, .35]; v_ = (X_-p_-np.array([C.G/2*te_**2, 0, 0]))/te_
    v, f = ico(6); q = v*(1+.060*fbm(v*.9+3, 2, 4)[:, None]+.012*fbm(v*2.7, 2, 6)[:, None])*[.94, 1.03, 1.]; o = obj("SW_giant", mesh("SW_giant", q*3.3, f, [M.water("SW_giantwater", (1, 1, 1), .06)]), c); ag = np.maximum(te_-(C.TF-C.tau(ALLF)), 0); key(o, "location", ALLF, p_+v_*ag[:, None]+np.array([1., 0, 0])*(C.G/2*ag**2)[:, None]); key(o, "scale", ALLF, np.repeat(np.clip(ag*1.4, .01, 1)[:, None], 3, 1)*np.stack([1+.07*np.sin(ag*9), 1-.05*np.sin(ag*9), 1-.03*np.sin(ag*9+1)], -1)); key(o, "hide_render", ALLF, vis)
    # white spray: boiling collar at the sea, and mist torn off the crown
    n_ = 210000; lo = r.random(n_) < .13; rj, vj = C.jets(n_, r, spread=.030); th = r.uniform(0, 2*np.pi, n_); rd = np.stack([0*th, np.cos(th), np.sin(th)], -1); clump = 1+.9*fbm(np.c_[np.cos(th)*3, np.sin(th)*3, 0*th], 4, 5)
    te = np.where(lo, C.TF-r.uniform(0, 1.0, n_)**1.3, C.TF-np.minimum(r.gamma(1.2, .10, n_), .6)); p0 = C.W+np.where(lo[:, None], rd*r.uniform(14, 34, n_)[:, None], rj)+[3, 0, 0]
    v0 = np.where(lo[:, None], np.array([-1., 0, 0])*(r.gamma(2.0, 11., n_)*np.maximum(clump, .15))[:, None]+rd*r.gamma(2., 9., n_)[:, None]+r.normal(0, 2.5, (n_, 3)), vj); at_ = lambda tt: (lambda a_: p0+v0*a_[:, None]+np.array([1., 0, 0])*(C.G2/2*a_**2)[:, None])(np.maximum(te-(C.TF-tt), 0))
    P_ = C.camera()[0]; dn = np.full(n_, 1e9)
    for f_ in range(548, 612, 2): dn = np.minimum(dn, np.linalg.norm(at_(float(C.tau(np.array([f_]))[0]))-P_[C.FR == f_][0], axis=1)-(0 if f_ < 590 else 5))
    g = (dn > 9) & (at_(C.TF-.04)[:, 0] > -.5); sz = np.clip(.058*np.exp(r.normal(0, .55, n_)), .018, .24); me = mesh("SW_spray", p0[g], np.zeros((0, 3), int)); [attr(me, a, b[g]) for a, b in (("p0", p0), ("v0", v0), ("te", te), ("sz", sz))]; o = obj("SW_spray", me, c); addgn(o, bal_points("SW_spray", M.spray(), None, "SW_ctl", C.G2)); key(o, "hide_render", ALLF, ((ALLF < 546) | (ALLF > 612)).astype(float))

    # burst round the second whale
    n_ = 150000; th = r.uniform(0, 6.283, n_); rd = np.stack([0*th, np.cos(th), np.sin(th)], -1); cl = np.maximum(1+.9*fbm(np.c_[np.cos(th)*3, np.sin(th)*3, 0*th], 4, 15), .12); te = C.TF-r.gamma(1.4, .35, n_); p0 = C.W2+rd*r.uniform(8, 28, n_)[:, None]; v0 = np.array([-1., 0, 0])*(r.gamma(2.4, 13., n_)*cl)[:, None]+rd*r.gamma(2.2, 6.5, n_)[:, None]+r.normal(0, 2., (n_, 3)); q_, u_ = C.jets(n_, r, 80, .03, 78); jt = r.random(n_) < .82; te = np.where(jt, C.TF-r.gamma(1.5, .22, n_), te); p0[jt] = (C.W2+q_*1.05)[jt]; v0[jt] = u_[jt]*np.array([1.12, .80, .80]); v0[~jt] *= np.array([.9, 1.25, 1.25]); me = mesh("SW_spray2", p0, np.zeros((0, 3), int)); [attr(me, a, q) for a, q in (("p0", p0), ("v0", v0), ("te", te), ("sz", np.clip(.115*np.exp(r.normal(0, .62, n_)), .035, .7)))]; o = obj("SW_spray2", me, c); addgn(o, bal_points("SW_spray2", M.spray(), None, "SW_ctl4", 55.)); key(o, "hide_render", ALLF, (C.w2s(ALLF) < 548).astype(float))

def portals():
    sys.path.append(P+r"\shared"); import portal; cm = bpy.data.objects["SW_cam"]
    d = portal.add_exit(691, C.DROP.tolist(), C.DROP_R, cm); print("  exit", d); portal.add_burst(cm, 421, scale=1.5); t, n, gi = gn("SW_skinfix"); z_ = n.m("MULTIPLY", n.m("MAXIMUM", nattr(n, "side", False), 0.), .035); so = n("GeometryNodeSetPosition", out=None); n.put(so.inputs["Geometry"], gi); n.put(so.inputs["Offset"], n("ShaderNodeCombineXYZ", 0., 0., z_)); gnout(n, so.outputs[0]); addgn(bpy.data.objects["PORTAL_skin_421"], t)      # the front of the water skin always stays in front of its back: where they crossed there were cracks, where they coincided (412) the picture went dark

PARTS = os.environ.get("SW_PARTS", "ocean,city,falls,ship,gulls,whale,splash,portals").split(",")
controls(); camera(); world()
for p_, f_ in (("ocean", ocean), ("city", city), ("falls", falls), ("ship", ship), ("gulls", gulls), ("whale", whale), ("splash", splash), ("portals", portals)):
    if p_ in PARTS: f_(); say(p_)
A_ = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []; REL = os.path.basename(__file__) == "build.py"; out = A_[0] if A_ and A_[0] else os.path.join(HERE, "seawall.blend" if REL else "seawall_dev.blend")
if REL:
    bpy.data.orphans_purge(do_recursive=True); bpy.ops.file.pack_all(); print("NOT PACKED:", [i.name for i in bpy.data.images if i.source == "FILE" and not i.packed_file and "plates" not in i.filepath], "LIBS:", len(bpy.data.libraries))
for i in bpy.data.images:      # plates stay outside the file: absolute paths, so the file may be moved
    if i.source in ("FILE", "SEQUENCE") and i.filepath and not i.packed_file: i.filepath = os.path.normpath(bpy.path.abspath(i.filepath)); print("OUTSIDE", i.filepath, os.path.exists(i.filepath))
bpy.ops.wm.save_as_mainfile(filepath=out, compress=False, relative_remap=False); say("saved", out)
