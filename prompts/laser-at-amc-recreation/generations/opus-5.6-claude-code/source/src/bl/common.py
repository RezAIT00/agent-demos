"""Shared headless-Blender setup.  Blender frame n == film frame n.
Screen calibration: camera at (0,-10,0) looking +Y; at y=0 one world unit = 100 reference pixels of a 1204-wide frame.
  at(xu, yu, y=0) gives the world point seen at reference pixel (xu,yu), at depth y."""
import bpy, sys, os, math, time
import numpy as np
if sys.platform == 'win32':
    import ctypes; k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).replace('\\', '/')
sys.path.insert(0, ROOT + '/src')
from mathutils import Vector, Matrix, Euler, Quaternion
def args(): return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def setup(samples=96, bounces=12, trans=12, blur=True, w=2560, h=1072, scale=100, thresh=.02, clamp=8., transp=True):
    s = bpy.context.scene; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'
    p.refresh_devices() if hasattr(p, 'refresh_devices') else p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'GPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = thresh; c.use_denoising = True; c.denoiser = 'OPTIX'
    if hasattr(c, 'denoising_use_gpu'): c.denoising_use_gpu = True
    c.max_bounces = bounces; c.transmission_bounces = trans; c.transparent_max_bounces = 24; c.glossy_bounces = 6; c.diffuse_bounces = 4; c.volume_bounces = 0; c.sample_clamp_indirect = clamp; c.sample_clamp_direct = 0; c.caustics_refractive = True; c.caustics_reflective = False; c.blur_glossy = .3
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, scale; s.render.fps = 24; s.render.film_transparent = transp; c.film_transparent_glass = False
    s.render.use_motion_blur = blur; s.render.motion_blur_shutter = .5; s.render.use_persistent_data = True; s.render.motion_blur_position = 'START'
    i = s.render.image_settings
    if hasattr(i, 'media_type'): i.media_type = 'IMAGE'
    i.file_format = 'OPEN_EXR'; i.color_mode = 'RGBA'; i.color_depth = '16'; i.exr_codec = 'DWAA'
    print('RENDER DEVICE:', c.device, [d.name for d in p.devices if d.use], flush=True); return s
def world(col=(0, 0, 0), strength=1.):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = strength; return w
def camera(loc=(0, -10, 0), lens=None, fstop=None, focus=10.):
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; o.location = loc; o.rotation_euler = (math.pi / 2, 0, 0); c.sensor_width = 36; c.lens = lens or 36 * 10 / 12.04; c.clip_start = .01; c.clip_end = 500
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus; c.dof.aperture_blades = 0
    return o
def at(xu, yu, y=0.):
    k = (y + 10) / 10; return Vector(((xu - 602) / 100 * k, y, (252 - yu) / 100 * k))
def render(name, frames, over=False):
    s = bpy.context.scene; d = f'{ROOT}/work/bl/{name}'; os.makedirs(d, exist_ok=True); t0 = time.time(); n = 0
    for f in frames:
        p = f'{d}/{f:04d}.exr'
        if os.path.exists(p) and not over: continue
        if time.time() - t0 > float(os.environ.get('TURN', '520')): print('TURN OVER, resume later'); return False
        s.frame_set(f); s.render.filepath = d + f'/tmp_{f:04d}.exr'; bpy.ops.render.render(write_still=True); os.replace(d + f'/tmp_{f:04d}.exr', p); n += 1; print(f'{name} {f} {(time.time()-t0)/n:.1f}s/frame', flush=True)
    print('ALL DONE', name, flush=True); return True
def frames(a):
    r = []
    for p in a.split(','):
        if '-' in p: q = p.split(':'); x, y = map(int, q[0].split('-')); r += list(range(x, y + 1, int(q[1]) if len(q) > 1 else 1))
        else: r.append(int(p))
    return r
# ---- meshes
def mesh(name, V, F, mat=None, uv=None, smooth=True, attrs=None, coll=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); m.update()
    if uv is not None:
        l = m.uv_layers.new(name='uv'); ix = np.empty(len(m.loops), 'i4'); m.loops.foreach_get('vertex_index', ix); l.data.foreach_set('uv', np.asarray(uv, 'f4')[ix].ravel())
    for k, v in (attrs or {}).items(): a = m.attributes.new(k, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, 'f4'))
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    o = bpy.data.objects.new(name, m); (coll or bpy.context.collection).objects.link(o)
    if mat: m.materials.append(mat)
    return o
