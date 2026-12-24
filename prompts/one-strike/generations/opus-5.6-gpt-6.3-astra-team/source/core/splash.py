"""SPLASH: all big water. Owner: SPLASH.   import splash
splash.clash(S)                       standing splashes round the feet for S09 (cast glass, creeping on CAM's clock). Call after S.env() and S.camera().
splash.mask(S)                        S10: two thin crowns at the strikes f57.6 and f65.4, drops fly on for 14 frames
splash.ply_sequence / mist / cut_hole / water_material: the pieces used by shots/S05.py.   Everything is a pure function of the frame."""
import bpy, os, sys, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np

def water_material():
    """COURT's own rippled water on the flat pool, clear glass on everything that has left it."""
    src = bpy.data.materials.get("COURT_water_near") or bpy.data.materials.get("COURT_water"); m = src.copy() if src else bpy.data.materials.new("x"); m.name = "SPLASH_water"; m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes.new, nt.links.new; out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None) or N("ShaderNodeOutputMaterial")
    old = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].links else None
    gl = N("ShaderNodeBsdfGlass"); gl.inputs["IOR"].default_value = 1.333; gl.inputs["Roughness"].default_value = 0; gl.inputs["Color"].default_value = (.985, .995, 1, 1)
    tr = N("ShaderNodeBsdfTransparent"); tr.inputs["Color"].default_value = (.93, .95, .96, 1); lp = N("ShaderNodeLightPath")
    mx = N("ShaderNodeMath"); mx.operation = 'MAXIMUM'; L(lp.outputs["Is Shadow Ray"], mx.inputs[0]); L(lp.outputs["Is Diffuse Ray"], mx.inputs[1])
    a = N("ShaderNodeMixShader"); L(mx.outputs[0], a.inputs[0]); L(gl.outputs[0], a.inputs[1]); L(tr.outputs[0], a.inputs[2])
    if old:
        g = N("ShaderNodeNewGeometry"); s = N("ShaderNodeSeparateXYZ"); L(g.outputs["Position"], s.inputs[0]); r = N("ShaderNodeMapRange"); r.interpolation_type = 'SMOOTHSTEP'
        L(s.outputs[2], r.inputs[0]); r.inputs[1].default_value = .0012; r.inputs[2].default_value = .006
        b = N("ShaderNodeMixShader"); L(r.outputs[0], b.inputs[0]); L(old, b.inputs[1]); L(a.outputs[0], b.inputs[2]); L(b.outputs[0], out.inputs["Surface"])
        for d in [n for n in nt.nodes if n.type == 'DISPLACEMENT' and n.inputs["Height"].links]:      # COURT's true ripples run on through the flat part of my pool and fade out where the splash starts
            h = d.inputs["Height"].links[0].from_socket; iv = N("ShaderNodeMath"); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1; L(r.outputs[0], iv.inputs[1]); ml = N("ShaderNodeMath"); ml.operation = 'MULTIPLY'; L(h, ml.inputs[0]); L(iv.outputs[0], ml.inputs[1]); L(ml.outputs[0], d.inputs["Height"])
    else: L(a.outputs[0], out.inputs["Surface"])
    m["wet"] = "none"; return m

