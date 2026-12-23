"""Real sky, cloud sea and sun for World Slices XL.  Owner: agent 1.

  import envlib; envlib.use(sc, az=285, el=14, sun=5.5, sky=0.07, exposure=0.0)     # links world/env.blend into any scene
Same signature and light levels as wscommon.look(), so a country tuned with shoot.py keeps its exposure.
Quick stills with it: tools/shoot.py arguments, but run world/shoot_env.py instead.
"""
import os, sys, math
import bpy
from mathutils import Vector
import wscommon as ws
sys.path.insert(0, os.path.join(ws.ROOT, "shared"))
from ntree import NT, material

NIGHT = ((.0026, .0060, .0185), (.012, .020, .044), (.34, .115, .034))                   # zenith, horizon, afterglow towards the sun (radiance)
BLEND = os.path.join(ws.ROOT, "world", "env.blend")
RING = dict(near=dict(w=40., d=.050, n=26., amp=.36, e=.13), mid=dict(w=90., d=.030, n=70., amp=.34, e=.13), far=dict(w=220., d=.012, n=210., amp=.30, e=.14), tower=dict(w=55., d=.050, n=50., amp=.38, e=.11), puff=dict(w=22., d=.055, n=20., amp=.44, e=.16))


def sun_dir(az, el):
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))


def sun_color(el):
    warm = min(1.0, max(0.0, (el - 2) / 40))
    return (1.0, 0.68 + 0.27 * warm, 0.42 + 0.46 * warm)                     # same as wscommon.look


def build_world():
    w = bpy.data.worlds.new("WS_WORLD"); w.use_nodes = True
    t = NT(w.node_tree)
    out, bg, tex = t.n("OutputWorld"), t.n("Background", name="WS_BG"), t.n("TexSky", name="WS_SKYTEX")
    kinds = [i.identifier for i in tex.bl_rna.properties["sky_type"].enum_items]
    tex.sky_type = next(k for k in ("MULTIPLE_SCATTERING", "NISHITA", "SINGLE_SCATTERING") if k in kinds)
    tex.sun_disc = False
    d = t.n("TexCoord").outputs["Generated"]
    sd = t.n("CombineXYZ", name="WS_SUNDIR"); sd.inputs[0].default_value = 1
    rot = t.n("VectorRotate", rotation_type="Z_AXIS", name="WS_CIRRUS_ROT"); t.l(d, rot.inputs["Vector"])
    im = t.n("TexEnvironment", name="WS_CIRRUS"); t.l(rot.outputs[0], im.inputs[0])
    lp = t.n("LightPath")
    cs = t.m("MAXIMUM", t.v("DOT_PRODUCT", d, sd.outputs[0]), 0.)
    z = t.n("SeparateXYZ"); t.l(d, z.inputs[0])
    ci = t.m("MULTIPLY", im.outputs[0], t.val("WS_CIRRUS_AMOUNT", 1.3))
    ci = t.m("MULTIPLY", ci, t.m("MAXIMUM", lp.outputs["Is Camera Ray"], lp.outputs["Is Glossy Ray"]))
    # ice cloud: white-gold, strongly forward scattering, so it burns near the sun and stays pale away from it
    glow = t.m("ADD", t.m("ADD", 5.5, t.m("MULTIPLY", t.m("POWER", cs, 6.), 9.)), t.m("MULTIPLY", t.m("POWER", cs, 90.), 30.))
    cc = t.v("SCALE", t.rgb("WS_CIRRUS_COLOR", (1.0, .84, .68)), glow)
    col = t.mix(ci, tex.outputs[0], cc)
    t.l(col, bg.inputs[0])
    # the fold: dusk (last light at the sun's side) turning into a clear deep night, stars and Milky Way on the whole sphere, also below the horizon
    ng = t.val("WS_NIGHT", 0.); dusk = t.m("MINIMUM", t.mul(ng, t.m("SUBTRACT", 1., ng), 4.), 1.); dk = t.ramp(ng, .45, 1., 1., 0.)
    s_ = t.sep(sd.outputs[0]); hz = t.v("NORMALIZE", t.xyz(s_[0], s_[1], 0.)); side = t.m("MAXIMUM", t.v("DOT_PRODUCT", d, hz), 0.); up = t.m("ABSOLUTE", z.outputs[2]); low = t.m("EXPONENT", t.mul(up, -5.))
    n = t.mix(t.mul(low, t.add(.30, t.mul(dk, .70))), NIGHT[0], NIGHT[1]); g = t.mul(t.m("POWER", side, 2.), t.m("EXPONENT", t.mul(up, -9.)), dk); n = t.v("ADD", n, t.v("SCALE", t.rgb("WS_AFTERGLOW", NIGHT[2]), g))
    rn = t.n("VectorRotate", rotation_type="EULER_XYZ", name="WS_STARS_ROT"); t.l(d, rn.inputs["Vector"]); ns = t.n("TexEnvironment", name="WS_NIGHTSKY"); t.l(rn.outputs[0], ns.inputs[0]); q = t.v("MULTIPLY", ns.outputs[0], ns.outputs[0]); q = t.v("MAXIMUM", t.v("SUBTRACT", t.v("MULTIPLY", q, (1.02, 1., 1.06)), (.017, .016, .014)), (0., 0., 0.))
    st = t.v("SCALE", q, t.val("WS_STARS", .62))
    for sc_, rad, pw, k in ((60., .055, 22., 9.),):                                       # a few crisp bright ones on top of the photograph
        v = t.n("TexVoronoi", feature="F1"); t.l(d, v.inputs["Vector"]); v.inputs["Scale"].default_value = sc_; r = t.sep(v.outputs["Color"]); b = t.mul(t.ramp(v.outputs["Distance"], rad, rad * .25), t.m("POWER", r[0], pw), k); st = t.v("ADD", st, t.v("SCALE", t.mix(r[1], (1., .80, .62), (.70, .84, 1.)), b))
    n = t.v("ADD", n, t.v("SCALE", st, t.mul(t.ramp(ng, .30, .95), lp.outputs["Is Camera Ray"])))
    nb = t.n("Background", name="WS_BG_NIGHT"); t.l(n, nb.inputs[0]); t.l(t.mixs(ng, bg.outputs[0], nb.outputs[0]), out.inputs[0])
    return w