def grid(P):
    """(a,b,3) -> verts, faces, uv"""
    a, b, _ = P.shape; i = np.arange(a * b).reshape(a, b); F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); u, v = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); return P.reshape(-1, 3), F, np.stack([u, v], -1).reshape(-1, 2)
def tubes(name, paths, radius, mat=None, res=3, tip=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1.; c.bevel_resolution = res; c.use_fill_caps = True
    for j, p in enumerate(paths):
        s = c.splines.new('POLY'); s.points.add(len(p) - 1); s.points.foreach_set('co', np.c_[np.asarray(p, 'f4'), np.ones(len(p), 'f4')].ravel()); r = radius[j] if isinstance(radius, (list, tuple)) or np.ndim(radius) else radius; s.points.foreach_set('radius', np.broadcast_to(np.asarray(r, 'f4'), (len(p),)).copy()); s.use_smooth = True
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o)
    if mat: c.materials.append(mat)
    return o
def light(name, loc, target, energy, col, size=1., kind='AREA', shape='DISK', cam=False, spread=None):
    l = bpy.data.lights.new(name, kind); l.energy = energy; l.color = col; o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o); o.location = loc
    if kind == 'AREA': l.shape = shape; l.size = size
    else: l.shadow_soft_size = size
    if spread and kind == 'AREA': l.spread = spread
    if target is not None: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = cam; return o
def key(o, path, kv, idx=-1, interp=None):
    for f, v in kv:
        if idx < 0: setattr(o, path, v); o.keyframe_insert(path, frame=f)
        else: getattr(o, path)[idx] = v; o.keyframe_insert(path, index=idx, frame=f)
