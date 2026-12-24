"""The critter toolkit: rig, clay body, a head whose mouth really opens, eyes, lids, brows, ears, hands, feet, clothes. Everything is a parameter.

    cr = Critter("CHR_pip", "mid", 0.45, {"species": "mouse", ...}, bend=dict(...))
    clay = cr.clay();  clay.ell(...);  cr.solid(clay, {"torso": ("cloth", "#...")})
    head = Head(cr, clay_of_head, centre, mouth_z, mouth_half_width);  head.eyes(...);  head.finish()
    cr.finish()

Colours are painted per vertex in the attribute `tint` (linear, the same name 03 uses); the material only knows what kind of surface it is."""
import json
import math

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import cloth
import critter_geo as g
import fleece
from core import meshkit, rig_core
from lib import cloth_fx as fx
from lib import mat_lib
from lib.mat_nodes import G, S
from critter_geo import A, BoneLine, Sdf, smoothstep, unit

LOD = {"proxy": dict(cell=1 / 62, around=40, density=0.75, hand=0.105, foot=0.110, eye=20, lid=14, seg=14),
       "mid": dict(cell=1 / 100, around=64, density=1.0, hand=0.070, foot=0.075, eye=40, lid=24, seg=20),
       "hero": dict(cell=1 / 150, around=96, density=1.5, hand=0.046, foot=0.050, eye=56, lid=36, seg=28)}
LOD["light"] = LOD["proxy"]
# light: for animals that never come nearer than 10 m in a shot (01, 10 and 00, 22 Dec): few polygons, few fat strands, only the face shapes one can see from there. proxy, for playblasts, has every key and no hair
CROWD = {"proxy": dict(cell=1 / 42, around=28, density=0.6, hand=0.17, foot=0.17, eye=14, lid=10, seg=10),
         "light": dict(cell=1 / 32, around=20, density=0.5, hand=0.21, foot=0.21, eye=12, lid=8, seg=8),
         "mid": dict(cell=1 / 56, around=36, density=0.7, hand=0.125, foot=0.13, eye=30, lid=14, seg=12),
         "hero": dict(cell=1 / 80, around=48, density=0.85, hand=0.095, foot=0.095, eye=36, lid=18, seg=16)}

FAR_KEYS = ("blink", "blink_mid", "smile", "lid_smile", "mouth_open", "brow_up", "hat_down")


def lin(c):
    return A(meshkit.srgb(c)[:3]) if isinstance(c, str) else A(c)


def mixc(a, b, t):
    a, b = lin(a), lin(b)
    t = np.asarray(t, float)
    return a + (b - a) * t[..., None] if t.ndim else a + (b - a) * float(t)


def shade(c, k):
    """A darker (k < 1) or lighter version of a colour, as '#hex'. Dark versions keep their warmth."""
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    if k <= 1:
        v = [x * k for x in v]
    else:
        v = [x + (1 - x) * (k - 1) for x in v]
    return "#" + "".join(f"{int(max(0, min(1, x)) * 255):02X}" for x in v)