def cloud_material(ring):
    p = RING[ring]
    m = bpy.data.materials.new("WS_CLOUD_" + ring); m.use_nodes = True
    t = NT(m.node_tree)
    out, at = t.n("OutputMaterial"), t.n("Attribute", attribute_name="density")
    tc = t.n("TexCoord").outputs["Object"]
    w = t.val("WS_CLOUD_W", 0.)                                               # slow boil, keyed over the film
    nz = t.noise(tc, 1 / p["n"], 3 if ring == "near" else 2, .6, w=w)
    big = t.noise(tc, 1 / 1700., 1, .5)
    fz = t.ramp(big, .4, .62)                                                 # 0 crisp cumulus, 1 soft fuzzy sheet
    s = t.m("ADD", at.outputs["Fac"], t.m("MULTIPLY", t.m("SUBTRACT", nz, .5), p["amp"]))
    e = t.m("MULTIPLY_ADD", fz, .16, p["e"])
    d = t.ramp(s, t.m("SUBTRACT", .5, e), t.m("ADD", .5, e))
    d = t.m("MULTIPLY", d, t.m("MULTIPLY", t.m("SUBTRACT", 1., t.m("MULTIPLY", fz, .55)), p["d"]))
    d = t.m("MULTIPLY", d, t.val("WS_CLOUD_FADE", 1.))
    lp = t.n("LightPath")
    # light goes deeper than single scattering allows: shadow rays see a thinner cloud, which stands in for multiple scattering
    ds = t.m("MULTIPLY", d, t.m("SUBTRACT", 1., t.m("MULTIPLY", lp.outputs["Is Shadow Ray"], 1 - .30)))
    sc = t.n("VolumeScatter"); sc.inputs["Color"].default_value = (1, 1, 1, 1); sc.inputs["Anisotropy"].default_value = 0
    t.l(ds, sc.inputs["Density"]); t.l(t.rgb("WS_CLOUD_COLOR", (.62, .42, .27)), sc.inputs["Color"])
    em = t.n("Emission"); t.l(t.rgb("WS_CLOUD_AMB", (.30, .42, .70)), em.inputs[0]); t.l(t.m("MULTIPLY", d, t.val("WS_CLOUD_AMBS", .03)), em.inputs[1])
    ad = t.n("AddShader"); t.l(sc.outputs[0], ad.inputs[0]); t.l(em.outputs[0], ad.inputs[1]); t.l(ad.outputs[0], out.inputs["Volume"])
    return m