def fcurves(o):
    a = o.animation_data.action
    try: return list(a.fcurves)
    except Exception: return [c for l in a.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
# ---- node helper
class NT:
    def __init__(s, name, kind='mat'):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial'); s.vals = {}
    def n(s, typ, out=0, props=None, **inp):
        x = s.t.nodes.new('ShaderNode' + typ)
        for k, v in (props or {}).items(): setattr(x, k, v)
        for k, v in inp.items():
            i = None
            if k.startswith('i') and k[1:].isdigit(): i = x.inputs[int(k[1:])]
            else:
                nm = k.replace('_', ' ')
                i = next((q for q in x.inputs if q.name.lower() == nm.lower() and q.enabled), None)
                if i is None: raise KeyError(f'{typ}: {k} not in {[q.name for q in x.inputs]}')
            s.set(i, v)
        s.last = x; return x.outputs[out] if isinstance(out, int) else x.outputs[out]
    def set(s, i, v):
        if hasattr(v, 'is_output') and v.is_output: s.t.links.new(v, i)
        elif isinstance(v, (tuple, list)):
            if i.type == 'RGBA' and len(v) == 3: v = (*v, 1)
            i.default_value = v
        else: i.default_value = v
    def m2(s, op, a, b=0., c=None, clamp=False):
        x = s.t.nodes.new('ShaderNodeMath'); x.operation = op; x.use_clamp = clamp; s.set(x.inputs[0], a); s.set(x.inputs[1], b)
        if c is not None: s.set(x.inputs[2], c)
        return x.outputs[0]
    def mul(s, a, b): return s.m2('MULTIPLY', a, b)
    def add(s, a, b): return s.m2('ADD', a, b)
    def sub(s, a, b): return s.m2('SUBTRACT', a, b)
    def pow(s, a, b): return s.m2('POWER', a, b)
    def ramp(s, f, *st, mode='LINEAR'):
        x = s.t.nodes.new('ShaderNodeValToRGB'); s.set(x.inputs[0], f); e = x.color_ramp; e.interpolation = mode
        while len(e.elements) < len(st): e.elements.new(.5)
        for q, (p, c) in zip(e.elements, st): q.position = p; q.color = (*c, 1) if np.ndim(c) and len(c) == 3 else ((c, c, c, 1) if not np.ndim(c) else c)
        return x.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode; s.set(x.inputs[0], f); s.set(x.inputs[6], a); s.set(x.inputs[7], b); return x.outputs[2]
    def map(s, v, a, b, c=0., d=1., smooth=True):
        x = s.t.nodes.new('ShaderNodeMapRange'); x.interpolation_type = 'SMOOTHSTEP' if smooth else 'LINEAR'; s.set(x.inputs[0], v)
        for i, q in enumerate((a, b, c, d)): s.set(x.inputs[1 + i], q)
        return x.outputs[0]
    def val(s, name, v=0.):
        x = s.t.nodes.new('ShaderNodeValue'); x.name = name; x.outputs[0].default_value = v; s.vals[name] = x.outputs[0]; return x.outputs[0]
    def anim(s, name, kv):
        for f, v in kv: s.vals[name].default_value = v; s.vals[name].keyframe_insert('default_value', frame=f)
    def uv(s): x = s.t.nodes.new('ShaderNodeUVMap'); x.uv_map = 'uv'; return x.outputs[0]
    def sep(s, v): x = s.t.nodes.new('ShaderNodeSeparateXYZ'); s.set(x.inputs[0], v); return x.outputs
    def comb(s, a, b, c=0.): x = s.t.nodes.new('ShaderNodeCombineXYZ'); [s.set(x.inputs[i], v) for i, v in enumerate((a, b, c))]; return x.outputs[0]
    def noise(s, vec, scale=5., detail=4., rough=.5, dist=0.): return s.n('TexNoise', Vector=vec, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
    def attr(s, name): x = s.t.nodes.new('ShaderNodeAttribute'); x.attribute_name = name; return x.outputs['Fac']
    def emis(s, c, st=1.): return s.n('Emission', Color=c, Strength=st)
    def adds(s, *a):
        r = a[0]
        for b in a[1:]: x = s.t.nodes.new('ShaderNodeAddShader'); s.t.links.new(r, x.inputs[0]); s.t.links.new(b, x.inputs[1]); r = x.outputs[0]
        return r
    def mixs(s, f, a, b): x = s.t.nodes.new('ShaderNodeMixShader'); s.set(x.inputs[0], f); s.t.links.new(a, x.inputs[1]); s.t.links.new(b, x.inputs[2]); return x.outputs[0]
    def fresnel(s, ior=1.45): return s.n('Fresnel', IOR=ior)
    def facing(s, blend=.5): return s.n('LayerWeight', out='Facing', Blend=blend)
    def bump(s, h, st=.3, d=.02): return s.n('Bump', Strength=st, Distance=d, Height=h)
    def done(s, surf, vol=None, disp=None):
        s.t.links.new(surf, s.out.inputs['Surface'])
        if vol: s.t.links.new(vol, s.out.inputs['Volume'])
        return s.m
def finish(name, fr, sc, sp):
    """tests (scale<100 or samples<100) go to work/bl/<name>_t and overwrite; finals to work/bl/<name>, resumable"""
    t = sc < 100 or sp < 100; render(name + ('_t' if t else ''), fr, over=t or bool(os.environ.get('FORCE')))      # FORCE=1 renders finished frames again

def affine(name, objs, kv):
    """exact affine animation (with shear) through geometry nodes: kv = [(frame, a, b, n, t)], p = x*a + y*b + z*n + t.  Deformation motion blur works."""
    g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = g.nodes.new; L = g.links.new; i, o, sp, pos = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeSetPosition'), N('GeometryNodeInputPosition'); sx = N('ShaderNodeSeparateXYZ'); L(pos.outputs[0], sx.inputs[0]); acc = None; V = []
    for k in range(4):
        v = N('FunctionNodeInputVector'); V.append(v); q = v.outputs[0]
        if k < 3: m = N('ShaderNodeVectorMath'); m.operation = 'SCALE'; L(q, m.inputs[0]); L(sx.outputs[k], m.inputs['Scale']); q = m.outputs[0]
        if acc is None: acc = q
        else: a = N('ShaderNodeVectorMath'); a.operation = 'ADD'; L(acc, a.inputs[0]); L(q, a.inputs[1]); acc = a.outputs[0]
    L(i.outputs[0], sp.inputs['Geometry']); L(acc, sp.inputs['Position']); L(sp.outputs[0], o.inputs[0])
    for f, *q in kv:
        for v, c in zip(V, q): v.vector = tuple(float(x) for x in c); v.keyframe_insert('vector', frame=f)
    for ob in objs: md = ob.modifiers.new('aff', 'NODES'); md.node_group = g

def dispersive(name, tint=(1, 1, 1), ior=1.52, spread=.045, rough=0., bump=0., bscale=2., chips=0., emis=None):
    """glass with real colour dispersion: three pure-colour refractions with different IORs, plus one white reflection"""
    m = NT(name); co = m.n('TexCoord', out='Object'); nm = None
    if bump > 0 or chips > 0:
        n1 = m.noise(co, bscale, 5., .58, .6); h = m.mul(n1, bump)
        if chips > 0: v = m.n('TexVoronoi', out='Color', Vector=co, Scale=bscale * 2.2); h = m.add(h, m.mul(m.n('RGBToBW', Color=v), chips))
        nm = m.bump(h, 1., .08)
    kw = dict(Normal=nm) if nm is not None else {}
    fr = m.n('Fresnel', IOR=ior, **kw); R = None
    for i, c in enumerate(((1, 0, 0), (0, 1, 0), (0, 0, 1))):
        g = m.n('BsdfRefraction', Color=tuple(a * b for a, b in zip(c, tint)), Roughness=rough, IOR=ior + spread * (i - 1), **kw); R = g if R is None else m.adds(R, g)
    s = m.mixs(fr, R, m.n('BsdfGlossy' if False else 'BsdfAnisotropic', Color=(1, 1, 1), Roughness=rough + .005, **kw))
    if emis: s = m.adds(s, emis(m, co))
    return m.done(s)
def card(loc, target, size, col, strength, tex=0., anim=None):
    """emissive light card: seen by the glass, not by the camera"""
    m = NT('card'); st = m.val('s', strength); c = col
    e = m.emis(c, st)
    if tex: uv = m.uv(); n = m.noise(uv, 3., 4.); e = m.emis(c, m.mul(st, m.map(n, .5 - .35 * (1.01 - tex), .5 + .35 * (1.01 - tex), .05, 1.3)))
    if anim: m.anim('s', anim)
    m.done(e); w, h = size; o = mesh('card', [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], m.m, [(0, 0), (1, 0), (1, 1), (0, 1)], smooth=False)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('Z', 'Y').to_euler(); o.visible_camera = False; o.visible_shadow = False; return o
def prism(name, p0, p1, R, mat, seed=0, sides=6, flat=.6, cut=.5, bevel=.02, chip=0., up=None, taper=(1., 1.)):
    """cut crystal bar from p0 to p1 (world), half-thickness R, with obliquely chiselled ends"""
    r = np.random.RandomState(seed); p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L = np.linalg.norm(d); d /= L; a = np.sort((np.arange(sides) + r.uniform(-.28, .28, sides)) / sides * 6.283); u = np.cross(d, [0, 1, 0] if up is None else up); u /= np.linalg.norm(u); v = np.cross(d, u); ro = r.uniform(-.5, .5); u, v = u * math.cos(ro) + v * math.sin(ro), v * math.cos(ro) - u * math.sin(ro)
    ring = np.stack([np.cos(a) * R * r.uniform(.85, 1.15, sides), np.sin(a) * R * flat * r.uniform(.85, 1.15, sides)], 1); V = []; nseg = 5
    c0, c1 = r.uniform(-1, 1, 2) * cut, r.uniform(-1, 1, 2) * cut
    for i in range(nseg):
        t = i / (nseg - 1); tp = taper[0] * (1 - t) + taper[1] * t
        for q in ring: x = t * L + (q @ c0 if i == 0 else q @ c1 if i == nseg - 1 else 0) + r.normal(0, chip) * R; q2 = q * tp * (1 + r.normal(0, chip * .5)); V.append(p0 + d * x + u * q2[0] + v * q2[1])
    F = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(nseg - 1) for j in range(sides)] + [tuple(range(sides))[::-1], tuple(range((nseg - 1) * sides, nseg * sides))]
    o = mesh(name, V, F, mat, smooth=False)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .3
    return o

def ice(name, cols=((.02, .0, .03), (.45, .02, .22), (1., .35, .75), (1., .88, 1.)), gain=3., rough=0., ior=1.5, spread=.04, scale=1., tint=(1, 1, 1), bump=.4, seed=0., lo=.42):
    """fractured crystal: dispersive glass plus light caught on internal fracture planes (per-face weight in attribute 'gl', bar coordinates in 'al','ac')"""
    m = NT(name); co = m.n('TexCoord', out='Object'); a, c = m.attr('al'), m.attr('ac'); v = m.comb(m.mul(a, .9 * scale), m.mul(c, 2.6 * scale), seed); w = m.n('VectorMath', props=dict(operation='ADD'), i0=v, i1=m.n('VectorMath', props=dict(operation='SCALE'), i0=m.n('TexNoise', out='Color', Vector=v, Scale=2.2, Detail=3.), Scale=.55))
    vm = lambda op, x, y, out=0: m.n('VectorMath', out=out, props=dict(operation=op), i0=x, i1=y)
    def facets(vec, sc):                                              # flat planes: every cell is a tilted facet with its own gradient
        t = m.t.nodes.new('ShaderNodeTexVoronoi'); m.set(t.inputs['Vector'], vec); t.inputs['Scale'].default_value = sc; col, pos = t.outputs['Color'], t.outputs['Position']; loc = vm('SUBTRACT', vec, pos); dr = vm('SUBTRACT', col, (.5, .5, .5)); g = vm('DOT_PRODUCT', loc, dr, 'Value'); return m.n('RGBToBW', Color=col), m.mul(g, sc * 1.6)
    v2 = vm('ADD', v, m.n('VectorMath', props=dict(operation='SCALE'), i0=m.n('TexNoise', out='Color', Vector=v, Scale=5., Detail=2.), Scale=.07))
    c1, g1 = facets(v2, 1.1); c2, g2 = facets(v2, 2.9); ed = m.n('TexVoronoi', out='Distance', props=dict(feature='DISTANCE_TO_EDGE'), Vector=v2, Scale=1.1); n = m.noise(w, .9, 3., .55)
    h = m.add(m.add(m.add(m.mul(c1, .50), m.mul(g1, .55)), m.add(m.mul(c2, .22), m.mul(g2, .25))), m.mul(n, .50)); vein = m.map(ed, 0., .02, 1., 0.); e = m.pow(m.map(h, lo, 1.0, 0., 1., False), 2.2); e = m.add(e, m.mul(vein, .03)); col = m.ramp(m.map(h, lo, 1.0, 0., 1., False), (.0, cols[0]), (.30, cols[1]), (.62, cols[2]), (.95, cols[3]))
    nm = m.bump(m.add(m.mul(c1, bump), m.mul(n, bump * .6)), 1., .06); kw = dict(Normal=nm); fr = m.n('Fresnel', IOR=ior, **kw); R = None
    for i, k in enumerate(((1, 0, 0), (0, 1, 0), (0, 0, 1))): g = m.n('BsdfRefraction', Color=tuple(p * q for p, q in zip(k, tint)), Roughness=rough, IOR=ior + spread * (i - 1), **kw); R = g if R is None else m.adds(R, g)
    s = m.mixs(fr, R, m.n('BsdfAnisotropic', Color=(1, 1, 1), Roughness=.01, **kw)); return m.done(m.adds(s, m.emis(col, m.mul(m.mul(e, m.attr('gl')), gain))))
def edge(name, col=(1., .72, .95), gain=3.):
    m = NT(name); co = m.n('TexCoord', out='Object'); n = m.noise(co, 1.6, 3., .6); m.done(m.adds(m.emis(col, m.mul(m.pow(m.map(n, .42, .75), 1.5), gain)), m.n('BsdfAnisotropic', Color=(.8, .8, .8), Roughness=.05))); return m.m
def bar(name, p0, p1, sec, gl, mat, edgem=None, c0=(0, 0), c1=(0, 0), bevel=.012, taper=(1., 1.), chip=.0, seed=0, nseg=6):
    """prism with an explicit cross-section sec=[(across, towards camera)...] and per-side glow weights; 'across' is to the right of travel as seen on screen"""
    r = np.random.RandomState(seed); p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L = np.linalg.norm(d); d /= L; v = np.array([0, -1., 0]); v -= d * (v @ d); v /= np.linalg.norm(v); u = np.cross(v, d); V, al, ac = [], [], []; k = len(sec)
    for i in range(nseg):
        t = i / (nseg - 1); tp = taper[0] * (1 - t) + taper[1] * t
        for q in sec: x = t * L + (q[0] * c0[0] + q[1] * c0[1] if i == 0 else q[0] * c1[0] + q[1] * c1[1] if i == nseg - 1 else 0); a, b = q[0] * tp + r.normal(0, chip), q[1] * tp + r.normal(0, chip); V.append(p0 + d * x + u * a + v * b); al.append(x); ac.append(a + b * .7)
    F = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(nseg - 1) for j in range(k)]; W = [gl[j] for i in range(nseg - 1) for j in range(k)]; F += [tuple(range(k))[::-1], tuple(range((nseg - 1) * k, nseg * k))]; W += [.6, .6]
    o = mesh(name, V, F, mat, smooth=False, attrs=dict(al=np.array(al) + seed * 3.7, ac=np.array(ac) + seed * 1.3)); a = o.data.attributes.new('gl', 'FLOAT', 'FACE'); a.data.foreach_set('value', np.array(W, 'f4'))
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = .3
        if edgem: o.data.materials.append(edgem); b.material = 1
    return o