# ------------------------------------------------------------------------------------------------ surfaces
KINDS = {  # rough, sheen, coat, metal, emission, mottling, fuzz bump
    "thread": (0.80, 0.30, 0.0, 0.0, 0.0, 0.0, 0.0),
    "fur": (0.92, 0.35, 0.0, 0.0, 0.0, 0.10, 0.5), "cloth": (0.95, 0.30, 0.0, 0.0, 0.0, 0.07, 0.35), "knit": (0.95, 0.40, 0.0, 0.0, 0.0, 0.10, 0.6),
    "lash": (0.95, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
    "skin": (0.42, 0.10, 0.25, 0.0, 0.0, 0.05, 0.0), "nose": (0.28, 0.0, 0.6, 0.0, 0.0, 0.0, 0.0), "wet": (0.08, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0), "eye": (0.10, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0),
    "mouth": (0.50, 0.0, 0.2, 0.0, 0.0, 0.0, 0.0), "metal": (0.24, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0), "horn": (0.60, 0.0, 0.1, 0.0, 0.0, 0.15, 0.0),
    "glow": (0.50, 0.0, 0.0, 0.0, 3.0, 0.0, 0.0), "pupil": (0.90, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0), "plaid": (0.95, 0.25, 0.0, 0.0, 0.0, 0.05, 0.3), "glass": (0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)}
PLAID = {"size": 0.16}
THREAD = "#D9BE86"


def hexed(c):
    """Linear RGB -> '#hex'."""
    c = np.clip(A(c), 0, 1)
    return "#" + "".join(f"{int(round(255 * (12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055))):02X}" for x in c)


# from 02's library: the four parts of an eye, the same as Marmalade's. The iris knows one colour; burst and rim are derived from it
LIBRARY = {
    "earin": lambda c: dict(name="fur", mode="fuzz", tint_attr="tint", coords="rest"),
    "eye_white": lambda c: dict(name="eye_white", tint_attr="tint", size=0.35),
    "iris": lambda c: dict(name="eye_iris_deep", color=c, inner=hexed(np.minimum(mixc(lin(c) * 3.2, "#E8AC5C", 0.40), 0.85)), rim=hexed(lin(c) * 0.05 + 0.002)),
    "cornea": lambda c: dict(name="eye_cornea"),
    "glint": lambda c: dict(name="eye_glint")}


def surface(kind, hex_color):
    """A material of one kind. It takes its colour from `tint`; hex_color is what the solid view shows. Shared by all characters (film_key)."""
    name = f"CAST_{kind}_{hex_color.lstrip('#')}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    if kind in LIBRARY:
        m = mat_lib.get(**LIBRARY[kind](hex_color))
        return m
    if kind in ("knit", "cloth"):
        return cloth.fabric(kind)
    if kind in ("earskin", "earback"):
        return _thin_ear(kind)
    rough, sheen, coat, metal, emit, mottle, fuzz = KINDS[kind]
    m = bpy.data.materials.new(name)
    m["film_key"] = name
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    new, link = nt.nodes.new, nt.links.new
    a = new("ShaderNodeAttribute")
    a.attribute_name = "tint"
    col = a.outputs["Color"]
    if kind == "plaid":
        col = _plaid(nt, col)
    if mottle:
        tc, n, r, h = new("ShaderNodeTexCoord"), new("ShaderNodeTexNoise"), new("ShaderNodeMapRange"), new("ShaderNodeHueSaturation")
        link(tc.outputs["Object"], n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 9.0, 3.0
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = 0.3, 0.7
        r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 1 - mottle, 1 + mottle
        link(n.outputs[0], r.inputs["Value"])
        link(r.outputs[0], h.inputs["Value"])
        link(col, h.inputs["Color"])
        col = h.outputs[0]
        if fuzz:
            f, b = new("ShaderNodeTexNoise"), new("ShaderNodeBump")
            link(tc.outputs["Object"], f.inputs["Vector"])
            f.inputs["Scale"].default_value, f.inputs["Detail"].default_value = 160.0, 2.0
            b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = fuzz, 0.004
            link(f.outputs[0], b.inputs["Height"])
            link(b.outputs[0], p.inputs["Normal"])
    link(col, p.inputs["Base Color"])
    if kind == "glass":
        p.inputs["Transmission Weight"].default_value = 1.0
    i = p.inputs
    i["Roughness"].default_value, i["Metallic"].default_value, i["Coat Weight"].default_value = rough, metal, coat
    i["Coat Roughness"].default_value = 0.05
    if sheen:
        i["Sheen Weight"].default_value, i["Sheen Roughness"].default_value = sheen, 0.45
        link(col, i["Sheen Tint"])
    if emit:
        link(col, i["Emission Color"])
        i["Emission Strength"].default_value = emit
    m.diffuse_color = meshkit.srgb(hex_color)
    m.roughness = rough
    return m


def _thin_ear(kind):
    """The skin of a thin round ear. A lamp behind it shines through, warm pink. earback, the side with the hair, lets shadow rays through, or the light would have to find its way between two walls by chance."""
    from lib.mat_nodes import G, S
    name = f"CAST_{kind}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m["film_key"] = name
    g_ = G(m.node_tree)
    v = g_.attr("rest_position", "Vector")
    col = g_.attr("tint", "Color")
    vein = abs(g_.noise(v, 34.0, 3.0, 0.55, 0.8) * 2.0 - 1.0)
    vein = g_.step(vein, 0.16, 0.0)
    soft = g_.noise(v, 12.0, 2.0, 0.5)
    c = g_.hsv(col, 0.495, g_.map(soft, 0.3, 0.7, 1.08, 0.94), g_.map(soft, 0.3, 0.7, 0.92, 1.04))
    if kind == "earskin":
        c = g_.mix(vein * 0.10, c, g_.hsv(col, 0.485, 1.35, 0.72))
    skin = g_.principled(Base_Color=c, Roughness=0.62, Specular_IOR_Level=0.25, Sheen_Weight=0.35, Sheen_Roughness=0.5, Sheen_Tint=c)
    blood = g_.mix(vein * 0.15, (1.0, 0.40, 0.42, 1.0), (0.80, 0.10, 0.16, 1.0))
    if kind == "earskin":
        out = g_.mixsh(0.60, skin.outputs[0], g_.shader("ShaderNodeBsdfTranslucent", Color=blood))
    else:
        lp = g_.add("ShaderNodeLightPath")
        out = g_.mixsh(S(g_, lp.outputs["Is Shadow Ray"]) * 0.75, skin.outputs[0], g_.shader("ShaderNodeBsdfTransparent", Color=(1.0, 0.72, 0.62, 1.0)))
    g_.output(out)
    g_.own(c)
    m.diffuse_color = meshkit.srgb("#E99AA0" if kind == "earskin" else "#8A8A94")
    return m


def _plaid(nt, col):
    """A simple tartan: broad dark bands, thin light lines. It counts the stitches of cloth.dress, so it runs straight along a sleeve and closes round the body. A sewn seam where the sleeve begins."""
    g_ = G(nt, clear=False)
    x, y, _ = g_.xyz(cloth.where(g_))
    col = S(g_, col)
    for lo, hi, value, f in ((0.10, 0.50, 0.30, 0.5), (0.74, 0.79, 3.2, 0.55)):
        for q in (g_.fract(x / cloth.TARTAN), g_.fract(y * 0.85 / cloth.TARTAN)):
            n = g_.add("ShaderNodeHueSaturation")
            n.inputs["Value"].default_value, n.inputs["Saturation"].default_value = value, 1.0 if value < 1 else 0.55
            g_.put(n.inputs["Fac"], (q > lo) * (q < hi) * f)
            g_.put(n.inputs["Color"], col)
            col = S(g_, n.outputs[0])
    seam = g_.step(abs(g_.attr("seam_a") - 0.5), 0.085, 0.045)
    return g_.tint(col, 1.0 - seam * 0.60).s


class Buf:
    """Collects pieces of one mesh object."""

    def __init__(self, cr):
        self.cr, self.n = cr, 0
        self.V, self.F, self.M, self.W, self.C, self.UV, self.keys, self.mats = [], [], [], [], [], [], [], []
        self.pelt = []                                                        # (first point, how many, kind, zone, way, much, aim): what the groom needs to know, see fleece.py
        self.lays = []                                                        # (first point, coordinates in metres (n, 2), length once round for both, 0 = open): how knit runs, see cloth.py
        self.whole = []                                                       # (first point, bool per point): cloth on the body that is one piece round both legs
        self.marks = []                                                       # (name, first point, values): numbers per point that a material or the groom reads

    def mat(self, kind, hex_color):
        m = surface(kind, hex_color)
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def add(self, V, F, mat, W, tint, morphs=None, uv=None, outward=None, marks=None, zone=None, way=None, much=None, aim=None, lay=None):
        """F: an (n, k) array or a list of them. mat: (kind, '#hex'), or per face a list of such. W: bone name, dict or (n, bones) array.
        tint: colour or one per vertex. outward: a point inside or per-vertex normals; faces are turned to look away from it."""
        V = np.asarray(V, float)
        Fs = [np.asarray(f, int) for f in (F if isinstance(F, (list, tuple)) else [F])]
        if outward is not None:
            o = np.asarray(outward, float)
            for i, f in enumerate(Fs):                                        # every group on its own: grids and the fans that close them
                n = f.shape[1]
                a, b, c, d = f[:, 0], f[:, n // 4 if n > 3 else 1], f[:, n // 2 if n > 3 else 2], f[:, 3 * n // 4 if n > 3 else 0]
                nr = np.cross(V[c] - V[a], V[d] - V[b])
                ref = V[f].mean(1) - o if o.ndim == 1 else o[f].mean(1)
                if (nr * ref).sum() < 0:
                    Fs[i] = f[:, ::-1]
        for i, f in enumerate(Fs):
            if isinstance(mat, list) and isinstance(F, (list, tuple)):         # one material per group of faces
                self.M.append(np.full(len(f), self.mat(*mat[i])))
            elif isinstance(mat, list):                                       # one per face
                self.M.append(np.array([self.mat(*x) for x in mat]))
            else:
                self.M.append(np.full(len(f), self.mat(*mat)))
            self.F.append(f + self.n)
        self.V.append(V)
        self.W.append(self.cr.weight_array(W, len(V)))
        self.C.append(np.broadcast_to(lin(tint) if isinstance(tint, str) else np.asarray(tint, float), (len(V), 3)))
        self.UV.append(np.zeros((len(V), 2)) if uv is None else np.asarray(uv, float))
        for k, nv in (morphs or {}).items():
            self.keys.append((k, self.n, np.asarray(nv, float) - V))
        self.pelt.append((self.n, len(V), mat[0][0] if isinstance(mat, list) else mat[0], zone, None if way is None else np.asarray(way, float), None if much is None else np.asarray(much, float), None if aim is None else np.asarray(aim, float)))
        if lay is not None:
            self.lays.append((self.n, np.asarray(lay[0], float), lay[1]))
        for k, v in (marks or {}).items():
            self.marks.append((k, self.n, np.broadcast_to(np.asarray(v, float), len(V))))
        self.n += len(V)
        return self

    def both(self, V, F, mat, W, tint, morphs=None, uv=None, outward=None, marks=None, zone=None, way=None, much=None, aim=None, lay=None):
        """The piece as built on the left (+X), and its mirror image on the right."""
        self.add(V, F, mat, W, tint, morphs, uv, outward, marks, zone, way, much, aim, lay)
        X = A(-1, 1, 1)
        W = self.cr.weight_array(W, len(V))[:, self.cr.swap]
        Fs = [np.asarray(f, int)[:, ::-1] for f in F] if isinstance(F, (list, tuple)) else np.asarray(F, int)[:, ::-1]
        mk = {k.replace(".L", ".R"): np.asarray(v) * X for k, v in (morphs or {}).items()}
        o = None if outward is None else np.asarray(outward, float) * X
        return self.add(np.asarray(V, float) * X, Fs, mat, W, tint, mk, uv, o, marks, zone, None if way is None else np.asarray(way, float) * X, much, None if aim is None else np.asarray(aim, float) * X, lay)

    def make(self, name, keys=None):
        cr = self.cr
        V, C, W = np.concatenate(self.V), np.concatenate(self.C), np.concatenate(self.W)
        me = bpy.data.meshes.new(name)
        me.from_pydata(V.tolist(), [], [t for f in self.F for t in f.tolist()])
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", np.concatenate(self.M).astype("i"))
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        t = me.attributes.new("tint", "FLOAT_COLOR", "POINT")
        t.data.foreach_set("color", np.hstack([C, np.ones((len(C), 1))]).astype("f").ravel())
        for k in dict.fromkeys(k for k, _, _ in self.marks):
            v = np.zeros(len(V), "f")
            for kk, start, d in self.marks:
                if kk == k:
                    v[start:start + len(d)] = d
            me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v)
        uv = me.uv_layers.new(name="UVMap")
        vi = np.empty(len(me.loops), "i")
        me.loops.foreach_get("vertex_index", vi)
        uv.uv.foreach_set("vector", np.concatenate(self.UV)[vi].astype("f").ravel())
        cloth.dress(self, me, V, W, vi)
        me.update()
        ob = bpy.data.objects.new(name, me)
        cr.col.objects.link(ob)
        ob.parent = cr.rig
        # four bones per vertex are enough
        cut = np.sort(W, 1)[:, -5:-4]
        W = np.where(W <= np.maximum(cut, 0.004), 0, W)
        W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        for i, b in enumerate(cr.bones):
            vg = ob.vertex_groups.new(name=b)
            idx = np.nonzero(W[:, i])[0]
            if not len(idx):
                continue
            q = np.maximum(np.round(W[idx, i] * 250).astype(int), 1)
            order = np.argsort(q, kind="stable")
            idx, q = idx[order], q[order]
            cuts = np.nonzero(np.diff(q))[0] + 1
            for part, w in zip(np.split(idx, cuts), q[np.concatenate([[0], cuts])]):
                vg.add(part.tolist(), float(w) / 250, "REPLACE")
        mod = ob.modifiers.new("Armature", "ARMATURE")
        mod.object = cr.rig
        if keys is not None:
            names = list(keys) + [k for k in dict.fromkeys(k for k, _, _ in self.keys) if k not in keys]
            if cr.crowd and cr.quality == "light":
                names = [k for k in names if k.partition(".")[0] in FAR_KEYS]
            ob.shape_key_add(name="Basis", from_mix=False)
            for k in names:
                D = V.copy()
                for kk, start, d in self.keys:
                    if kk == k:
                        D[start:start + len(d)] += d
                sk = ob.shape_key_add(name=k, from_mix=False)
                sk.data.foreach_set("co", D.astype("f").ravel())
                sk.value = 0.0
                if k == "brow_z":
                    sk.slider_min = -1
            for k in names:
                base, _, side = k.partition(".")
                if base == "blink_mid":                                       # keeps the lid outside the eyeball half way down
                    _drive(me.shape_keys, k, "4*b*(1-b)", b=f"blink.{side}")
                elif base.startswith("lid_"):                                 # every other lid shape fades out while the eye closes
                    src = base[4:]
                    src = src if src in names else f"{src}.{side}"
                    _drive(me.shape_keys, k, "x*(1-b)", x=src, b=f"blink.{side}")
        return ob


def _drive(keys, name, expr, **var):
    d = keys.key_blocks[name].driver_add("value").driver
    d.type = "SCRIPTED"
    for n, src in var.items():
        v = d.variables.new()
        v.name, v.type = n, "SINGLE_PROP"
        v.targets[0].id_type, v.targets[0].id = "KEY", keys
        v.targets[0].data_path = f'key_blocks["{src}"].value'
    d.expression = expr


# ------------------------------------------------------------------------------------------------ the character
HEAD_GROUP = ("head", "jaw", "eye.", "ear_", "hat_")
ARM_GROUP = ("shoulder.", "upper_arm.", "forearm.", "hand.", "thumb_", "finger_")


def bend_layout(L, spine=(0, 0, 0, 0, 0), head=0.0, tail_yaw=0.0):
    """Give the straight contract spine a posture. spine: metres in Y at hips, spine_01, spine_02, chest and neck base; head: at the head."""
    y = [float(v) for v in spine]
    J = ["hips", "spine_01", "spine_02", "chest"]
    off = lambda v, dy: Vector((v.x, v.y + dy, v.z))
    for i, b in enumerate(J):
        L[b] = (off(L[b][0], y[i]), off(L[b][1], y[i + 1]))
    L["neck"] = (off(L["neck"][0], y[4]), off(L["neck"][1], head))
    arm = y[3] + (y[4] - y[3]) * 0.7
    for k in list(L):
        if k == "head" or k.startswith(HEAD_GROUP):
            if isinstance(L[k], tuple):
                L[k] = tuple(off(v, head) for v in L[k])
        elif k.startswith(ARM_GROUP):
            L[k] = tuple(off(v, arm) for v in L[k])
        elif k.startswith(("ik_hand", "pole_elbow")):
            L[k] = off(L[k], arm)
        elif k.startswith("thigh"):
            L[k] = (off(L[k][0], y[0]), off(L[k][1], 0.45 * y[0]))
        elif k.startswith("shin"):
            L[k] = (off(L[k][0], 0.45 * y[0]), L[k][1])
        elif k.startswith("tail_"):
            L[k] = tuple(off(v, y[0]) for v in L[k])
        elif k.startswith("scarf_"):
            L[k] = tuple(off(v, y[4]) for v in L[k])
    L["head_centre"] = off(L["head_centre"], head)
    L["look_target"] = off(L["look_target"], head)
    if tail_yaw:
        o = L["tail_01"][0].copy()
        for i in range(1, 7):
            R = Matrix.Rotation(math.radians(tail_yaw), 3, "Z")
            L[f"tail_{i:02d}"] = tuple(o + R @ (v - o) for v in L[f"tail_{i:02d}"])
    return L


def grow_head(L, k):
    """The head k times as large, from the point where it sits on the neck: feet, hips, shoulders, arms and hands stay where they are."""
    o = L["head"][0].copy()
    big = lambda v: o + (v - o) * k
    eye = L["eye.L"][0].copy()
    for b in list(L):
        if b.startswith(("head", "jaw", "eye.", "ear_", "hat_")) and isinstance(L[b], tuple):
            L[b] = tuple(big(v) for v in L[b])
    L["head_centre"], L["head_radii"], L["eye_radius"] = big(L["head_centre"]), L["head_radii"] * k, L["eye_radius"] * k
    L["look_target"] = L["look_target"] + Vector((0, 0, L["eye.L"][0].z - eye.z))
    return L


# who gets sewn stitches and loose wool (lib/cloth_fx.py): everybody who comes near a lens. {id: loose strands of wool at mid}
TAILORED = dict.fromkeys(("CRD_01", "CRD_05", "CRD_06", "CRD_08", "CRD_14", "CRD_15", "CRD_18", "CRD_23", "CRD_24"), 3500) | dict.fromkeys(("CHR_fergus", "CHR_bramble", "CHR_pip", "CHR_hazel"), 5000) | dict.fromkeys(("CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C"), 3000)


class Critter:
    def __init__(self, aid, quality, height, props, bend=None, adjust=None, crowd=False, grow=1.0):
        self.aid, self.quality, self.h, self.crowd = aid, quality, height, crowd
        self.lod = (CROWD if crowd else LOD)[quality]
        self.col = bpy.data.collections.new(aid)
        bpy.context.scene.collection.children.link(self.col)
        plain = rig_core.layout

        def layout(h, p=None):
            L = plain(h, p)
            if grow != 1.0:
                grow_head(L, grow)
            if bend:
                bend_layout(L, **bend)
            if adjust:
                adjust(L)
            return L
        rig_core.layout = layout                                              # the contract skeleton, with this character's own posture
        try:
            self.rig = rig_core.build_biped(aid, height, props)
            self.L = layout(height, props)
        finally:
            rig_core.layout = plain
        for c in list(self.rig.users_collection):
            c.objects.unlink(self.rig)
        self.col.objects.link(self.rig)
        self._start()

    def _start(self):
        self.bones = [b.name for b in self.rig.data.bones if b.use_deform]
        self.ix = {b: i for i, b in enumerate(self.bones)}
        other = lambda b: b[:-2] + (".R" if b.endswith(".L") else ".L") if b.endswith((".L", ".R")) else b
        self.swap = np.array([self.ix[other(b)] for b in self.bones])
        self.body, self.face = Buf(self), Buf(self)
        self.p = self.L.get("p", {})
        self.pattern = None                                                   # (name, colour of the cloth it is on, colour, second colour): see cloth.PERIOD
        self.seams = True                                                     # seams down the sides of a jumper or coat
        self.cable = 0.0                                                      # height of cables in the knit, metres
        self.wool = TAILORED.get(self.aid, 0) if self.quality not in ("proxy", "light") else 0
        self.coat = {}                                                        # what is different in this one's coat, see fleece.COATS

    # ---- positions
    def at(self, bone, t=0.0):
        a, b = self.L[bone]
        return A(a) + (A(b) - A(a)) * t

    def line(self, *bones, blend=0.42):
        return BoneLine([(b, *self.L[b]) for b in bones], blend)

    def clay(self):
        return Sdf(self.ix)

    def weight_array(self, W, n):
        if isinstance(W, np.ndarray):
            return W
        out = np.zeros((n, len(self.bones)))
        for b, w in ({W: 1.0} if isinstance(W, str) else W).items():
            out[:, self.ix[b]] = w
        return out

    def chain_weights(self, line, s):
        out = np.zeros((len(s), len(self.bones)))
        for j, w in enumerate(line.at(s).T):
            out[:, self.ix[line.names[j]]] = w
        return out

    # ---- clay
    def solid(self, clay, paint, cell=None, lo=None, hi=None, buf=None, tint=None, hide=None, mirror=False, smooth=5, retag=None, zone="skin"):
        """Turn clay into a skinned surface. paint: {tag: (kind, '#hex')}. tint(V, N, tags) may return colours per vertex.
        hide(V) -> True where the surface lies under clothes and is not needed. retag(X, tags) -> tags: other paint for some places."""
        cell = cell or self.lod["cell"] * self.h
        clay, T = lift_arms(self, clay)
        if lo is None:
            lo, hi = self.box(clay)
        if not mirror:                                                        # a grid that is symmetric about X = 0
            m = max(abs(lo[0]), abs(hi[0]))
            m = (math.ceil(m / (4 * cell)) * 4) * cell
            lo, hi = A(-m, lo[1], lo[2]), A(m, hi[1], hi[2])
        V, Q = g.polygonise(clay, lo, hi, cell)
        W = clay.weights(V)
        if smooth:
            W = g.smooth_field(W, Q, smooth)
        N = clay.normal(V, cell * 0.3)
        if hide is not None:
            h = hide(V)
            Q = Q[~h[Q].all(1)]
            used = np.unique(Q)
            new = np.full(len(V), -1)
            new[used] = np.arange(len(used))
            V, W, N, Q = V[used], W[used], N[used], new[Q]
        names = lambda X: clay.tag_of(X)
        tv, tf = names(V), names(V[Q].mean(1))
        if T is not None:
            V, N = lower_arms(V, N, W, T)
        self.sleeve = W[:, [i for b, i in self.ix.items() if b.startswith(("upper_arm", "forearm", "hand"))]].sum(1)      # for tint(): how much a point belongs to an arm
        if retag is not None:
            tv, tf = retag(V, tv), retag(V[Q].mean(1), tf)
        cols = {t: lin(c) for t, (_, c) in paint.items()}
        C = np.array([cols[t] for t in tv])
        if tint is not None:
            C = tint(V, N, tv, C)
        mats = [paint[t] for t in tf]
        uv = None
        if any(k == "plaid" for k, _ in paint.values()):
            uv = np.stack([np.arctan2(V[:, 0], -V[:, 1]) * self.p.get("torso_w", 0.15) * self.h, V[:, 2]], 1)
        if not mirror:
            (buf or self.body).whole.append(((buf or self.body).n, np.isin(tv, ("skirt", "coat", "dress"))))
        (buf or self.body).__getattribute__("both" if mirror else "add")(V, Q, mats, W, C, uv=uv, outward=N, zone=zone)
        return V, Q

    def box(self, clay):
        """A box round the clay, found by looking."""
        r = 1.5 * self.h
        n = 34
        a = np.linspace(-r, r, n)
        z = np.linspace(-0.1 * self.h, 1.9 * self.h, n)
        X = np.stack(np.meshgrid(a, a, z, indexing="ij"), -1).reshape(-1, 3)
        d = clay(X)
        step = max(a[1] - a[0], z[1] - z[0])
        X = X[d < step]
        return X.min(0) - step * 0.6, X.max(0) + step * 0.6

    # ---- small solids
    def ball(self, c, r, mat, W, tint=None, buf=None, turn=None, morphs=None, seg=None, shape=None, both=False):
        seg = seg or max(8, self.lod["seg"])
        V, F = g.ball(seg, max(6, seg * 2 // 3))
        if shape:
            V = shape(V.copy())
        V = V * A(r)
        if turn is not None:
            V = V @ np.asarray(turn).T
        V = V + A(c)
        m = morphs(V) if callable(morphs) else morphs
        f = (buf or self.body)
        (f.both if both else f.add)(V, F, mat, W, tint if tint is not None else mat[1], m, outward=A(c), zone="puff")
        return V

    def rod(self, pts, wide, thick, mat, W, tint=None, buf=None, up=(0, -1, 0), seg=None, power=2.0, cap=3, both=False, bulge=1.0, morph_pts=None, zone="tuft"):
        """A loft along points. W: a bone, a dict, an array per vertex, or a BoneLine (weights follow the curve). tint may be f(t)."""
        V, F, t = g.loft(pts, wide, thick, seg or self.lod["seg"], up, cap, power, bulge)
        if isinstance(W, BoneLine):
            W = self.chain_weights(W, W.s_of(V))
        elif callable(W):
            W = W(V)
        col = tint(t) if callable(tint) else tint if tint is not None else mat[1]
        m = {k: g.loft(q, wide, thick, seg or self.lod["seg"], up, cap, power, bulge)[0] for k, q in (morph_pts or {}).items()}
        n = len(V) // (seg or self.lod["seg"])
        s = seg or self.lod["seg"]
        mid = V.reshape(n, s, 3).mean(1)
        P = np.repeat(mid, s, 0)
        lay = None
        if mat[0] == "knit":                                                  # columns run along it
            r = np.linalg.norm(V - P, axis=1).reshape(n, s)
            L = 2 * math.pi * float(np.median(r[n // 4:max(n // 4 + 1, 3 * n // 4)].mean(1)))
            lay = (np.stack([np.tile(np.arange(s) / s * L, n), np.repeat(np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]), s)], 1), (L, 0))
        f = (buf or self.body)
        (f.both if both else f.add)(V, F, mat, W, col, m, outward=V - P, zone=zone, way=np.repeat(unit(np.gradient(mid, axis=0)), s, 0), lay=lay)
        return V

    # ---- clothes laid onto the clay
    def garment(self, clay, region, thick, mat, tint=None, hem=0.0, hem_w=0.012, k=0.008, cell=None, buf=None, weights=None, uv_r=None, smooth=5, puff=None, shell=0.0, lower=None, lay=None):
        """Cloth cut out of the clay: the clay grown by `thick`, kept where region(X) < 0 (a rough distance in metres; combine cuts with np.maximum).
        hem: extra thickness along the cut edges, hem_w how wide it is. puff(X): more thickness, metres. Sizes thick, hem, hem_w, k in body heights.
        shell: for cloth that hangs free of the body (a cape, a poncho): it gets an inner side this far (body heights) below the clay.
        weights: the clay's own unless given. It bends exactly like the body below, so nothing pokes through.
        lower: for a coat with sleeves. Give lift_arms(cr, clay) as clay and lower; region still speaks of the rest pose, weights are asked in the lifted one.
        lay(V): where each point lies on the cloth, metres across and along, for cloth that is on no body with sleeves (a saddle blanket)."""
        h = self.h
        rest = region
        if lower is not None:
            region = lambda X: rest(lower_arms(X, X, clay.weights(X), lower)[0])
        cell = cell or self.lod["cell"] * 0.8 * h
        t, hm, hw, kk = thick * h, hem * h, hem_w * h, k * h

        near, eps = 4 * (t + hm) + 3 * cell, 0.0015 * h

        def true(X):
            """Distance to the clay in real metres. In a crease between two blended shapes the field is nearly flat; without this, cloth floats and frays there."""
            d = clay(X)
            m = np.abs(d) < near
            if m.any():
                Y, G = X[m], np.zeros((int(m.sum()), 3))
                for s in ((1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1)):
                    G += np.outer(clay(Y + A(s) * eps), s)
                d[m] = d[m] / np.clip(np.linalg.norm(G, axis=1) / (4 * eps), 0.25, 1.6)
            return d

        class Cut(Sdf):
            def __call__(me, X, chunk=200000):
                X = np.asarray(X, float)
                if len(X) > chunk:
                    return np.concatenate([me(X[i:i + chunk]) for i in range(0, len(X), chunk)])
                c0 = true(X)
                m = c0 < near                                                 # far outside cuts do not matter; inside they do, or cloth stays behind in thick limbs
                r = np.full(len(X), -9.0)
                if m.any():
                    r[m] = region(X[m])
                d = c0 - t - (hm * np.exp(-(np.minimum(r, 0) / hw) ** 2) if hem else 0) - (puff(X) if puff else 0)
                if shell:
                    r = np.maximum(r, -(c0 + shell * h))
                return -g.smin(-d, -r, kk)
        cut = Cut(self.ix)
        lo, hi = self.box(clay)
        pad = t + hm + 2 * cell
        m = math.ceil((max(abs(lo[0]), abs(hi[0])) + pad) / (4 * cell)) * 4 * cell
        V, Q = g.polygonise(cut, A(-m, lo[1] - pad, lo[2] - pad), A(m, hi[1] + pad, hi[2] + pad), cell)
        d = true(V)
        deep = d < (-0.6 * cell - 0.002 * h if not shell else -9)                                    # the walls of the cut inside the body are never seen
        Q = Q[~deep[Q].all(1)]
        if not shell:                                                                                # nor are scraps of them that lie under the skin as a whole
            lab, top = g.pieces(len(V), Q), np.full(len(V), -9.0)
            np.maximum.at(top, lab, d)
            Q = Q[top[lab[Q[:, 0]]] > 0]
        used = np.unique(Q)
        new = np.full(len(V), -1)
        new[used] = np.arange(len(used))
        V, Q = V[used], new[Q]
        W = clay.weights(V) if weights is None else weights(V)
        if smooth:
            W = g.smooth_field(W, Q, smooth)
        N = cut.normal(V, cell * 0.3)
        inside = region(V)
        if lower is not None:
            V, N = lower_arms(V, N, W, lower)
        C = lin(mat[1]) if tint is None else tint(V, N)
        y0 = float(np.median(V[:, 1]))
        uv = np.stack([np.arctan2(V[:, 0], -(V[:, 1] - y0)) * (uv_r or self.p.get("torso_w", 0.15) * h), V[:, 2]], 1)
        (buf or self.body).add(V, Q, mat, W, C, uv=uv, outward=N, zone="hang" if shell else "garment", lay=(lay(V), (0, 0)) if lay else None)
        if self.wool and mat[0] in ("cloth", "plaid"):                                               # a row of stitches inside every edge that was cut
            s = fx.topstitch(V, Q, W, inside, -0.013 * h, self.stitch(), keep=d[used] > 0.4 * t, N=N, plain=self.crowd)
            if s:
                (buf or self.body).add(s[0], s[1], ("thread", THREAD), s[2], self.thread(mat[1]), zone="skin")
        return V, Q

    def stitch(self):
        """Length of one sewn stitch. Bigger than life, or nobody sees it in the film."""
        return float(np.interp(self.h, [0.5, 1.0, 1.6, 2.2], [0.0075, 0.0100, 0.0125, 0.0150]))

    def thread(self, color):
        """The colour of the thread: straw, a little of the cloth in it, darker on pale cloth."""
        c = lin(color)
        return mixc(color, THREAD, 0.72) if float(c @ A(0.21, 0.72, 0.07)) < 0.42 else mixc(color, "#8A5A34", 0.62)

    def around(self, clay, centre, phi, off=0.0, tilt=0.0, far=None, floor=None):
        """Points where horizontal rays from `centre` leave the clay, pushed out by `off`. phi in degrees, 0 = front, 90 = his left.
        tilt: degrees the plane drops towards the front. floor: smallest radius allowed (number or per phi)."""
        ph = np.radians(np.asarray(phi, float))
        D = np.stack([np.sin(ph), -np.cos(ph), np.zeros_like(ph)], 1) @ g.rot(x=tilt).T
        t = clay.trace(centre, D, far or 0.9 * self.h)
        if floor is not None:
            t = np.maximum(t, floor)
        return A(centre) + D * (t + off)[:, None], D

    def sheet(self, P, thick, mat, W, tint=None, closed=False, buf=None, inside=None, uv_scale=1.0, normals=None, zone=None):
        """A piece of cloth with real thickness from a grid of points P[rows, cols]. The inner side is `thick` further in."""
        r, c = P.shape[:2]
        if normals is None:
            du = np.roll(P, -1, 1) - np.roll(P, 1, 1) if closed else np.gradient(P, axis=1)
            n = unit(np.cross(du, np.gradient(P, axis=0)))
            mid = P.reshape(-1, 3).mean(0)
            if (n * (P - mid)).sum() < 0:
                n = -n
        else:
            n = normals
        Q = P - n * thick
        V = np.concatenate([P.reshape(-1, 3), Q.reshape(-1, 3)])
        F = g.grid_faces(r, c, closed)
        k = r * c
        fs = [F, F[:, ::-1] + k]
        cols = np.arange(c if closed else c - 1)
        nx = (cols + 1) % c
        for row, fl in ((0, False), (r - 1, True)):
            a = row * c
            q = np.stack([a + cols, a + k + cols, a + k + nx, a + nx], 1)
            fs.append(q if not fl else q[:, ::-1])
        if not closed:
            rows = np.arange(r - 1)
            for cc, fl in ((0, True), (c - 1, False)):
                q = np.stack([rows * c + cc, rows * c + cc + k, (rows + 1) * c + cc + k, (rows + 1) * c + cc], 1)
                fs.append(q if not fl else q[:, ::-1])
        nn = np.concatenate([n.reshape(-1, 3), -n.reshape(-1, 3)])
        if (np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]) * nn[F[:, 0]]).sum() < 0:
            fs = [f[:, ::-1] for f in fs]
        F = np.concatenate(fs)
        t = tint if tint is not None else mat[1]
        if isinstance(t, np.ndarray) and t.ndim == 3:
            t = np.concatenate([t.reshape(-1, 3)] * 2)
        else:
            t = np.broadcast_to(lin(t) if isinstance(t, str) else t, (2 * k, 3))
        if inside:
            t = np.concatenate([t[:k], np.broadcast_to(lin(inside), (k, 3))])
        if isinstance(W, np.ndarray):
            W = np.concatenate([W, W]) if len(W) == k else W
        u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[r // 2], axis=0), axis=1))])
        v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, c // 2], axis=0), axis=1))])
        uv = np.stack(np.meshgrid(u, v), -1).reshape(-1, 2) * uv_scale
        L = float(u[-1] + np.linalg.norm(P[r // 2, -1] - P[r // 2, 0])) if closed else 0
        (buf or self.body).add(V, F, mat, W, t, uv=np.concatenate([uv, uv]), lay=(np.concatenate([uv, uv]), (L, 0)) if mat[0] == "knit" and uv_scale == 1.0 else None, zone=zone)
        return P, n

    def hem(self, P, out, wide, thick, mat, W, tint=None, closed=True, buf=None, seg=None, both=False, side=None, along=False):
        """A rolled edge or band along a row of points. out: directions away from the body. along: knitted along the band (a scarf) and not across it (a cuff)."""
        P = np.asarray(P, float)
        out = np.broadcast_to(unit(out), P.shape)
        T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
        s = unit(np.cross(unit(T), out)) if side is None else np.broadcast_to(np.asarray(side, float), P.shape)
        V, F, i = g.band(P, out, s, wide, thick, seg or max(6, self.lod["seg"] // 2), closed)
        if isinstance(W, np.ndarray):
            W = W[i]
        t = tint if tint is not None else mat[1]
        if isinstance(t, np.ndarray) and t.ndim == 2:
            t = t[i]
        f = (buf or self.body)
        lay = None
        if mat[0] == "knit":
            q = np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1)
            k = len(V) // len(P)
            ring = V.reshape(len(P), k, 3)
            e = np.linalg.norm(np.roll(ring, -1, 1) - ring, axis=2).mean(0)
            a, b = np.repeat(np.concatenate([[0], np.cumsum(q[:-1])]), k), np.tile(np.concatenate([[0], np.cumsum(e[:-1])]), len(P))
            pa, pb = float(q.sum()) if closed else 0, float(e.sum())
            lay = (np.stack([b, a], 1), (pb, pa)) if along else (np.stack([a, b], 1), (pa, pb))
        (f.both if both else f.add)(V, F, mat, W, t, outward=V - P[i], zone="trim", lay=lay)
        if self.wool and mat[0] == "cloth" and np.max(wide) > 0.012 * self.h and isinstance(t, str):           # sewn on, along both edges
            ring, k = V.reshape(len(P), -1, 3) - P[:, None], len(V) // len(P)
            up, off = np.einsum("nki,ni->k", ring, s) / len(P), np.einsum("nki,ni->k", ring, out) / len(P)
            for e in (-0.30, 0.30):
                j = int(np.argmax(np.where(off > 0, -np.abs(up - 2 * e * np.mean(wide)), -9)))
                a, b, m = fx.sew(V.reshape(len(P), k, 3)[:, j], unit(ring[:, j]), self.stitch(), closed, plain=self.crowd)
                q = np.minimum(np.floor(m).astype(int), len(P) - 1)
                w = W[q * k] if isinstance(W, np.ndarray) else W
                (f.both if both else f.add)(a, b, ("thread", THREAD), w, self.thread(t), zone="skin")
        return V

    def attach(self, name, bone, pos, turn=(0, 0, 0)):
        """An empty ATT_... that rides on a bone; its axes are the prop's axes. turn: degrees, XYZ."""
        e = bpy.data.objects.new(name, None)
        e.empty_display_type, e.empty_display_size = "ARROWS", 0.05 * self.h
        self.col.objects.link(e)
        e.parent, e.parent_type, e.parent_bone = self.rig, "BONE", bone
        b = self.rig.data.bones[bone]
        want = Matrix.LocRotScale(Vector(pos), Euler([math.radians(a) for a in turn], "XYZ"), None)
        e.matrix_parent_inverse = Matrix.Identity(4)
        e.matrix_basis = (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted() @ want
        return e

    def finish(self):
        self.made = [self.body.make(f"{self.aid}_body", ["hat_down"] if any(k[0] == "hat_down" for k in self.body.keys) else None),
                     self.face.make(f"{self.aid}_face", rig_core.FACE_KEYS)]
        self.rig["film_root"] = self.aid
        if self.quality != "proxy":
            fleece.grow(self, *self.made)
            if self.wool:                                                      # loose wool on the outline, on top of the fur: 01's limits, board/requests/04-from-01-strand-limits.md
                many = self.wool * (1 if self.quality == "mid" else 3)
                fx.fibres(self.made[0], 0.6 * many, ("CAST_knit",), 0.0075 * self.h, thick=2.0 if self.quality == "mid" else 1.2, collection=self.col)
                fx.fibres(self.made[0], 0.4 * many, ("CAST_cloth",), 0.0040 * self.h, thick=2.0 if self.quality == "mid" else 1.2, seed=1, collection=self.col)
        return self.col


# ------------------------------------------------------------------------------------------------ the head
class Head:
    """One surface whose rings spread from the lips over the muzzle, the cheeks and the skull to the back of the head.

    The mouth is a slit in it with an inside behind it, so it opens, smiles and rounds without any trick. clay: the shape of the head.
    centre: a point inside from which the whole surface can be seen. mouth_z: height of the lips at the middle. width: half the mouth, metres."""

    def __init__(self, cr, clay, centre, mouth_z, width, curl=0.10, jaw=1.3, chin=(0.55, 1.5), beak=None, clip=None, around=None, far=None, inner=None, soft_lips=1.0,
                 part=0.0):
        self.cr, self.clay, self.c, self.mw = cr, clay, A(centre), width
        self.far = far or 1.1 * cr.h
        self.clip, self.beak = clip, beak
        self.N = N = 4 * round((around or cr.lod["around"]) / 4)
        y = self.front(0.0, mouth_z)
        m = A(0, y, mouth_z) - self.c
        self.Rm = np.linalg.norm(m)
        self.m = m / self.Rm
        self.ex, self.up = A(1, 0, 0), np.cross(self.m, A(1, 0, 0))
        self.Ls = Ls = width / self.Rm
        self.curl = curl
        self.jaw_deg = math.degrees(math.asin(min(0.7, jaw * width / max(np.linalg.norm(A(0, y, mouth_z) - cr.at("jaw")), 1e-6))))    # jaw: opening in half mouth widths
        self.part = part                                                       # how far the lips stand open in rest, in mouth widths
        self.phi = phi = 2 * math.pi * np.arange(N) / N
        self.q, self.sn = np.cos(phi), np.sin(phi)
        smax = math.acosh((math.pi - 0.04) / Ls)
        K = 150
        sk = np.linspace(0, smax, K)
        a, b = self._plane(sk[:, None], phi[None])
        X = self.surf(a, b)
        d = np.linalg.norm(np.diff(X, axis=0), axis=-1)
        mid = 0.5 * (sk[1:] + sk[:-1])[:, None]
        dens = d * (1 + 2.6 * np.exp(-mid * 1.2))                             # rings are closer together round the mouth
        J = int(round(0.80 * N * cr.lod["density"] ** 0.5))
        W = np.vstack([np.zeros(N), np.cumsum(dens, 0)])
        S = np.empty((J + 1, N))
        self.jb = 0
        if beak:                                                              # one ring lies exactly on the edge of the beak
            sh = np.stack([clay.share(X[k], beak, 0.004 * cr.h) for k in range(K)])
            edge = np.array([W[max(1, int(np.argmax(sh[:, i] < 0.5))), i] for i in range(N)])
            for _ in range(3):
                edge = 0.25 * np.roll(edge, 1) + 0.5 * edge + 0.25 * np.roll(edge, -1)
            self.jb = max(4, int(round(J * float(np.mean(edge / W[-1])))) + 1)
            for i in range(N):
                w = np.concatenate([np.linspace(0, edge[i], self.jb + 1), np.linspace(edge[i], W[-1, i], J - self.jb + 1)[1:]])
                S[:, i] = np.interp(w, W[:, i], sk)
        else:
            for i in range(N):
                S[:, i] = np.interp(np.linspace(0, W[-1, i], J + 1), W[:, i], sk)
        for _ in range(4):
            S[1:-1] = 0.25 * np.roll(S[1:-1], 1, 1) + 0.5 * S[1:-1] + 0.25 * np.roll(S[1:-1], -1, 1)
        self.J, self.s = J, S
        self.a, self.b = self._plane(S, phi[None])
        P = self.surf(self.a, self.b)
        g0 = 0.010 * soft_lips * width / 0.1 * 0.1                            # lips roll in towards the slit
        roll = A(1.6, 0.35, 0.0) * g0 * 1.0
        self.roll = np.zeros((J + 1, 1, 1))
        self.roll[0], self.roll[1] = roll[0], roll[1]
        P = P - self.m * self.roll
        self.P = P
        # inside of the mouth
        self.T = self.c + self.m * self.Rm * (0.25 if inner is None else inner)
        self.tin = A(0.05, 0.22, 0.48, 0.76, 0.97)
        self.I = np.stack([self._inside(P[0], t) for t in self.tin])
        low = np.maximum(-self.sn, 0) ** 0.85
        self.wj = low[None] * (1 - smoothstep(chin[0], chin[1], S))
        if beak:                                                              # the whole lower half of the beak is the jaw
            self.wj = np.where(np.arange(J + 1)[:, None] <= self.jb, smoothstep(-0.02, 0.25, -self.sn)[None], 0) * np.where(np.arange(J + 1)[:, None] == self.jb, 0.55, 1.0)
        self.pivot = cr.at("jaw")
        self.pole = self.surf(A([math.pi - 0.001]), A([0.0]))[0]
        self.morph, self.extra = {}, []
        self.tint_fn, self.mat_fn = None, None

    # ---- the surface
    def _plane(self, s, phi):
        """The two angles (left, up) from the mouth direction of ring s, position phi. Rings are confocal ellipses round the slit."""
        q, sn = np.cos(phi), np.sin(phi)
        a, b = self.Ls * q * np.cosh(s), self.Ls * sn * np.sinh(s)
        k = np.exp(-1.3 * s)
        b = b + self.Ls * (self.curl * (q * q - 0.35) + self.part * sn * np.sqrt(np.maximum(0, 1 - q * q))) * k
        return a, b

    def surf(self, a, b):
        a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float))
        r = np.hypot(a, b)
        k = np.where(r > 1e-9, np.sin(r) / np.maximum(r, 1e-9), 1.0)
        D = np.cos(r)[..., None] * self.m + (k * a)[..., None] * self.ex + (k * b)[..., None] * self.up
        D = unit(D.reshape(-1, 3))
        t = self.clay.trace(self.c, D, self.far)
        if self.clip is not None:
            t = np.minimum(t, self.clip(D))
        return (self.c + D * t[:, None]).reshape(a.shape + (3,))

    def front(self, x, z):
        """y of the foremost surface at (x, z)."""
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        o = np.stack([x.ravel(), np.full(x.size, self.c[1]), z.ravel()], 1)
        t = self.clay.trace(o, np.broadcast_to(A(0, -1, 0), o.shape), self.far)
        y = self.c[1] - t
        return y.reshape(x.shape) if x.ndim else float(y[0])

    def _inside(self, lip, t):
        flat = lip.mean(0)
        wide = flat + (lip - flat) * (1 + 0.25 * math.sin(math.pi * min(t, 1.0)))      # roomier behind the lips than at them
        X = wide + (self.T - flat) * t * 0.95 + (flat - wide) * smoothstep(0.55, 1.0, t)
        deep = self.mw * (0.03 + 0.16 * smoothstep(0.0, 0.45, t))                     # and never through the cheek: this far below the skin at least
        for _ in range(6):
            need = np.clip(self.clay(X) + deep, 0, None)
            X = X + unit(self.T - X) * need[:, None]
        return X

    def upper(self, q, P=None):
        """Point on the upper lip, q from -1 (his right corner) to 1 (left)."""
        L = (self.P if P is None else P)[0]
        h = self.N // 2
        x, i = self.q[:h + 1][::-1], np.arange(h + 1)[::-1]
        return np.stack([np.interp(q, x, L[i, k]) for k in range(3)], -1)

    # ---- shapes of the mouth
    def key(self, name, da=0.0, db=0.0, sigma=1.1, jaw=0.0, push=None, lips=0.0):
        """Add to a shape key. da, db: how lip point phi moves left and up, in mouth widths. jaw: share of the full opening. push(P) -> 3-D offsets.
        lips: they pout forward by so many mouth widths."""
        P = self.P
        F = np.exp(-(self.s / sigma) ** 2)
        da, db = np.broadcast_to(np.asarray(da, float), (self.N,)), np.broadcast_to(np.asarray(db, float), (self.N,))
        Q = P
        if np.abs(da).max() + np.abs(db).max() > 0:
            Q = self.surf(self.a + self.Ls * da[None] * F, self.b + self.Ls * db[None] * F) - self.m * self.roll
        if lips:
            Q = Q + self.m * lips * self.mw * F[..., None]
        if push is not None:
            Q = Q + push(P.reshape(-1, 3)).reshape(P.shape)
        if jaw:
            Q = Q + self._open(P, self.wj, jaw)
        D = self.morph.setdefault(name, np.zeros_like(P))
        D += Q - P
        return self

    def _open(self, P, w, share=1.0):
        R = g.rot(x=self.jaw_deg * share)
        X = P.reshape(-1, 3) - self.pivot
        return (X @ R.T - X).reshape(P.shape) * np.asarray(w)[..., None]

    def _inner_key(self, name):
        """Inside of the mouth for a shape: follows the lips, less and less towards the throat."""
        lip = self.P[0] + self.morph[name][0]
        return np.stack([self._inside(lip, t) for t in self.tin]) - self.I

    def mouth_shapes(self, smile=1.0, cheeks=1.0, teeth_grin=0.34, puffs=1.0):
        """The contract's mouth shapes. Cheek positions follow from the corners of the mouth."""
        q, sn, mw = self.q, self.sn, self.mw
        h = self.cr.h
        up, lo = np.maximum(sn, 0), np.maximum(-sn, 0)
        N0 = self.clay
        for s, x in (("L", 1.0), ("R", -1.0)):
            c = smoothstep(0.05, 1.0, x * q)
            corner = self.upper(x * 1.0)

            def cheek(P, amount, x=x, corner=corner):
                k = corner + A(x * 0.45 * mw, 0.10 * mw, 0.75 * mw)
                w = np.exp(-(((P - k) / (0.85 * mw)) ** 2).sum(1))
                return w[:, None] * (N0.normal(P, 0.004 * h) * 0.30 + A(x * 0.05, 0, 0.30)) * mw * amount
            self.key(f"smile.{s}", da=x * 0.24 * c * smile, db=0.46 * c ** 1.4 * smile, push=lambda P, f=cheek: f(P, 0.8 * cheeks))
            self.key(f"frown.{s}", da=-x * 0.03 * c, db=-(0.52 + max(0.0, self.curl - 0.16)) * c ** 1.3 + 0.10 * lo * smoothstep(-0.3, 0.6, x * q + 0.3), sigma=0.9)

            def puff(P, x=x, corner=corner):
                k = corner + A(x * 0.55 * mw, 0.25 * mw, 0.25 * mw)
                w = np.exp(-(((P - k) / (1.15 * mw)) ** 2).sum(1))
                return w[:, None] * N0.normal(P, 0.004 * h) * mw * 0.55 * puffs
            self.key("cheek_puff", push=puff)
        self.key("cheek_puff", da=-0.12 * q, lips=0.05)
        self.key("mouth_open", da=0.06 * q, db=0.10 * up, jaw=1.0)
        r = 0.46
        self.key("mouth_o", da=(r - 1) * q, db=r * 1.05 * sn - 0.10 - self.curl * (q * q - 0.35), sigma=0.8, lips=0.10, jaw=0.10)
        self.key("grin", da=0.30 * q, db=0.50 * np.abs(q) ** 2.2 + 0.05 * up - teeth_grin * np.sqrt(np.maximum(0, 1 - q * q)) * (sn < 0), sigma=1.0,
                 push=lambda P: sum(np.exp(-(((P - (self.upper(x) + A(x * 0.45 * mw, 0.1 * mw, 0.8 * mw))) / (0.85 * mw)) ** 2).sum(1))[:, None]
                                    * (N0.normal(P, 0.004 * h) * 0.28 + A(0, 0, 0.26)) * mw * cheeks for x in (1.0, -1.0)))
        self.key("tongue_out", db=-0.10 * lo, jaw=0.35)
        self.key("nose_scrunch", db=0.16 * up * (1 - q * q), sigma=1.2, push=lambda P: np.exp(-(((P - self.upper(0.0) - A(0, 0, 1.0 * mw)) / (0.9 * mw)) ** 2).sum(1))[:, None] * A(0, -0.05, 0.22) * mw)
        return self

    def mouth_inside(self, dark="#6A1C26", throat="#260A10", tongue="#E9727E", teeth=None, teeth_h=0.26, teeth_w=0.72, tongue_w=0.55, tip=0.20, tongue_h=0.13):
        """Tongue and upper teeth. They sit in the closed mouth, hidden, and show when the lips part. tip: how far behind the lips the tongue ends (mouth widths); more for a slim lower jaw."""
        self.dark, self.throat = dark, throat
        cr, mw = self.cr, self.mw
        seg = max(8, cr.lod["seg"] // 2)
        lip = self.upper(0.0)
        inn = unit(self.T - lip)
        n = 9
        back, tip = lip + inn * 0.80 * np.linalg.norm(self.T - lip), lip + inn * tip * mw
        base = np.linspace(back, tip, n) - A(0, 0, 0.02 * mw)
        w = np.interp(np.linspace(0, 1, n), [0, 0.55, 0.9, 1], [0.7, 1.0, 0.85, 0.55]) * tongue_w * mw
        th = tongue_h * mw

        def path(share, lift=0.0, out=0.0):
            X = base + self._open(base, np.linspace(0.35, 1.0, n), share)
            X[:, 2] += lift * mw * np.sin(np.linspace(0, math.pi, n)) ** 2
            if out:
                t = np.linspace(0, 1, n) ** 1.3
                end = lip + self.m * 0.42 * mw - A(0, 0, 0.95 * mw)
                front = lip + self.m * 0.22 * mw - A(0, 0, 0.10 * mw)
                X = np.where(t[:, None] < 0.55, back + (front - back) * (t / 0.55)[:, None], front + (end - front) * ((t - 0.55) / 0.45)[:, None])
            return X
        jw = np.zeros((n, 2))
        V, F, t = g.loft(base, w, th, seg, (0, 0, 1), 3)
        W = np.zeros((len(V), len(cr.bones)))
        W[:, cr.ix["jaw"]], W[:, cr.ix["head"]] = 0.35 + 0.65 * t, 0.65 - 0.65 * t
        morphs = {"mouth_open": g.loft(path(1.0, 0.10), w, th * 1.25, seg, (0, 0, 1), 3)[0], "mouth_o": g.loft(path(0.25, -0.05), w * 0.7, th, seg, (0, 0, 1), 3)[0],
                  "tongue_out": g.loft(path(0.35, 0, 1.0), w * 1.0, th * 0.9, seg, (0, 0, 1), 3)[0], "grin": g.loft(path(0.12), w, th, seg, (0, 0, 1), 3)[0]}
        cr.face.add(V, F, ("mouth", tongue), W, mixc(tongue, dark, smoothstep(0.75, 0.0, t)), morphs, outward=V - np.repeat(V.reshape(-1, seg, 3).mean(1), seg, 0))
        if teeth:
            qs = np.linspace(-teeth_w, teeth_w, 15)
            drop, dep = teeth_h * mw * np.sqrt(np.maximum(0.12, 1 - (qs / teeth_w) ** 4)), 0.16 * mw
            shut = min(1.0, 0.22 / teeth_h)                                    # the long teeth of rabbits and mice came out under the chin of a closed mouth: they are short in there and grow when it opens
            grown = lambda k: 1.0 if k in ("grin", "mouth_open", "mouth_o") else shut
            row = lambda P, k=shut: self.upper(qs, P) + inn * dep - A(0, 0, 1) * drop[:, None] * 0.35 * k
            base_t = row(self.P)
            mk = lambda X, k=shut: g.loft(X, 0.035 * mw, drop * 0.65 * k, 8, (0, 0, 1), 2, 3.0)
            V, F, t = mk(base_t)
            ks = {k: mk(row(self.P + self.morph[k], grown(k)), grown(k))[0] for k in ("smile.L", "smile.R", "frown.L", "frown.R", "grin", "mouth_open", "mouth_o", "nose_scrunch") if k in self.morph}
            cr.face.add(V, F, ("mouth", teeth), "head", teeth, ks)
        return self

    def tooth(self, at=0.45, size=1.0, color="#FFFBF2"):
        """One small tooth that peeps over the lower lip. at: where, in half mouths, + = his left."""
        cr, mw = self.cr, self.mw
        q = A([at])
        spot = lambda P: self.upper(q, P)[0] + self.m * 0.075 * mw - A(0, 0, 0.085 * mw * size)
        r = A(0.085, 0.050, 0.150) * mw * size
        c0 = spot(self.P)
        ms = lambda V: {k: V + spot(self.P + self.morph[k]) - c0 for k in ("smile.L", "smile.R", "frown.L", "frown.R", "grin", "mouth_open", "mouth_o", "nose_scrunch", "cheek_puff") if k in self.morph}
        cr.ball(c0, r, ("mouth", color), "head", buf=cr.face, morphs=ms, shape=lambda v: v * np.stack([1 - 0.35 * np.clip(-v[:, 2], 0, 1), np.ones(len(v)), np.ones(len(v))], 1), seg=8)
        return self

    # ---- eyes
    # degrees at the inner corner, the middle and the outer corner: upper lid, lower lid. The iris fills the opening and the lids cut a little off it (22 Dec: with white all round it they all stared)
    LIDS = {"open": ((40, 48, 37), (-34, -43, -37)), "wide": ((55, 63, 51), (-41, -50, -43)), "squint": ((18, 24, 18), (-20, -22, -18)), "blink": ((-33, -27, -37), (-34, -28, -38)),
            "smile": ((34, 43, 31), (-19, -25, -23)), "grin": ((29, 41, 30), (-15, -20, -18)), "brow_sad": ((44, 40, 12), (-35, -43, -37)), "brow_down": ((10, 28, 34), (-33, -40, -35)),
            "brow_up": ((46, 54, 43), (-36, -45, -39)), "nose_scrunch": ((22, 32, 28), (-24, -26, -24)), "cheek_puff": ((32, 42, 32), (-29, -35, -30))}

    def eyes(self, iris="#3A2A22", white="#F6F2EA", lid="#888888", rim=None, size=0.62, pupil=0.36, slit=1.0, lids=None, yaw=8.0, gaze_light=1.7, glint=0.12,
             lash=0.0, scale=1.0, sleepy=0.0, rim_w=1.0, socket=None, sink=1.0, pale=0.0, wrap=178):
        """Eyeballs with iris and pupil, catchlights that stay put when the eye turns, lids like visors with a dark rim. size, pupil: angles in radians."""
        cr, L = self.cr, self.cr.L
        er = L["eye_radius"] * scale
        E = A(L["eye.L"][0])
        self.E, self.er, self.socket = E, er, (0.45 if cr.crowd else 0.60) if socket is None else socket      # weaker than it was: round a closed eye the dark ring draws an egg
        T = {k: v for k, v in self.LIDS.items()}
        T.update(lids or {})
        if not cr.crowd:                                                       # a glad face keeps its own open eyes: pulled down to one fixed angle, wide eyes lost up to 17 degrees in a smile and looked smug (10, 22 Dec). The lower lids do the smiling
            for st, more in (("smile", -2), ("grin", -3), ("cheek_puff", -2), ("brow_up", 6), ("wide", 12)):
                T[st] = (tuple(x + more for x in T["open"][0]), T[st][1])
        info = json.loads(cr.rig["film_layout"])                                # for the animators (rig_core.info, lib/lids.py): the upper lid in every shape, degrees at the inner corner, the middle, the outer corner
        info["lids"] = {st: [round(x * (1 - sleepy if x > 0 else 1), 1) for x in v[0]] for st, v in T.items()}
        cr.rig["film_layout"] = json.dumps(info)
        ns = cr.lod["eye"]
        al = 2 * math.pi * np.arange(ns) / ns
        co, si = np.cos(al), np.sin(al)
        R0, deg = math.sin(size), math.degrees(size)
        ball = lambda t, r=1.0: E + er * r * np.stack([np.sin(t) * co, np.full(ns, -np.cos(t)), np.sin(t) * si], 1)
        same = lambda c, n=1: np.broadcast_to(lin(c), (n * ns, 3))

        def sunk(P, k=1.0):
            """Closed lids lie in the face: a whole ball under them looks like an egg. What stands out of the skin is pressed towards it, most where it only just comes out,
            so that the lid runs softly into the brow. The crowd has narrower heads and its eyes stand out further, so it is pressed more."""
            P = np.array(P, float)
            yf = self.front(P[:, 0], P[:, 2])
            h = np.maximum(yf - P[:, 1], 0) / er
            P[:, 1] += k * sink * er * h * (2.35 / (h + 2.42) if cr.crowd else 1.41 / (h + 1.52))
            return P
        # The ball under a closed lid gets smaller evenly round its middle, never flatter: it turns with the gaze, and a flat one came out beside the lid as soon as somebody looked to the side (SH120, 22 Dec)
        az_, el_ = (x.ravel() for x in np.radians(np.meshgrid(np.linspace(-85, 85, 18), np.linspace(-60, 90, 16))))
        shell = E + 1.085 * er * np.stack([np.sin(az_), -np.cos(az_) * np.cos(el_), np.cos(az_) * np.sin(el_)], 1)
        out_ = self.front(shell[:, 0], shell[:, 2]) > shell[:, 1]
        small = min(1.0, (np.linalg.norm(sunk(shell) - E, axis=1)[out_].min() / er - 0.04) / 1.045)
        LAG = 0.24                                                             # half way down little of this has happened yet: 0.5 - LAG
        less = lambda P, e=E: (np.asarray(P, float) - e) * (1 - small)
        shy = lambda P, s="L", e=E: {f"blink.{s}": P - less(P, e), f"blink_mid.{s}": P + LAG * less(P, e)}
        # the white, a little rosy where it goes under the lids
        ts = np.concatenate([[size, size + 0.035], np.linspace(size + 0.30, 2.6, 6)])
        rosy = 0.50 * smoothstep(size + 0.05, size + 0.60, ts)
        cw = mixc(white, "#EBC9BE", np.repeat(rosy, ns))
        cw[:ns] = mixc(white, shade(iris, 0.35), 0.75)
        cr.face.both(np.concatenate([ball(t) for t in ts]), g.grid_faces(len(ts), ns, True), ("eye_white", white), "eye.L", cw, shy(np.concatenate([ball(t) for t in ts])), outward=E)
        # the iris, a shallow bowl under the cornea (03's, see requests/04-from-02-eyes-final.md). A wide one is lifted towards the ball, or it would lie half way inside the head
        hole = {"rest": 0.92 * math.sin(pupil) / R0}
        hole["big"], hole["small"] = min(hole["rest"] * 1.42, 0.86), hole["rest"] * 0.42
        yi = math.cos(size)
        lift = max(0.0, 1 - 0.185 / max(1 - yi, 1e-6))
        q = np.linspace(0, 1, max(4, ns // 5))

        def iris_at(rx, rz, sink=0.0):
            x, z = R0 * rx * co, R0 * rz * si
            r2 = (x * x + z * z) / R0 ** 2
            y = yi + lift * (np.sqrt(np.maximum(1 - r2 * R0 ** 2, 0)) - yi) - 0.055 * (1 - r2) - sink
            return E + er * np.stack([x, -y, z], 1)
        bowl = lambda a: np.concatenate([iris_at(a * slit + (1 - a * slit) * t, a + (1 - a) * t) for t in q])
        glow = lin(iris) * (0.5 + 0.5 * gaze_light)
        green = lin(iris)[1] / max(float(lin(iris)[0]), 1e-6)
        glow = glow * (glow / glow.max()) ** 0.40                               # purer than the paint was: greyish browns turn salmon in the deep iris,
        if glow[0] > glow[1] > glow[2]:                                        # and its pool of light leans to red: warm eyes get a little more yellow against it
            glow = glow * A(0.96, np.interp(green, [0.30, 0.55], [1.75, 1.0]), 0.50)      # brown becomes amber, but yellow must not become green
        glow = hexed(np.minimum(glow + 0.003, 0.8))
        cr.face.both(bowl(hole["rest"]), g.grid_faces(len(q), ns, True), ("iris", glow), "eye.L", iris, {"pupil_big": bowl(hole["big"]), "pupil_small": bowl(hole["small"]), **shy(bowl(hole["rest"]))}, outward=E,
                     marks=dict(ir_x=np.tile(co, len(q)), ir_y=np.tile(si, len(q)), ir_q=np.repeat(q, ns)))
        black = lambda a: np.concatenate([iris_at(a * slit * 0.4, a * 0.4, 0.03), iris_at(a * slit * 1.04, a * 1.04, 0.02)])
        cr.face.both(black(hole["rest"]), [g.grid_faces(2, ns, True), np.arange(ns)[None]], ("pupil", "#050404"), "eye.L", "#050404", {"pupil_big": black(hole["big"]), "pupil_small": black(hole["small"]), **shy(black(hole["rest"]))}, outward=E)
        ca = np.linspace(0.04, 1, max(4, ns // 5))
        edge = size + math.radians(5)
        dome = np.concatenate([ball(edge * k, 0.990 + 0.0475 * (1 - k * k)) for k in ca])
        cr.face.both(dome, [g.grid_faces(len(ca), ns, True), np.arange(ns)[None]], ("cornea", "#FFFFFF"), "eye.L", "#FFFFFF", shy(dome), outward=E)
        n = 12 if cr.crowd else 20
        qq = 2 * math.pi * np.arange(n) / n
        for dx, dz, r in ((-0.26, 0.35, glint), (0.23, -0.30, glint * 0.42))[:1 if cr.crowd else 2]:       # catchlights belong to the light: both eyes catch the same lamp, so this is not mirrored, and they stay when the eye turns
            f = unit(A(math.sin(dx), -math.cos(dx) * math.cos(dz), math.sin(dz)))
            u = unit(np.cross(f, A(0, 0, 1)))
            v = np.cross(u, f)
            D = np.concatenate([unit(f + math.tan(r * k) * (np.cos(qq)[:, None] * u + np.sin(qq)[:, None] * v)) for k in (0.03, 0.6, 1.0)])
            bulge = np.clip(1 - (np.arccos(np.clip(-D[:, 1], -1, 1)) / edge) ** 2, 0, 1)
            soft = np.repeat(A(1.0, 0.55, 0.0) if r == glint else np.zeros(3), n)[:, None] * np.ones(3)      # what is left of it in the dark
            for s in (1, -1):
                e = E * A(s, 1, 1)
                spot = e + D * (er * (1.0055 + 0.036 * bulge ** 1.4))[:, None]
                cr.face.add(spot, [g.grid_faces(3, n, True), np.arange(n)[None]], ("glint", "#FFFFFF"), "head", soft, shy(spot, "L" if s > 0 else "R", e), outward=e, marks={"glint": np.repeat(A(1.0, 0.4, 0.0), n)})

        nu = cr.lod["lid"]
        az = np.radians(np.linspace(-90, 90, nu + 1))
        t = np.clip(np.degrees(az) / 70, -1.25, 1.25)                          # -1 inner corner, 0 middle, 1 outer corner
        Y = g.rot(z=yaw)
        lift = A(32, 27, 18)                                                                                                  # joy and sorrow also take brow_down below zero (10's lib/lids.py, to -0.5), which lifts the lid further, most at the inner corner
        self.opening = (np.maximum(T["open"][0], T["wide"][0]) + lift, np.minimum(T["open"][1], T["wide"][1]), Y)

        def lidpts(e3, back, top, edge=1.0):
            i, md, o = e3
            el = md + 0.5 * (o - i) * t + (0.5 * (i + o) - md) * t * t
            if sleepy and top:
                el = el - sleepy * np.where(el > 0, el, 0)
            rows, out = [], 1.085 if top else 1.075
            for v in np.linspace(0, 1, max(5, nu // 3)):
                rows.append((back + (el - back) * v, out + 0.025 * v ** 5))
            d = 1.0 if top else -1.0
            w = np.maximum(edge * rim_w * (2.9 if top else 1.25) * (0.72 + 0.28 * np.cos(np.radians(90) * np.clip(t, -1, 1))), 1.2)      # the edge, in degrees, thinner in the corners
            w, b = w * (1.0 if top else 0.8), 1.0 if top else 0.28            # the lower edge is hardly a bead: a thick one with a shadow below reads as spectacles (03)
            rows += [(el - d * 0.6, out + 0.042 * b), (el - d * w * 0.55, out + 0.052 * b), (el - d * w, out + 0.036 * b), (el - d * (w + 0.6), out - 0.02), (el - d * (w - 1.5), 0.995)]
            P = []
            for e, r in rows:
                e = np.radians(e)
                P.append(er * r * np.stack([np.sin(az), -np.cos(az) * np.cos(e), np.cos(az) * np.sin(e)], 1))
            return E + np.concatenate(P) @ Y.T
        rows = max(5, nu // 3) + 5
        self.pale = (pale, lid)                                                # dark fur: lids this much towards their own colour, or a shut eye is a black patch without a line
        self.lidskin = []                                                      # (piece, points, how much of the face's own colour, shadow): finish() paints the lids like the face around them
        c_lid, rim = lin(lid), rim or hexed(lin(lid) * 0.015 + lin("#26110C") * 0.95)      # dark brown (03 measured it on Marmalade), never black: this line is what one sees of an eye from afar
        for top, back in ((True, wrap), (False, -wrap)):                       # wrap: how far round the ball the lids go, degrees. A narrow head leaves the back of the ball bare (Juniper from the side and from behind)
            k = 0 if top else 1
            get = lambda st: lidpts(T[st][k], back, top, (1.8 if cr.crowd else 2.4) if st == "blink" and top else 1.0)      # a closed eye is only this line: it must be read as a lash line, not as a ball
            o, shut = get("open"), sunk(get("blink"))
            if not top:                                                        # under the dark line of a closed eye nothing pale may catch the light: the edge of the lower lid goes in
                shut = shut + A(0, 0.13, 0) * er
            h3 = tuple(0.5 * (a + b) for a, b in zip(T["open"][k], T["blink"][k]))
            ms = {"blink.L": shut, "blink_mid.L": o + sunk(lidpts(h3, back, top, 1.3 if top else 1.0), 0.5 - LAG) - 0.5 * (o + shut)}
            for st in ("wide", "squint", "smile", "grin", "brow_sad", "brow_down", "brow_up", "nose_scrunch", "cheek_puff"):
                ms[f"lid_{st}.L"] = get(st)
            rc = np.repeat(np.arange(rows), nu + 1)
            c_rim = mixc(rim, lid, 0.0 if top else 0.78)                       # softer on the lower lid: a dark ring all round makes a face look tired
            near = ((0.26 if cr.crowd else 0.42) if top else 0.12) * smoothstep(0.78, 1.0, rc / (rows - 6))[:, None] * A(0.80, 1.0, 0.92)       # shadow on the lid towards its edge
            C = np.where((rc >= rows - 4)[:, None], c_rim, np.where((rc == rows - 5)[:, None], mixc(c_rim, c_lid, 0.25), c_lid * (1 - near)))
            v_ = np.clip(rc / (rows - 6), 0, 1)
            self.lidskin.append((len(cr.face.C), o, (1 - 0.70 * smoothstep(0.40, 1.0, v_)) * (rc < rows - 5) if top else np.where(rc < rows - 4, 1.0, 0.8), near[:, 0]))
            fr = np.repeat(np.arange(rows - 1), nu)
            f = g.grid_faces(rows, nu + 1)
            cr.face.both(o, [f[fr < rows - 6], f[fr >= rows - 6]], [("fur", lid), ("lash", rim)], "head", C, ms, outward=E, zone="lid", much=np.interp(rc / (rows - 6), [0, 0.26, 0.34, 1], [0, 0, 1, 1]))
            if not top and not cr.crowd:                                       # the wet line on the edge of the lower lid
                def wet(e3):
                    i, md, o_ = e3
                    el = md + 0.5 * (o_ - i) * t + (0.5 * (i + o_) - md) * t * t
                    w = np.maximum(rim_w * 1.25 * (0.72 + 0.28 * np.cos(np.radians(90) * np.clip(t, -1, 1))), 1.2)
                    P = []
                    for d_, r in ((-0.1, 1.040), (0.5, 1.046), (1.1, 1.040), (1.8, 1.012), (2.3, 0.990)):
                        e = np.radians(el + w + d_)
                        P.append(er * r * np.stack([np.sin(az), -np.cos(az) * np.cos(e), np.cos(az) * np.sin(e)], 1))
                    return E + np.concatenate(P) @ Y.T
                keep = np.abs(np.degrees(az[:-1] + az[1:]) / 2) < 62
                fw = g.grid_faces(5, nu + 1)[np.tile(keep, 4)]
                w0, ws = wet(T["open"][1]), sunk(wet(T["blink"][1])) + A(0, 0.16, 0) * er
                wm = {n_: wet(T[n_[4:-2]][1]) for n_ in ms if n_.startswith("lid_")}
                wm |= {"blink.L": ws, "blink_mid.L": w0 + sunk(wet(tuple(0.5 * (a + b) for a, b in zip(T["open"][1], T["blink"][1]))), 0.5 - LAG) - 0.5 * (w0 + ws)}
                cr.face.both(w0, fw, ("wet", "#C9897C"), "head", "#C9897C", wm, outward=E)
            if top and lash > 0:                                               # a few thick lashes at the outer corner
                for j, tt in enumerate((0.50, 0.68, 0.84)):
                    i0 = int(round(nu * (0.5 + tt * 70 / 180)))
                    row = (rows - 3) * (nu + 1) + i0

                    def lashpts(P, j=j, row=row, dz=1.0):
                        r0 = P[row]
                        d = unit(unit(r0 - E) * 0.55 + A(0.55 + 0.18 * j, -0.25, dz * (0.50 - 0.22 * j) - 0.30 * (1 - dz)))
                        ln = lash * er * (1.0 - 0.12 * j) * (1.0 if dz > 0 else max(1.0, 0.24 / lash))
                        return np.stack([r0 - d * 0.02 * er, r0 + d * ln * 0.5, r0 + d * ln + A(0, 0, 0.18 * ln * dz)])
                    wd = A(0.055, 0.045, 0.008) * er
                    mk = lambda P, dz=1.0: g.loft(lashpts(P, dz=dz), wd, wd * 0.6, 6, (0, -1, 0), 1)[0]
                    v, f, _ = g.loft(lashpts(o), wd, wd * 0.6, 6, (0, -1, 0), 1)
                    cr.face.both(v, f, ("lash", rim), "head", rim, {n: mk(P, -0.6 if n == "blink.L" else 1.0) for n, P in ms.items()}, zone="lash")      # lashes of a closed eye hang down
        # the skin round the eye joins in a little
        for s, x in (("L", 1.0), ("R", -1.0)):
            Es = E * A(x, 1, 1)

            def skin(P, below, amount, Es=Es):
                w = np.exp(-(((P - Es - A(0, -0.3 * er, (-1.05 if below else 1.05) * er)) / A(0.9 * er, 1.0 * er, 0.45 * er)) ** 2).sum(1))
                return w[:, None] * A(0, -0.25 * abs(amount), amount) * er
            for k, bl, am in (("squint", True, 0.22), ("smile", True, 0.12), ("wide", False, 0.10), ("brow_up", False, 0.22), ("brow_down", False, -0.20), ("brow_sad", False, 0.06), ("blink", False, -0.04)):
                self.key(f"{k}.{s}", push=lambda P, bl=bl, am=am: skin(P, bl, am))
        return self

    def over_eye(self, x, z):
        """Foremost surface including lids."""
        y = self.front(x, z)
        q = (1.13 * self.er) ** 2 - (np.abs(x) - self.E[0]) ** 2 - (z - self.E[2]) ** 2
        return np.minimum(y, np.where(q > 0, self.E[1] - np.sqrt(np.maximum(q, 0)), 1e9))

    def brows(self, color, high=1.42, wide=0.95, thick=0.13, arch=0.16, tilt=0.0, inner=-0.80, kind="fur", taper=(0.55, 1.0, 0.25), out=0.6, move=1.0, hug=None):
        """Tufts above the eyes that do most of the acting. Lengths in eye radii.
        hug: the brow lies along the side of the head, so far off the skin. For a narrow forehead with eyes at the sides: seen from the front there is no head behind the outer end, and the brow hung in the air (Juniper, 22 Dec)."""
        cr, E, er = self.cr, self.E, self.er
        n = 9
        t = np.linspace(0, 1, n)

        def pts(di=0.0, dm=0.0, do=0.0, inn=0.0):
            x = E[0] + er * (inner + inn * (1 - t) + (wide - inner) * t)
            z = E[2] + er * (high + tilt * (t - 0.5) + arch * np.sin(math.pi * t) + move * (di * (1 - t) ** 1.5 + dm * np.sin(math.pi * t) + do * t ** 1.5))
            if not hug:
                return np.stack([x, self.over_eye(x, z) - out * thick * er, z], 1)
            P = E + np.stack([x - E[0], np.full(n, -0.70 * er), z - E[2]], 1) @ self.opening[2].T      # laid out as the eye looks, then onto the skin, never into the lid
            for _ in range(14):
                P = P - self.clay.normal(P, 0.004 * cr.h) * np.clip(self.clay(P) - hug * er, -0.4 * er, 0.4 * er)[:, None]
                r = np.linalg.norm(P - E, axis=1, keepdims=True)
                P = E + (P - E) * np.maximum(r, 1.20 * er) / r
            return P
        w = np.interp(t, [0, 0.4, 1], taper) * thick * er * (1.0 if cr.crowd else A(0.45, 0.62, 0.62)[np.minimum(np.arange(n), 2)])      # under real hairs the strip itself is thin: its round end lay bare
        mk = lambda P: g.loft(P, w, w * 0.75, max(7, cr.lod["seg"] // 2), (0, -1, 0), 3)
        V, F, _ = mk(pts())
        ms = {"brow_up.L": mk(pts(0.34, 0.14, 0.30))[0], "brow_down.L": mk(pts(-0.52, -0.16, -0.10, -0.18))[0], "brow_sad.L": mk(pts(0.46, -0.02, -0.42, -0.06))[0],
              "nose_scrunch": mk(pts(-0.26, -0.10, 0.0, -0.06))[0], "wide.L": mk(pts(0.10, 0.05, 0.10))[0], "squint.L": mk(pts(-0.10, -0.06, -0.04))[0]}
        P0 = pts()
        cr.face.both(V, F, (kind, color), "head", color, ms, outward=V - P0[np.clip((np.arange(len(V)) // max(7, cr.lod["seg"] // 2)) - 3, 0, n - 1)], zone="brow",
                     way=unit(np.gradient(P0, axis=0))[np.clip((np.arange(len(V)) // max(7, cr.lod["seg"] // 2)) - 3, 0, n - 1)])
        return self

    def nose(self, z, size, color, kind="nose", tri=0.5, out=0.35, bone="head"):
        """Rounded triangle. size: (half width, half depth, half height)."""
        c = A(0, self.front(0.0, z) - size[1] * out, z)
        self.nose_at = c

        def shape(v):
            v[:, 0] *= 1 + tri * v[:, 2]
            return v
        scr = lambda v: {"nose_scrunch": c + (v - c) * A(1.18, 1, 0.85) + A(0, 0, 0.55 * size[2]), "smile.L": v + A(0.05, 0, 0.04) * size[0], "smile.R": v + A(-0.05, 0, 0.04) * size[0],
                         "mouth_o": v + A(0, 0, 0.10 * size[2])}
        self.cr.ball(c, size, (kind, color), bone, buf=self.cr.face, morphs=scr, shape=shape, seg=max(10, self.cr.lod["seg"]))
        for s in (1, -1):
            self.cr.ball(c + A(s * size[0] * 0.42, -size[1] * 0.80, -size[2] * 0.30), A(0.15, 0.07, 0.11) * size[0], ("nose", shade(color, 0.35)), bone, buf=self.cr.face, seg=8,
                         morphs=lambda v: {"nose_scrunch": v + A(0, 0, 0.55 * size[2])})
        return self

    def whiskers(self, color, length, z, spread=0.5, x=0.75, n=3, thick=0.0035):
        cr = self.cr
        if cr.crowd and cr.quality == "light":                                    # thinner than a tenth of a pixel at 10 m
            return self
        for i in range(n):
            k = i - (n - 1) / 2
            zz = z + k * 0.16 * self.mw
            y = self.front(x * self.mw, zz)
            p0 = A(x * self.mw, y + 0.004 * cr.h, zz)
            d = unit(A(1.0, -0.05, spread * k * 0.55))
            p = np.stack([p0, p0 + d * length * 0.5 + A(0, 0, 0.03 * length), p0 + d * length + A(0, 0.08 * length, -0.05 * length)])
            p = g.curve(p, 7)
            r = np.linspace(1.0, 0.12, 7) * 0.68 * thick * cr.h
            v, f, _ = g.loft(p, r, r, 5, (0, -1, 0), 1)
            cr.face.both(v, f, ("skin", color), "head", color, {"nose_scrunch": v + A(0, 0, 0.12 * self.mw), "smile.L": v + A(0.04, 0, 0.12) * self.mw, "cheek_puff": v + A(0.08, -0.1, 0) * self.mw}, zone="whisker")
        return self

    # ---- done
    def clear_eyes(self):
        """Skin that bulges in front of the eyeball inside the opening of the lids goes behind it: an owl's face discs cut a jagged piece out of the pupils (22 Dec).
        Behind the iris, not only behind the ball: the iris is a bowl up to 0.27 radii deep under a clear cornea, and what lies between the two is seen.
        Only what stands right in front of the ball. A muzzle beside it also lies in the opening as the eye sees it; pulled in as well, it took the lips along,
        and then every shape key opened the mouth (Pip and villagers, 22 Dec 21:15). tools/mouthleak.py checks it.
        An owl has a flat face disc all round the eye. Everybody else has a muzzle below it that covers a corner of the eye by right: there only the skin above and between
        the eyes is cleared, or the muzzle gets horns beside the shut lids (Hazel, Bramble)."""
        if getattr(self, "opening", None) is None:
            return
        up, low, Y = self.opening
        shape = self.P.shape
        P = self.P.reshape(-1, 3).copy()
        hold = np.zeros(len(P))
        for side in (1, -1):
            v = (P * A(side, 1, 1) - self.E) @ Y                                # as the lids see it: across and up, degrees
            r = np.maximum(np.linalg.norm(v, axis=1), 1e-9) / self.er
            az = np.degrees(np.arcsin(np.clip(v[:, 0] / (r * self.er), -1, 1)))
            el = np.degrees(np.arctan2(v[:, 2], -v[:, 1]))
            t = np.clip(az / 70, -1.25, 1.25)
            line = lambda e: e[1] + 0.5 * (e[2] - e[0]) * t + (0.5 * (e[0] + e[2]) - e[1]) * t * t
            # the inner corner keeps its skin: cleared too, the lash line ran down to the nose and Pip looked stern (22 Dec 23:02)
            top = smoothstep(25, 55, el) * smoothstep(-64, -44, az)
            if self.cr.p.get("species") == "owl":                                # the face disc stands beside the eye: cleared there, it got a hard step at the outer corner (Hoot, 22 Dec 23:21)
                top = top * smoothstep(60, 42, az)
            # top:                                            # above the iris the lid (1.085) hides what goes in. A point left outside there pulls its face right across the iris of an eye that looks 30 degrees up
            k = smoothstep(-9, 3, np.minimum(line(up) - el, el - line(low))) * smoothstep(88, 72, np.abs(az)) * smoothstep(0.30 * top + 1e-3, 0, v[:, 1] / self.er) * (r < 1.9)
            k = k * smoothstep(1.15 + 0.60 * top, 0.97 + 0.45 * top, np.hypot(v[:, 0], v[:, 2]) / self.er) * smoothstep(0.12, 0.45, np.broadcast_to(self.s, shape[:2]).ravel())
            if self.cr.p.get("species") != "owl":
                k = k * smoothstep(-4, 14, el) * smoothstep(1.55 + 0.35 * top, 1.25 + 0.30 * top, r)
            deep = 0.66 + 0.31 * smoothstep(70, 92, el)                             # behind the iris, but over it only just behind the ball: no trench behind the lid
            v = v * (1 - k * np.maximum(r - deep, 0) / r)[:, None]
            m = k > 0
            hold = np.maximum(hold, smoothstep(0.0, 0.5, k) * smoothstep(1.10, 0.99, np.linalg.norm(v, axis=1) / self.er))
            P[m] = ((v @ Y.T + self.E) * A(side, 1, 1))[m]
        far = np.linalg.norm(P - self.P.reshape(-1, 3), axis=1)
        print(f"[film] {self.cr.aid}: skin in front of the eyes moved back: {int((far > 1e-4).sum())} points, at most {far.max() / self.er:.2f} eye radii")
        self.P = P.reshape(shape)
        for k in self.morph:                                                   # what is hidden behind the ball stays there: raised brows lifted it with the forehead, right in front of an iris that looks up (22 Dec 22:43, tools/eyesup.py)
            self.morph[k] = self.morph[k] * (1 - hold).reshape(shape[:-1] + (1,))

    def finish(self, tint, kind="fur", color="#888888", lips=None, beak=None):
        """tint(P, N) -> colours. beak: (kind, '#hex') for the rings inside the beak's edge."""
        cr, N, J = self.cr, self.N, self.J
        self.clear_eyes()
        P = self.P.reshape(-1, 3)
        nr = self.clay.normal(P, 0.004 * cr.h)
        cr.attach("ATT_FX_breath", "head", self.P[0].mean(0) + A(0, -0.25, 0) * self.mw, (8, 0, 0))      # breath and shouts start here, along its -Y
        C = np.array(np.broadcast_to(tint(P, nr), P.shape))
        if getattr(self, "E", None) is not None:                              # the socket: darker and warmer round the eye, so that it lies in the head and is not stuck on it
            d = np.minimum(np.linalg.norm(P - self.E, axis=1), np.linalg.norm(P - self.E * A(-1, 1, 1), axis=1)) / self.er
            C = C * (1 - self.socket * (0.35 + 0.65 * smoothstep(-0.3, 0.6, (P[:, 2] - self.E[2]) / self.er))[:, None] * np.exp(-(np.maximum(d - 1.0, 0) / 0.16) ** 2)[:, None] * A(0.46, 0.58, 0.52))
        for i, X, share, dark in getattr(self, "lidskin", []):
            for j, side in ((i, 1), (i + 1, -1)):
                paint = np.array(np.broadcast_to(tint(X * A(side, 1, 1), nr[:1] * 0 + unit(X - self.E) * A(side, 1, 1)), X.shape)) * (1 - dark[:, None] * A(0.80, 1.0, 0.92))
                paint = paint + (lin(self.pale[1]) - paint) * self.pale[0]
                cr.face.C[j] = cr.face.C[j] + (paint - cr.face.C[j]) * share[:, None]
        if lips is not None:
            k = (0.75 * np.exp(-(self.s / 0.16) ** 2)).reshape(-1, 1)
            C = C * (1 - k) + lin(lips) * k
        W = self.clay.weights(P)
        w = self.wj.reshape(-1, 1)
        J1 = np.zeros((1, len(cr.bones)))
        J1[0, cr.ix["jaw"]] = 1
        W = W * (1 - w) + J1 * w
        face = g.grid_faces(J + 1, N, True)
        mats = (kind, color)
        if beak:
            jb = self.jb
            # the ring on the edge exists twice, once in each colour
            rows = np.repeat(np.arange(J + 1), N)
            C = np.where((rows <= jb)[:, None], mixc(beak[1], shade(beak[1], 0.78), smoothstep(0.5, 1.0, rows / max(jb, 1))), C)
            edge = P.reshape(J + 1, N, 3)[jb]
            a = np.arange((jb + 1) * N)
            b = np.arange(jb * N, (J + 1) * N)
            pick = np.concatenate([a, b])
            col = np.concatenate([C[a], np.concatenate([tint(edge, nr.reshape(J + 1, N, 3)[jb]), C[(jb + 1) * N:]])])
            f1 = g.grid_faces(jb + 1, N, True)
            f2 = g.grid_faces(J - jb + 1, N, True) + (jb + 1) * N
            ms = {k: (P + D.reshape(-1, 3))[pick] for k, D in self.morph.items()}
            fan = np.stack([(len(pick) - N) + np.arange(N), (len(pick) - N) + (np.arange(N) + 1) % N, np.full(N, len(pick))], 1)
            V = np.vstack([P[pick], self.pole])
            nr2 = np.vstack([nr[pick], unit(self.pole - self.c)])
            ms = {k: np.vstack([v, self.pole]) for k, v in ms.items()}
            flip = (np.cross(V[f2[:, 2]] - V[f2[:, 0]], V[f2[:, 3]] - V[f2[:, 1]]) * nr2[f2[:, 0]]).sum() < 0
            order = (lambda f: f[:, ::-1]) if flip else (lambda f: f)
            cr.face.add(V, [order(f1), order(f2), order(fan)], [beak, mats, mats], np.vstack([W[pick], W[-1:]]), np.vstack([col, C[-1:]]), ms, zone="head")
        else:
            V = np.vstack([P, self.pole])
            fan = np.stack([J * N + np.arange(N), J * N + (np.arange(N) + 1) % N, np.full(N, len(P))], 1)
            ms = {k: np.vstack([P + D.reshape(-1, 3), self.pole]) for k, D in self.morph.items()}
            cr.face.add(V, [face, fan], mats, np.vstack([W, W[-1:]]), np.vstack([C, C[-1:]]), ms, outward=np.vstack([nr, unit(self.pole - self.c)]), zone="head")
        # inside of the mouth
        L0 = self.P[0]
        V = np.concatenate([L0[None], self.I]).reshape(-1, 3)
        r = len(self.tin) + 1
        ms = {k: V + np.concatenate([D[0][None], self._inner_key(k)]).reshape(-1, 3) for k, D in self.morph.items()}
        w = np.concatenate([[1.0], 1 - 0.8 * self.tin])[:, None] * self.wj[0][None]
        W = np.zeros((r * N, len(cr.bones)))
        W[:, cr.ix["jaw"]], W[:, cr.ix["head"]] = w.ravel(), 1 - w.ravel()
        t = np.repeat(np.concatenate([[0.0], self.tin]), N)
        C = mixc(self.dark, self.throat, smoothstep(0.1, 0.7, t))
        cr.face.add(V, [g.grid_faces(r, N, True), np.array([list(range((r - 1) * N, r * N))])], ("mouth", self.dark), W, C, ms)
        return self


# ------------------------------------------------------------------------------------------------ ears, hands, feet
def ear(cr, pts, wide, line, outer, inner, cup=0.35, thick=0.012, face=(0, -1, 0), side="L", kind="fur", rows=None, margin=0.80, tips=None, both=False, buf=None):
    """A cupped shell along pts. wide: half widths along it. face: direction the open side looks. thick in metres. tips: colour of the last fifth."""
    n = rows or max(9, cr.lod["seg"])
    P = g.curve(pts, n)
    t = np.linspace(0, 1, n)
    w = np.asarray(wide(t) if callable(wide) else np.interp(t, np.linspace(0, 1, len(wide)), wide), float)
    seg = 2 * max(8, cr.lod["seg"] // 2 + 2)
    T, B, U = g.frames(P, face)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    u, sn = np.cos(a), np.sin(a)
    V, C, K = [], [], []
    for i in range(n):
        hollow = -cup * w[i] * (1 - u * u)
        th = min(thick, 0.6 * w[i]) * np.sign(sn) * np.abs(sn) ** 0.7
        V.append(P[i] + (w[i] * u)[:, None] * B[i] + (hollow + th)[:, None] * U[i])
        k = (sn > 0) * smoothstep(margin + 0.12, margin - 0.10, np.abs(u)) * smoothstep(0.02, 0.16, t[i]) * smoothstep(0.99, 0.88, t[i])
        base = lin(outer) if tips is None else mixc(outer, tips, float(smoothstep(0.72, 0.86, t[i])))
        C.append(base + (lin(inner) - base) * k[:, None])
        K.append(k)
    V, C = np.concatenate(V), np.concatenate(C)
    W = cr.chain_weights(line, np.repeat(t * line.S[-1], seg))
    F = g.grid_faces(n, seg, True)
    F = F if (np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]) * (V - np.repeat(P, seg, 0))[F[:, 0]]).sum() > 0 else F[:, ::-1]
    K = np.concatenate(K)
    inside = K[F].mean(1) > 0.5
    b = buf or cr.body
    ends = []
    for i, way in ((n - 1, T[-1]), (0, -T[0])):
        q = np.arange(i * seg, (i + 1) * seg)
        nr = np.cross(V[q[seg // 2]] - V[q[0]], V[q[3 * seg // 4]] - V[q[seg // 4]])
        ends.append((q if nr @ way > 0 else q[::-1])[None])
    (b.both if both else b.add)(V, [F[~inside], *ends, F[inside]], [(kind, outer)] * 3 + [("earin", inner)], W, C, zone="ear", way=np.repeat(T, seg, 0), much=K,
                                    aim=np.concatenate([-0.9 * u[:, None] * B[i] + 0.35 * U[i] for i in range(n)]), marks={"ear_u": np.tile(u, n), "ear_t": np.repeat(t, seg)})
    return V


def round_ear(cr, root, top, wide, line, outer, inner, face=(0, -1, 0), rim=0.034, bowl=0.42, thick=0.026, both=True, buf=None):
    """The ear of a mouse: a thin leaf with a rolled rim and a hollow that is deepest below the middle. root, top: ends of its middle line. wide: half width, metres. rim, bowl, thick: parts of wide."""
    root, top = A(root), A(top)
    T, long = unit(top - root), 0.5 * float(np.linalg.norm(top - root))
    U = unit(A(face) - T * (A(face) @ T))
    B = np.cross(U, T)
    n = 2 * round((1.3 if cr.crowd else 1.2) * cr.lod["seg"])
    ph = np.linspace(0, 2 * math.pi, n, endpoint=False)
    r0, th = rim, 0.5 * thick
    # the path from the middle of the hollow outwards, round the rim, and back to the middle behind: (radius, height over the leaf, how much it is hollow side)
    a = np.radians(np.linspace(-35, 215, 9 if cr.crowd else 13))
    path = [(q * (1 - 2.1 * r0), th, 1.0) for q in np.linspace(0.02, 1, 7 if cr.crowd else 9)]
    path += [(1 - r0 - r0 * math.cos(x), r0 * 0.55 + r0 * 1.15 * math.sin(x), float(smoothstep(150, 95, math.degrees(x)))) for x in a]            # rosy right over the edge: with the grey of the back in front it looked like the rim of a cup
    path += [(q * (1 - 1.9 * r0), -th, 0.0) for q in np.linspace(1, 0.02, 6 if cr.crowd else 8)]
    V, C, K, G, R = [], [], [], [], []
    up, side = np.cos(ph), np.sin(ph)
    wave = 1 + 0.018 * np.sin(3 * ph + 0.6) + 0.012 * np.sin(5 * ph + 2.0)
    broad = 1 + 0.16 * smoothstep(0.1, -0.7, up)                                # broader where it grows out of the head
    for r, z, k in path:
        rr = r * wave
        leaf = -bowl * (1 - np.clip(rr, 0, 1) ** 2) * (0.62 + 0.38 * np.exp(-((rr * up + 0.28) ** 2 + (rr * side) ** 2) / 0.22))      # hollow
        leaf = leaf - 0.10 * (rr * side) ** 2 + 0.07 * rr * up                     # the whole leaf bends back a little at its sides
        V.append(root + T * (long * (1 + rr * up))[:, None] + B * (wide * rr * side * broad)[:, None] + U * (wide * (leaf + z))[:, None])
        depth = float(smoothstep(0.75, 0.05, r))
        rose = mixc(mixc(inner, "#FFFFFF", 0.22), mixc(inner, "#D0305E", 0.62), depth * 0.60 + 0.40 * smoothstep(0.1, -0.9, up) * (1 - 0.5 * r))
        C.append(lin(outer) + (rose - lin(outer)) * k)
        K.append(np.full(n, k))
        G.append(T * 0.9 + (T * up[:, None] + B * side[:, None]) * (0.6 * r))
        R.append(np.full(n, r))
    V, C, K = np.concatenate(V), np.concatenate(C), np.concatenate(K)
    m = len(path)
    F = g.grid_faces(m, n, True)
    caps = [np.arange(n)[None], np.arange((m - 1) * n, m * n)[None, ::-1]]
    want = U
    f0 = F[: n]                                                                # the first ring of faces lies in the hollow and must look forwards
    if (np.cross(V[f0[:, 2]] - V[f0[:, 0]], V[f0[:, 3]] - V[f0[:, 1]]) @ want).sum() < 0:
        F = F[:, ::-1]
    for i, w_ in ((0, want), (1, -want)):
        q = caps[i][0]
        if np.cross(V[q[n // 3]] - V[q[0]], V[q[2 * n // 3]] - V[q[0]]) @ w_ < 0:
            caps[i] = caps[i][:, ::-1]
    s_ = np.clip((V - root) @ T / (2 * long), 0, 1)
    cup = K[F].mean(1) > 0.5
    b = buf or cr.body
    u = np.tile(side, m) * np.concatenate(R)
    (b.both if both else b.add)(V, [F[cup], caps[0], F[~cup], caps[1]], [("earskin", inner)] * 2 + [("earback", outer)] * 2, cr.chain_weights(line, s_ * line.S[-1]), C, zone="ear", way=np.concatenate(G), much=K,
                                    marks={"ear_u": u, "ear_t": s_, "ear_r": np.concatenate(R)})
    return V


def hand(cr, colors, mitten=False, fat=1.0, pads=None, cuff=None, kind="fur", thumb=1.0):
    """Both hands. colors: '#hex'. mitten: fingers in one bag. pads: colour of the palm."""
    L, hs = cr.L, cr.p["hand"] * cr.h * fat
    w, e = A(L["hand.L"][0]), A(L["hand.L"][1])
    d, pm = unit(e - w), A(L["palm.L"])
    y = np.cross(pm, d)
    R = np.stack([d, y, pm], 1)
    c = cr.clay()
    c.ell("palm", w + d * hs * 0.32, A(0.46, 0.44, 0.27) * hs, "hand.L", 0, "hand", turn=R)
    c.ell("heel", w + d * hs * 0.06, A(0.26, 0.30, 0.22) * hs, {"hand.L": 0.8, "forearm.L": 0.2}, 0.12 * hs, "hand", turn=R)
    for f in "abc":
        a0, a1, a2 = A(L[f"finger_{f}_01.L"][0]), A(L[f"finger_{f}_01.L"][1]), A(L[f"finger_{f}_02.L"][1])
        ln = cr.line(f"finger_{f}_01.L", f"finger_{f}_02.L")
        r = (0.175 if mitten else 0.155) * hs
        c.tube(f"finger_{f}", [a0 - d * 0.18 * hs, a0, a1, a2 - d * r * 0.4], [r * 0.95, r, r * 1.02, r * 0.95], ln, (0.24 if mitten else 0.07) * hs, "hand", reach=0.10 * hs)
    a0, a1, a2 = A(L["thumb_01.L"][0]), A(L["thumb_01.L"][1]), A(L["thumb_02.L"][1])
    c.tube("thumb", [a0, a1, a2 - unit(a2 - a1) * 0.05 * hs], A(0.165, 0.16, 0.145) * hs * thumb, cr.line("thumb_01.L", "thumb_02.L"), 0.10 * hs, "hand", reach=0.10 * hs)
    lo = np.minimum(np.minimum(w, e), A(L["finger_b_02.L"][1])) - 0.55 * hs
    hi = np.maximum(np.maximum(w, e), A(L["finger_b_02.L"][1])) + 0.55 * hs
    lo[1] = min(lo[1], a2[1] - 0.3 * hs)

    def tint(V, N, tags, C):
        if not pads:
            return C
        k = smoothstep(0.55, 0.85, N @ pm) * smoothstep(0.75, 0.55, np.linalg.norm((V - w - d * hs * 0.34) @ R / (A(0.40, 0.36, 1) * hs), axis=1))
        return C + (lin(pads) - C) * k[:, None]
    cr.solid(c, {"hand": (kind, colors)}, cell=cr.lod["hand"] * cr.p["hand"] * cr.h, lo=lo, hi=hi, tint=tint, mirror=True, smooth=3, zone="hand")
    if cuff:                                                                  # knitted wrist
        t = np.linspace(0, 2 * math.pi, 4 * (cr.lod["seg"] // 2), endpoint=False)
        o = np.cos(t)[:, None] * y + np.sin(t)[:, None] * pm
        base = w - d * 0.10 * hs
        cr.hem(base + o * 0.33 * hs, o, 0.16 * hs, 0.06 * hs, ("knit", cuff), {"hand.L": 0.6, "forearm.L": 0.4}, both=True, side=d)


def foot(cr, color, kind="fur", wide=0.24, high=0.75, toes=3, toe_r=0.42, pads=None, toe_color=None, boot=None):
    """Both feet: a paw with a flat sole and round toes. wide, in foot lengths; high, in ankle heights."""
    L = cr.L
    fl, an = cr.p["foot"] * cr.h, cr.p["ankle"] * cr.h
    hx = L["foot.L"][0].x
    heel, ball = L["sole.L"]["heel"].y, L["sole.L"]["ball"].y
    ay = L["foot.L"][0].y
    c = cr.clay()
    c.ell("heel", (hx, ay + 0.02 * fl, an * 0.55 * high), (fl * wide * 0.92, abs(heel - ay) * 0.95 + 0.03 * fl, an * 0.80 * high), "foot.L", 0, "foot")
    c.ell("mid", (hx, (heel + ball) * 0.5, an * 0.45 * high), (fl * wide, (heel - ball) * 0.58, an * 0.78 * high), "foot.L", 0.12 * fl, "foot")
    r = fl * wide * toe_r * (3 / max(toes, 1)) ** 0.7
    for i in range(toes):
        u = (i - (toes - 1) / 2) / max((toes - 1) / 2, 0.5)
        x = hx + u * fl * wide * 0.66
        c.ell(f"toe{i}", (x, ball - fl * (0.10 - 0.055 * u * u), r * 0.62), (r, r * 1.35, r * 0.92), "toe.L", 0.05 * fl, "foot", reach=0.10 * fl)
    if boot:
        c.ell("shaft", (hx, ay + 0.01 * fl, an * 1.2), (fl * wide * 0.86, fl * wide * 0.86, an * 0.9), {"foot.L": 0.5, "shin.L": 0.5}, 0.08 * fl, "foot")
    c.floor(0.0, 0.015 * fl)
    m = max(0.42, 1.5 * wide + (0.10 if boot else 0))
    lo, hi = A(hx - fl * m, ball - fl * (0.10 + max(0.32, 1.6 * r / fl)), -0.02 * fl), A(hx + fl * m, heel + fl * 0.26, an * 2.7)

    def tint(V, N, tags, C):
        if toe_color:
            C = C + (lin(toe_color) - C) * smoothstep(ay - 0.18 * fl, ay - 0.34 * fl, V[:, 1])[:, None]
        return C
    cr.solid(c, {"foot": (kind, color)}, cell=min(cr.lod["foot"] * fl, 0.30 * an * high), lo=lo, hi=hi, tint=tint, mirror=True, smooth=3, zone="foot")      # a thin foot needs a finer grid, or its web vanishes


def tail(cr, radii, color, bands=None, kind="fur", squash=1.0, seg=None, wave=0.0):
    """radii: half widths along the tail, metres. bands: f(t) -> colours."""
    ln = cr.line(*[f"tail_{i:02d}" for i in range(1, 7)], blend=0.5)
    n = 13 if cr.crowd else 25
    P = ln.points(n)
    t = np.linspace(0, 1, n)
    r = np.interp(t, np.linspace(0, 1, len(radii)), radii)
    if len(radii) > 3:
        for _ in range(2):
            r[1:-1] = 0.25 * r[:-2] + 0.5 * r[1:-1] + 0.25 * r[2:]
    seg = seg or cr.lod["seg"]
    V, F, tv = g.loft(P, r, r * squash, seg, (0, 0, 1), 3)
    W = cr.chain_weights(ln, tv * ln.S[-1])
    cr.body.add(V, F, (kind, color), W, bands(tv) if bands else color, outward=V - P[np.clip(np.round(tv * (n - 1)).astype(int), 0, n - 1)], zone="tail", way=unit(np.gradient(P, axis=0))[np.clip(np.round(tv * (n - 1)).astype(int), 0, n - 1)], much=tv)


# ------------------------------------------------------------------------------------------------ body helpers
def arms(cr, clay, radii, tag="sleeve", k=0.05, to=1.0, drop=None):
    """Both arms as tubes in the clay. radii: from the shoulder to the wrist, in body heights. to: how far down the arm they go (1 = wrist)."""
    h = cr.h
    for s in "LR":
        ln = cr.line(f"upper_arm.{s}", f"forearm.{s}", blend=0.45)
        P = ln.points(9)
        P = P[: max(3, int(round(9 * to)))]
        r = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(radii)), radii) * h
        clay.tube(f"arm.{s}", P, r, ln, k * h, tag, reach=0.035 * h)
        clay.parts[-1].limb = (s, ln, P, r)                                    # solid() models the arms lifted, see lift_arms()
        clay.ell(f"shoulder.{s}", P[0], (r[0],) * 3, {f"shoulder.{s}": 0.65, f"upper_arm.{s}": 0.35}, k * h, tag)
    return clay


class BentArm:
    """Weights of a lifted, bent arm: from upper arm to forearm across the plane that halves the elbow, so that there is no jump on its inner side."""

    def __init__(self, names, elbow, across, r):
        self.names, self.e, self.n, self.r = names, elbow, across, r

    def s_of(self, X):
        return (X - self.e) @ self.n

    def at(self, d):
        k = smoothstep(-self.r, self.r, d)
        return np.stack([1 - k, k], 1)


def _about(axis, deg, p):
    """4x4: a turn of `deg` degrees about an axis through p."""
    T = np.eye(4)
    T[:3, :3] = np.array(Matrix.Rotation(math.radians(deg), 3, Vector(axis)))
    T[:3, 3] = p - T[:3, :3] @ p
    return T


def lift_arms(cr, clay, up=62.0, bend=38.0):
    """The same clay with the arms held out to the side and the elbows bent, and the 4x4 of every bone that leads there; (clay, None) if it has no arms.
    In the rest pose the arms hang against the trunk. Modelled like that, sleeve and flank become one lump, and a lifted arm pulls the flank up like a bat's wing.
    So solid() models here, where arm hole, sleeve and flank are apart, and then carries every point back to the rest pose with its own weights."""
    if not any(getattr(p, "limb", None) for p in clay.parts):
        return clay, None
    out, T = Sdf(clay.ix), np.tile(np.eye(4), (len(clay.ix), 1, 1))
    for p in clay.parts:
        if not getattr(p, "limb", None):
            out.parts.append(p)
            continue
        side, ln, P, r = p.limb
        S, E, H = ln.P[:3]
        d = E - S
        x = 1.0 if side == "L" else -1.0
        now = math.degrees(math.atan2(x * d[0], -d[2]))                         # 0 = straight down, 90 = straight out
        Tu = _about((0, 1, 0), -x * max(up - now, 0.0), S)
        fore = unit(H - E)
        Tf = Tu @ _about(unit(np.cross(fore, A(0, -1, 0))), bend, E)            # the elbow bends to the front
        for b in clay.ix:
            if b.endswith("." + side):
                if b.startswith("upper_arm"):
                    T[clay.ix[b]] = Tu
                elif b.startswith(("forearm", "hand", "finger", "thumb")):
                    T[clay.ix[b]] = Tf
        w = ln.at(ln.s_of(P))
        P4 = np.c_[P, np.ones(len(P))]
        Q = w[:, :1] * (P4 @ Tu.T)[:, :3] + w[:, 1:2] * (P4 @ Tf.T)[:, :3]
        e = (Tu @ np.r_[E, 1.0])[:3]
        line = BentArm(ln.names[:2], e, unit(unit(Tu[:3, :3] @ d) + unit(Tf[:3, :3] @ fore)), 0.45 * min(ln.S[1], ln.S[2] - ln.S[1]))
        out.tube(p.name, Q, r, line, p.k, p.tag, reach=p.reach)
    return out, T


def lower_arms(V, N, W, T):
    """Points and normals from the pose of lift_arms() back to the rest pose."""
    M = np.einsum("nb,bij->nij", W / W.sum(1, keepdims=True), T)
    back = np.einsum("nij,nj->ni", np.linalg.inv(M), np.c_[V, np.ones(len(V))])[:, :3]
    return back, unit(np.einsum("nji,nj->ni", M[:, :3, :3], N))


def legs(cr, clay, radii, tag="legs", k=0.04, start=0.0):
    """Both legs down to the ankle. radii in body heights."""
    h = cr.h
    for s in "LR":
        ln = cr.line(f"thigh.{s}", f"shin.{s}", blend=0.45)
        P = ln.points(9)[int(round(8 * start)):]
        r = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(radii)), radii) * h
        clay.tube(f"leg.{s}", P, r, ln, k * h, tag, reach=0.035 * h)
    return clay


def spine(cr, blend=0.5):
    """The line hips to chest: weights for a torso, so that it bends evenly."""
    return cr.line("hips", "spine_01", "spine_02", "chest", blend=blend)


def rounded(t, low=0.30):
    """Half-width profile of a nearly round disc (ears of mice and bears): t along it, 0 to 1; `low` = width at the root."""
    t = np.asarray(t, float)
    c = np.sqrt(np.maximum(1 - (2 * t - 1) ** 2, 0.0))
    return np.maximum(c, low * (1 - smoothstep(0.0, 0.35, t)))


def segment(X, a, b):
    """Distance of points from the line a-b, and the position along it, 0 to 1."""
    a, ab = A(a), A(b) - A(a)
    t = np.clip((X - a) @ ab / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(X - a - t[:, None] * ab, axis=1), t


def holes(cr, r, inward=0.35, beyond=None):
    """A region function that cuts armholes of radius r (body heights) round both arms. beyond: only further out than this x, so that a shoulder strap stays."""
    P = [(cr.at(f"upper_arm.{s}") - A(1 if s == "L" else -1, 0, 0) * r * inward * cr.h, cr.at(f"forearm.{s}", 1.0)) for s in "LR"]
    if beyond is None:
        return lambda X: np.maximum(*[r * cr.h - segment(X, a, b)[0] for a, b in P])
    return lambda X: np.minimum(np.maximum(*[r * cr.h - segment(X, a, b)[0] for a, b in P]), np.abs(X[:, 0]) - beyond * cr.h)


def sleeveless(cr, clay, bottom, low, high, soft=0.035):
    """(clay, cut) for a waistcoat. Below the armpit the cloth grows on the trunk alone and runs on behind the hanging arm; above it follows the whole body and gets an armhole
    with a round lower end at `bottom` (body heights). low, high as in armholes."""
    trunk, arm, h = without(clay, "arm", "shoulder"), armholes(cr, clay, low, high), cr.h

    class Vest(Sdf):
        def __call__(me, X, chunk=200000):
            X = np.asarray(X, float)
            w = smoothstep(bottom, bottom + soft, X[:, 2] / h)
            d = trunk(X, chunk)
            m = w > 0
            if m.any():
                d[m] = d[m] * (1 - w[m]) + clay(X[m], chunk) * w[m]
            return d
    v = Vest(clay.ix)
    v.parts = clay.parts
    return v, lambda X: g.smin(arm(X), X[:, 2] - (bottom + 0.3 * soft) * h, 0.05 * h)


def armholes(cr, clay, low, high):
    """A region function for sleeveless clothes: cut where the arms are nearer than the trunk. That surface always meets the cloth at a right angle,
    so the edge stays clean. low, high: (height, shift), all in body heights; a positive shift moves the edge towards the neck, a negative one towards the arm."""
    trunk = without(clay, "arm", "shoulder")
    limbs = Sdf(clay.ix)
    limbs.parts = [p for p in clay.parts if p.name.startswith(("arm", "shoulder"))]
    return lambda X: 0.5 * (trunk(X) - limbs(X)) + np.interp(X[:, 2] / cr.h, (low[0], high[0]), (low[1], high[1])) * cr.h


def vest_weights(cr, clay, tags, share=0.75, bottom=None):
    """Weights for a sleeveless garment: mostly the torso's (tags), so raised arms do not drag it along. bottom: the lower end of the armhole;
    from there down it follows the torso alone."""
    def w(V):
        s = share if bottom is None else np.interp(V[:, 2] / cr.h, (bottom + 0.05, bottom + 0.17), (1.0, share))[:, None]
        return s * clay.weights(V, tags) + (1 - s) * clay.weights(V)
    return w


def skirt_weights(cr, clay, legs=0.5, top=None, bottom=0.0):
    """Weights for a skirt or coat tail below the hips: the hips carry it, the thighs push it."""
    hip = cr.at("hips")[2] if top is None else top

    def fn(V):
        W = clay.weights(V)
        k = legs * smoothstep(hip, bottom + 0.35 * (hip - bottom), V[:, 2])
        left = smoothstep(-0.06 * cr.h, 0.06 * cr.h, V[:, 0])
        T = np.zeros_like(W)
        T[:, cr.ix["hips"]], T[:, cr.ix["thigh.L"]], T[:, cr.ix["thigh.R"]] = 1 - k, k * left, k * (1 - left)
        m = smoothstep(hip + 0.02 * cr.h, hip - 0.04 * cr.h, V[:, 2])[:, None]
        return W * (1 - m) + T * m
    return fn


def sleeve_weights(cr, clay, base, arm="sleeve", soft=0.010, body=None):
    """Weights `base`(V), but cloth that lies nearer to the body than to a sleeve forgets the arms: a hanging hand no longer drags the coat along."""
    tags = body or [t for t in dict.fromkeys(p.tag for p in clay.parts if not p.cut) if t != arm]
    armix = [i for b, i in cr.ix.items() if b.startswith(("upper_arm", "forearm", "hand", "finger", "thumb"))]

    def fn(V):
        W = base(V)
        keep = clay.share(V, arm, soft * cr.h)
        keep = np.maximum(keep, smoothstep(cr.at("upper_arm.L", 0.45)[2] / 1.0, cr.at("upper_arm.L", 0.1)[2], V[:, 2]))[:, None]
        lost = (W[:, armix] * (1 - keep)).sum(1, keepdims=True)
        W = W.copy()
        W[:, armix] *= keep
        T = clay.weights(V, tags)
        return W + T * lost
    return fn


class SkirtBones:
    """Give this as the bone of a skirt or coat tail in the clay: the hips carry it, each thigh pushes its own side, more towards the hem."""
    names = ("hips", "thigh.L", "thigh.R")

    def __init__(self, cr, legs=0.45, top=None, bottom=0.1):
        self.top, self.low, self.legs, self.soft = cr.at("hips")[2] if top is None else top * cr.h, bottom * cr.h, legs, 0.06 * cr.h

    def s_of(self, X):
        return X

    def at(self, X):
        k = self.legs * smoothstep(self.top, self.low, X[:, 2])
        left = smoothstep(-self.soft, self.soft, X[:, 0])
        return np.stack([1 - k, k * left, k * (1 - left)], 1)


def without(clay, *names):
    """The same clay without the shapes whose names start like this, e.g. without(body, "arm", "shoulder"): belts and collars then ignore the arms."""
    s = Sdf(clay.ix)
    s.parts = [p for p in clay.parts if not p.name.startswith(names)]
    return s


def striped(d, cols, soft):
    """Colours for positions d (1 = one stripe further) with edges `soft` wide, so that coarse meshes still show straight lines."""
    cols = np.stack([lin(x) for x in cols])
    n = len(cols)
    i = np.floor(d).astype(int)
    f = d - i
    a = smoothstep(1 - soft, 1 + soft, f)[:, None]
    b = smoothstep(soft, -soft, f)[:, None]
    C = cols[i % n]
    return C * (1 - a - b) + cols[(i + 1) % n] * a + cols[(i - 1) % n] * b


def button(cr, clay, x, z, r, color, kind="horn", tags=None, lift=0.0, thick=0.35, seg=14):
    """One round button at (x, z) on the front of the clay. Sizes in metres."""
    o = A(x, cr.at("chest")[1], z)
    y = o[1] - clay.trace(o, A([[0, -1, 0]]), 0.9 * cr.h)[0]
    p = A(x, y, z)
    n = clay.normal(p[None], 0.006 * cr.h)[0]
    p = p + n * lift
    seg = 6 if cr.crowd and cr.quality == "light" else seg
    W = {b: float(v) for b, v in zip(cr.bones, clay.weights(p[None], tags)[0]) if v > 0.02}
    cr.rod([p - n * thick * r, p + n * thick * r], [r, r], [r, r], (kind, color), W, seg=seg, up=(0, 0, 1), bulge=0.35)
    return p, n


def flippers(cr, color, inner, radii=(0.040, 0.058, 0.060, 0.048, 0.022), flat=0.36, kind="fur"):
    """Flat arms of a penguin: one surface from the shoulder to the tip, on arm, hand and middle finger bones. radii in body heights."""
    h = cr.h
    for s, x in (("L", 1), ("R", -1)):
        ln = cr.line(f"upper_arm.{s}", f"forearm.{s}", f"hand.{s}", f"finger_b_01.{s}", f"finger_b_02.{s}", blend=0.5)
        n = 25 if not cr.crowd else 13
        P = ln.points(n, 4)
        t = np.linspace(0, 1, n)
        r = np.interp(t, np.linspace(0, 1, len(radii)), radii) * h
        pm = A(cr.L[f"palm.{s}"])
        V, F, tv = g.loft(P, r, r * flat, max(12, cr.lod["seg"]), pm, 3, 2.2)
        W = cr.chain_weights(ln, tv * ln.S[-1])
        k = smoothstep(0.0, 0.10, tv)[:, None]                                    # the root moves with the shoulder
        S = np.zeros_like(W)
        S[:, cr.ix[f"shoulder.{s}"]] = 1
        C = P[np.clip(np.round(tv * (n - 1)).astype(int), 0, n - 1)]
        side = smoothstep(-0.2, 0.5, g.unit(V - C) @ pm)
        cr.body.add(V, F, (kind, color), W * (0.35 + 0.65 * k) + S * 0.65 * (1 - k), mixc(color, inner, side), outward=V - C)