def settings(sc, step=5.0):
    """Ray-marched volumes with long jittered steps: 5x cheaper than the default and no visible difference on this sea."""
    sc.cycles.volume_biased, sc.cycles.volume_step_rate, sc.cycles.volume_bounces = True, step, max(1, sc.cycles.volume_bounces)


def load(sc=None):
    """Link the environment once. Returns the collection."""
    sc = sc or bpy.context.scene
    if not bpy.data.collections.get("WS_ENV"):
        with bpy.data.libraries.load(BLEND, link=False) as (a, b):
            b.collections, b.worlds = ["WS_ENV"], ["WS_WORLD"]
        for v in bpy.data.volumes:
            if v.name.startswith("WS_CLOUD"):
                v.filepath = os.path.join(ws.ROOT, "world", "cache", os.path.basename(v.filepath.replace("\\", "/")))
        for f in ("cirrus.png", "nightsky.png"):
            im = bpy.data.images.get(f)
            if im: im.filepath = os.path.join(ws.ROOT, "world", "cache", f)
    c = bpy.data.collections["WS_ENV"]
    if c.name not in sc.collection.children: sc.collection.children.link(c)
    return c


def use(sc, cc=None, az=285.0, el=14.0, sun=5.5, sky=0.07, exposure=0.0, clouds=True):
    ob = ws.look(sc, cc, az, el, sun, sky, exposure, clouds=False)            # the shared sun and view transform
    c = load(sc)
    old = sc.world; sc.world = bpy.data.worlds["WS_WORLD.001"] if "WS_WORLD.001" in bpy.data.worlds else next(w for w in bpy.data.worlds if w.node_tree.nodes.get("WS_CIRRUS"))
    set_sky(sc.world, az, el, sky)
    for o in c.objects:
        if o.name.startswith("WS_CLOUD"): o.hide_render = not clouds
    settings(sc)
    return ob


def sky_el(el):
    """The sky is painted for a lower sun than the lamp: peach horizon and deep blue zenith, while shadows keep a useful length."""
    return el * SKY_LOW if el > 4.2 else max(-6., 1.5 + (el - 4.2) * .615)


def sky_gain(el):
    """Measured: brings the light a white card receives from this sky back to wscommon.look()."""
    x = (8, 14, 20, 32); y = (1.96, 1.86, 1.70, 1.53); el = min(32, max(8, el))
    i = next(k for k in range(3) if el <= x[k + 1])
    return y[i] + (y[i + 1] - y[i]) * (el - x[i]) / (x[i + 1] - x[i])


SKY_LOW, AEROSOL, AIR = .36, 1.2, 1.0


def set_sky(w, az, el, sky):
    n = w.node_tree.nodes
    n["WS_SKYTEX"].sun_elevation, n["WS_SKYTEX"].sun_rotation = math.radians(sky_el(el)), math.radians(az)
    n["WS_SKYTEX"].aerosol_density, n["WS_SKYTEX"].air_density = AEROSOL, AIR
    n["WS_BG"].inputs[1].default_value = sky * sky_gain(el)
    for i, v in enumerate(sun_dir(az, el)): n["WS_SUNDIR"].inputs[i].default_value = v