def ply_sequence(S, name, folder, first, last, offset, mat, vscale):
    """object whose mesh is folder/m<frame+offset>.ply, clamped to first..last; velocity attribute for motion blur"""
    me = bpy.data.meshes.new(name); o = bpy.data.objects.new(name, me); S.scene.collection.objects.link(o); g = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    g.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = g.nodes.new, g.links.new
    def math_(op, a, b):
        n = N("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, "is_output"): L(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    t = N("GeometryNodeInputSceneTime"); fr = math_('ROUND', t.outputs["Frame"], None); fr = math_('ADD', fr, offset); fr = math_('MINIMUM', math_('MAXIMUM', fr, first), last)
    # zero padded number: digits as strings joined through Format String
    fs = N("FunctionNodeFormatString"); fs.format_items.new('INT', "n"); fs.inputs["Format"].default_value = os.path.abspath(folder).replace("\\", "/") + "/m{n:03}.ply"
    ti = N("FunctionNodeFloatToInt"); L(fr, ti.inputs[0]); L(ti.outputs[0], fs.inputs["n"])
    im = N("GeometryNodeImportPLY"); L(fs.outputs[0], im.inputs["Path"]); geo = im.outputs[0]
    c = N("ShaderNodeCombineXYZ")
    for i, ax in enumerate(("vx", "vy", "vz")):
        a = N("GeometryNodeInputNamedAttribute"); a.data_type = 'FLOAT'; a.inputs["Name"].default_value = ax; L(math_('MULTIPLY', a.outputs[0], vscale), c.inputs[i])
    st = N("GeometryNodeStoreNamedAttribute"); st.data_type = 'FLOAT_VECTOR'; st.domain = 'POINT'; st.inputs["Name"].default_value = "velocity"; L(geo, st.inputs[0]); L(c.outputs[0], st.inputs["Value"])
    sm = N("GeometryNodeSetShadeSmooth"); L(st.outputs[0], sm.inputs[0]); mt = N("GeometryNodeSetMaterial"); L(sm.outputs[0], mt.inputs[0]); mt.inputs["Material"].default_value = mat
    ou = N("NodeGroupOutput"); L(mt.outputs[0], ou.inputs[0]); md = o.modifiers.new(name, 'NODES'); md.node_group = g; return o

def mist(S, name, npz, mat, off, msf=1.0):
    """ballistic satellite drops, position a pure function of the frame. msf = ms per film frame, off = film frame of sim ms 0"""
    d = np.load(npz); n = len(d['p']); me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', d['p'].ravel())
    for k, t in (('v0', 'FLOAT_VECTOR'), ('b', 'FLOAT'), ('r', 'FLOAT'), ('w', 'FLOAT')):
        a = me.attributes.new(k, t, 'POINT'); a.data.foreach_set('vector' if t == 'FLOAT_VECTOR' else 'value', (d['v'] if k == 'v0' else d[k]).ravel())
    o = bpy.data.objects.new(name, me); S.scene.collection.objects.link(o); g = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    g.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = g.nodes.new, g.links.new
    def M(op, a, b=None):
        q = N("ShaderNodeMath"); q.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, "is_output"): L(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def A(nm, t='FLOAT'):
        q = N("GeometryNodeInputNamedAttribute"); q.data_type = t; q.inputs["Name"].default_value = nm; return q.outputs[0]
    gi = N("NodeGroupInput"); t = N("GeometryNodeInputSceneTime"); age = M('SUBTRACT', M('MULTIPLY', M('SUBTRACT', t.outputs["Frame"], float(off)), msf), A('b')); sec = M('MULTIPLY', age, .001)
    sc = N("ShaderNodeVectorMath"); sc.operation = 'SCALE'; L(A('v0', 'FLOAT_VECTOR'), sc.inputs[0]); L(sec, sc.inputs["Scale"]); cz = N("ShaderNodeCombineXYZ"); L(M('MULTIPLY', M('MULTIPLY', sec, sec), -4.905), cz.inputs[2])
    ad = N("ShaderNodeVectorMath"); L(sc.outputs[0], ad.inputs[0]); L(cz.outputs[0], ad.inputs[1]); sp = N("GeometryNodeSetPosition"); L(gi.outputs[0], sp.inputs[0]); L(ad.outputs[0], sp.inputs["Offset"])
    ps = N("GeometryNodeInputPosition"); xy = N("ShaderNodeSeparateXYZ"); L(ps.outputs[0], xy.inputs[0]); grow = M('MINIMUM', M('MAXIMUM', M('MULTIPLY', age, .7), 0.), 1.); vis = M('MULTIPLY', grow, M('GREATER_THAN', xy.outputs[2], .001))
    ico = N("GeometryNodeMeshIcoSphere"); ico.inputs["Radius"].default_value = 1; ico.inputs["Subdivisions"].default_value = 3; sm = N("GeometryNodeSetShadeSmooth"); L(ico.outputs[0], sm.inputs[0]); mt = N("GeometryNodeSetMaterial"); L(sm.outputs[0], mt.inputs[0]); mt.inputs["Material"].default_value = mat
    wob = M('MULTIPLY', M('SINE', M('ADD', M('MULTIPLY', age, .55), A('w'))), .16); R = M('MULTIPLY', A('r'), vis); sv = N("ShaderNodeCombineXYZ"); L(M('MULTIPLY', R, M('ADD', 1., wob)), sv.inputs[0]); L(M('MULTIPLY', R, M('SUBTRACT', 1., M('MULTIPLY', wob, .5))), sv.inputs[1]); L(M('MULTIPLY', R, M('SUBTRACT', 1., M('MULTIPLY', wob, .5))), sv.inputs[2])
    ip = N("GeometryNodeInstanceOnPoints"); L(sp.outputs[0], ip.inputs["Points"]); L(mt.outputs[0], ip.inputs["Instance"]); L(sv.outputs[0], ip.inputs["Scale"]); ou = N("NodeGroupOutput"); L(ip.outputs[0], ou.inputs[0])
    md = o.modifiers.new(name, 'NODES'); md.node_group = g; return o

def cut_hole(o, x0, x1, y0, y1):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); M = o.matrix_world; bm.transform(M)
    for co, no in (((x0, 0, 0), (1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, y0, 0), (0, 1, 0)), ((0, y1, 0), (0, 1, 0))): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-6)
    d = [f for f in bm.faces if x0 < f.calc_center_median().x < x1 and y0 < f.calc_center_median().y < y1]; print("HOLE faces", len(d)); bmesh.ops.delete(bm, geom=d, context='FACES'); bm.transform(M.inverted()); bm.to_mesh(o.data); bm.free()

def clash(S, offset=0.0):
    """SPLASH_CLASH at world position; vertices creep along their own sim velocity on the shot's clock"""
    c = S.append("publish/SPLASH.blend", "SPLASH_CLASH")
    if c is None: return None
    t = [S_time(S, f) for f in range(0, S.n + 2)]; mid = .5 * (t[0] + t[-1]) if S.id != "S09" else t[78]
    for o in c.all_objects:
        o["wet"] = "none"; o["water"] = 1
        for md in o.modifiers:
            if md.type != 'NODES': continue
            nd = md.node_group.nodes.get("SEC")
            if not nd: continue
            for f in range(0, S.n + 2): nd.outputs[0].default_value = t[f] - mid + offset; nd.outputs[0].keyframe_insert("default_value", frame=f)
            ad = md.node_group.animation_data
            for lay in ad.action.layers:
                for st in lay.strips:
                    for cb in st.channelbags:
                        for fc in cb.fcurves:
                            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    return c
def S_time(S, f):
    import cam; return cam.time(S.id, f)[0]
def mask(S, p1=(-2.5126, -2.9973), hit1=57.6, p2=(-2.6513, -2.9881), hit2=65.4):
    """S10: two thin crowns that tear into drops, at the two strikes of the fallen half mask. No pool in them: they stand on the shot's own ring water. Returns the two objects."""
    import glob; out = []; m = bpy.data.materials.get("SPLASH_glass")
    if not m:
        m = bpy.data.materials.new("SPLASH_glass"); m.use_nodes = True; t = m.node_tree; N, L = t.nodes.new, t.links.new; t.nodes.clear(); o = N("ShaderNodeOutputMaterial"); g = N("ShaderNodeBsdfGlass"); g.inputs["IOR"].default_value = 1.333; g.inputs["Roughness"].default_value = 0
        tr = N("ShaderNodeBsdfTransparent"); lp = N("ShaderNodeLightPath"); x = N("ShaderNodeMixShader"); L(lp.outputs["Is Shadow Ray"], x.inputs[0]); 
        # water torn up by the mask is full of air: a share of white, lit from both sides, so the spray catches the back light
        df = N("ShaderNodeBsdfDiffuse"); tl = N("ShaderNodeBsdfTranslucent"); w1 = N("ShaderNodeMixShader"); w1.inputs[0].default_value = .6; L(df.outputs[0], w1.inputs[1]); L(tl.outputs[0], w1.inputs[2]); w2 = N("ShaderNodeMixShader"); w2.inputs[0].default_value = .22; L(g.outputs[0], w2.inputs[1]); L(w1.outputs[0], w2.inputs[2])
        for q in (df, tl): q.inputs["Color"].default_value = (.8, .86, .92, 1)
        L(w2.outputs[0], x.inputs[1]); L(tr.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); m["wet"] = "none"
    for nm, p, h in (("a", p1, hit1), ("b", p2, hit2)):
        d = P("publish", "splash", "S10", nm); n = len(glob.glob(d + "/m*.ply")); f0 = math.ceil(h - .02); o = ply_sequence(S, "SPLASH_mask_" + nm, d, 0, n - 1, -f0, m, .4); o.location = (p[0], p[1], 0); o["water"] = 1; o["wet"] = "none"
        for f, v in ((0, True), (f0, False), (f0 + n, True)): o.hide_render = v; o.keyframe_insert("hide_render", frame=f)
        out.append(o)
    return out
