"""02 LOOKDEV: the finishing of every frame, in the compositor. tools/_bl_assemble.py calls apply(scene, shot) last.

Order: bloom (only what glows: bulbs, windows, flames, star; never snow or fur) -> colour of the act (slope, offset, power) -> saturation -> separation
-> density -> vignette -> a trace of lens dispersion at the edges -> AgX, look "Medium High Contrast", the same for the whole film.

Density: AgX lets bright saturated colours run to pastel, and orange runs to salmon pink (measured: #E8862E in a white key goes from hue 32 at exposure 0 to 24 at +1, in
gold light to 17). On film, saturated colours get deeper instead of lighter. That is what density() does, so Marmalade stays orange, windows stay gold and baubles red.
Colours with little saturation, such as snow and the cream of his muzzle, pass through untouched.

Separation (colour round, 22 Dec 18:00): what is nearly black becomes deep blue, and teal, green, violet, pink and red get more colour, blue
hardly any (there is plenty of it), orange, gold and brown none. So warm and cold part, which a plain saturation cannot do. Own colours (him, the crowd) are left out: the hold looks after them.

KEYS holds the look over the whole film in global frames; between two keys it eases, so cuts inside an act do not jump and the ignition blooms.
The last fade to black (f3337-3360) is done here, after the bloom, and nowhere else.

Try a value without editing:  scene.compositing_node_group.nodes["GRADE_bloom"].inputs["Strength"]
"""
import bpy

from lib import mat_lib
from lib.mat_nodes import G

LOOK = "AgX - Medium High Contrast"

# deep: how much blue the blacks get, part: more colour for everything that is not orange (1 = as set in separate()). fire: how bright the crystals of the snow flash (mat_lib.sparkle), one value per shot.
# slope: colour of the lights. offset: colour of the blacks (scene-linear, tiny). power: contrast round middle grey. sat, bloom, vig(nette), exp(osure in stops)
ACTS = {
    "wonder": dict(slope=(1.000, 1.000, 1.000), offset=(0.0002, 0.0006, 0.0020), power=1.04, sat=1.08, bloom=0.16, vig=0.16, exp=0.25, deep=1.0, part=1.0, fire=11.0),
    "trouble": dict(slope=(0.960, 1.000, 1.050), offset=(0.0001, 0.0006, 0.0022), power=1.08, sat=0.96, bloom=0.14, vig=0.30, exp=0.0, deep=2.3, part=1.0, fire=1.0),
    "climb": dict(slope=(0.970, 1.010, 1.030), offset=(0.0001, 0.0009, 0.0014), power=1.07, sat=0.96, bloom=0.15, vig=0.27, exp=0.0, deep=2.3, part=1.0, fire=2.0),
    "blaze": dict(slope=(1.005, 1.018, 0.965), offset=(0.0003, 0.0010, 0.0014), power=1.03, sat=1.16, bloom=0.30, vig=0.14, exp=0.0, deep=1.0, part=1.4, fire=11.0),
    "joy": dict(slope=(0.985, 1.015, 0.995), offset=(0.0001, 0.0009, 0.0016), power=1.05, sat=1.14, bloom=0.18, vig=0.18, exp=0.0, deep=1.0, part=1.0, fire=11.0),
    "peace": dict(slope=(1.000, 1.000, 1.010), offset=(0.0006, 0.0005, 0.0022), power=1.02, sat=1.05, bloom=0.18, vig=0.24, exp=0.0, deep=1.2, part=1.0, fire=7.0),
}
# (frame, act): held between two equal names, eased between two different ones
KEYS = [(1, "wonder"), (1152, "wonder"), (1264, "trouble"), (1432, "trouble"), (1456, "climb"), (1824, "climb"), (1832, "blaze"), (1960, "blaze"), (2040, "joy"),
        (2672, "joy"), (2705, "peace"), (3360, "peace")]
FADE = (3337, 3360)
# How much of the light's colour (its green, its blue; 0 none, 1 all) reaches: orange fur, other strong colours, and the rest (cream, eye whites, grey). cold: the same for cold light (strong colours, the rest).
# air: white in the paint of orange / of other strong colours where they are bright (green, blue), or they clip to full saturation. dark: between these brightnesses the air comes in; below, "deep" makes orange
# richer. turn: moves orange towards red. rim: how much of a green aurora stays on orange fur. edge: how fast the hold lets go at blurred edges (fur, cream, clothes).
# gold: lower = pinkish light on cream turns more golden. over: bluer than this is no light on fur but something in front of it (a mirrored window, a glint) and stays as it is.
# ember: firelight that reaches dark fur on top, or it looks olive. peach: the paint between orange and cream (green over red, from, to) counts as orange and turns golden by this much, or it is salmon.
# Until 18:50 on 22 Dec air was four times as much: right in the old gold light, but in the cooler light of the new village it made the hat coral and the fur pale (SH140 f2940: hat saturation .68, now 1; cheek .53, now .7).
# cap: strong colours brighter than the first number bend towards the second and never reach it (scene-linear), or film white turns orange to salmon and the hat to pink. None: free.
# calm: paint and light are read from this many pixels around (his own only), brightness from the pixel itself, or every strand changes colour alone and the edges blink: against the aurora 3.2 % of the edge
# blinked, now 2.3, as without the hold; SH010 f452-462 2.3, now 2.1. Set on 03's groom with review/lookdev/dev/regrade.py.
HOLD = dict(fur=(0.16, 0.14), pure=(0.22, 0.25), rest=(0.30, 0.42), cold=(0.16, 0.90), air=(0.03, 0.015), air_pure=(0.015, 0.012), dark=(0.01, 0.35), deep=(-0.06, 0.42), turn=0.15, gold=0.43, rim=(0.8, 1.10, 1.70), edge=(1.2, 3.0, 6.0), over=(-3.6, -2.5, 1.0), ember=0.25, peach=(0.85, 0.68, 0.05), calm=4.0, cap=(0.38, 1.05))
HOLDS = {"SH150B": dict(over=(-3.2, -2.3, 1.0)),                # per shot: the window mirrored in the globe stays blue in front of his face
         "SH090": dict(cap=(0.18, 0.50), fur=(0.05, 0.15), turn=0.08, air=(0.0, 0.0), air_pure=(0.0, 0.0)), "SH100": dict(cap=(0.45, 1.50))}      # beside the burning star
# blaze and joy until 17:47 had more red and less green: snow in the shade was lilac, a* 9 instead of 7 (SH110 f2110), 4.7 instead of 3 (SH100 f1920)
SHIFTS = {}                                 # per shot, on top of its act: {"SH070": dict(exp=0.1)}. Agree it with 08 first


def look_at(frame, shot_id=None):
    """The settings for one film frame."""
    a = b = KEYS[0]
    for k in KEYS:
        if k[0] <= frame:
            a = b = k
        else:
            b = k
            break
    t = 0.0 if b[0] == a[0] else (frame - a[0]) / (b[0] - a[0])
    t = min(1.0, max(0.0, t))
    t = t * t * (3 - 2 * t)
    mix = lambda x, y: tuple(p + (q - p) * t for p, q in zip(x, y)) if isinstance(x, tuple) else x + (y - x) * t
    out = {k: mix(v, ACTS[b[1]][k]) for k, v in ACTS[a[1]].items()}
    for k, v in SHIFTS.get(shot_id, {}).items():
        out[k] = tuple(p + q for p, q in zip(out[k], v)) if isinstance(v, tuple) else out[k] + v
    f = (frame - FADE[0] + 1) / (FADE[1] - FADE[0] + 1)
    out["fade"] = 1.0 - min(1.0, max(0.0, f)) ** 1.5 if frame >= FADE[0] else 1.0
    return out


def frames_to_key(first, last):
    """First and last frame, and every second frame where something changes."""
    F = {first, last}
    for (a, x), (b, y) in zip(KEYS, KEYS[1:]):
        if x != y:
            F |= {f for f in range(a, b + 1, 2)} | {b}
    F |= set(range(FADE[0] - 1, FADE[1] + 1))
    return sorted(f for f in F if first <= f <= last)


def separate(g, img, free, tune):
    """Cold away from warm. free: 0 on own colours, which stay as they are."""
    c = _split(g, img)
    most = lambda v: g.max(g.max(v[0], v[1]), v[2])
    light = lambda v: v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722
    k = tune("deep", g.math("EXPONENT", most(c) / -0.03) * free)                      # nearly black: deep blue, or AgX prints it as a hole
    c = [v + k * d for v, d in zip(c, (0.0022, 0.0052, 0.0150))]
    top, grey = g.max(most(c), 0.00001), light(c)
    orange = g.step((c[0] - c[2]) / top, 0.0, 0.15) * g.step(c[1] / g.max(c[0], 0.00001), 0.18, 0.34)
    red = (c[0] > c[1]) * (c[0] > c[2])
    blue = (1.0 - (c[0] > c[2])) * (1.0 - (c[1] > c[2])) * g.step((c[2] - g.max(c[0], c[1])) / top, 0.05, 0.35) * g.step((c[0] - c[1]) / top, 0.30, 0.05)
    k = tune("part", (1.0 - orange) * (0.22 - red * 0.07 - blue * 0.17) * free) + 1.0
    return _join(g, [g.max(grey + (v - grey) * k, 0.0) for v in c])


def density(g, img, k=0.5, start=0.45, warm=0.25):
    n = g.add("CompositorNodeSeparateColor")
    g.put(n.inputs[0], img)
    r, gr, b = (g.out(n, i) for i in range(3))
    top = g.max(g.max(r, gr), b)
    sat = (top - g.min(g.min(r, gr), b)) / g.max(top, 0.00001)
    q = gr / g.max(r, 0.00001)
    orange = g.step(q, 0.05, 0.13) * g.step(q, 0.50, 0.30) * sat * (r > b)             # keeps orange from sliding to red; true reds and yellows are outside
    gr = gr * (1.0 + orange * warm)
    m = 1.0 / (1.0 + sat * sat * g.max(top - start, 0.0) * k)
    n = g.add("CompositorNodeCombineColor")
    for i, v in enumerate((r * m, gr * m, b * m)):
        g.put(n.inputs[i], v)
    return g.out(n)


def hold(g, img, col, mask, p=None):
    """Keep orange fur orange in coloured light, and let the light tint everything else. Orange times flame light is red: true in physics, wrong for a cat everybody must know at a glance.
    Where a material has written its own colour (G.own), pixel / own colour = the colour of the light there. That light is tamed, not the paint; brightness stays. Hardly any of its colour reaches orange
    fur, a part of it cream, eye whites and pompom (weak tints pass whole, strong ones are softened, pink ones turn golden), nearly all of a cold light passes: moon on white, teal rims on fur."""
    p = p or HOLD
    rgb = _split(g, img)
    most = lambda v: g.max(g.max(v[0], v[1]), v[2])
    log2 = lambda v: g.math("LOGARITHM", v, 2.0)
    power = lambda v, e: g.math("POWER", v, e)
    m = g.clamp(mask)
    g.free = 1.0 - m
    paint = _split(g, col)
    one = rgb                                                                         # the pixel itself: gives the brightness
    cover = m
    if p["calm"]:                                                                     # paint and light are read from a small neighbourhood of his own pixels, or every strand jumps in colour by itself and the edges blink
        soft = _blur(g, _join(g, [v * m for v in rgb]), p["calm"])
        cover = _split(g, _blur(g, _join(g, (m, m, m)), p["calm"]))[0]
        rgb = [v / g.max(cover, 0.02) for v in _split(g, soft)]
        paint = _split(g, _blur(g, col, p["calm"]))
    own = [g.max(v / g.max(cover, 0.02), 0.0) for v in paint]
    top = g.max(most(own), 0.001)
    own = [v / top for v in own]
    ratio = own[1] / g.max(own[0], 0.001)
    pure = g.step(1.0 - g.min(g.min(own[0], own[1]), own[2]), 0.55, 0.85)             # 1 on strong colours
    fur = pure * g.step(ratio, 0.07, 0.16) * g.step(ratio, p["peach"][0], p["peach"][1])                # 1 on orange only: 0 on red, green, cream, grey
    g.spare = m * pure                                                               # an act that takes saturation away must not do it to him: 0.88 puts four times the blue into orange, and it turns salmon
    # the paint: a little white in it where it is bright, deeper where it is dark
    level = most(rgb)
    lit = g.map(g.sqrt(g.max(level, 0.00001)), p["dark"][0] ** 0.5, p["dark"][1] ** 0.5)
    own = [v + (1.0 - v) * (fur * (x - y) + pure * y) * lit for v, x, y in zip(own, (0.0,) + p["air"], (0.0,) + p["air_pure"])]
    peach = g.step(ratio, 0.34, 0.50) * g.step(ratio, 0.86, 0.66) * g.step(own[2] / g.max(own[1], 0.001), 0.90, 0.72)     # between orange and cream lies salmon: turned golden
    own[1] = own[1] * (peach * p["peach"][2] + 1.0)
    shade = (1.0 - lit) * fur
    own = [own[0], power(own[1], 1.0 + shade * p["deep"][0] + fur * p["turn"]), power(own[2], 1.0 + shade * p["deep"][1])]
    # the light
    light = [g.max(v, 0.000001) / w for v, w in zip(rgb, own)]
    top = most(light)
    light = [g.max(v / top, 0.02) for v in light]
    tint = log2(light[0] / light[2])                                                  # stops between red and blue: 5.6 flame, 0 white, -2 moon, -4.5 a rim on orange
    warm, strong = g.step(tint, -0.6, 0.8), g.step(tint, 0.5, 3.6)
    light[1] = g.max(light[1], warm * (1.0 - pure) * power(g.min(light[2] / light[0], 1.0), p["gold"]) * light[0])
    cold = pure * (g.map(tint, p["over"][0], p["over"][1], p["over"][2], p["cold"][0]) - p["cold"][1]) + p["cold"][1]
    green = g.step(light[1] / g.sqrt(light[0] * light[2]), *p["rim"][1:]) * fur * p["rim"][0]   # an aurora behind him: greener than any lamp of the film. Part of it stays on orange fur, as a rim
    cold = g.max(cold, green)
    k = []
    for x, y, z in zip(p["fur"], p["pure"], p["rest"]):
        z = strong * (z - 1.0) + 1.0
        k.append(warm * (fur * (x - y) + shade * p["ember"] + pure * (y - z) + z - cold) + cold)
    out = [w * power(v, e) for w, v, e in zip(own, light, ((k[0] + k[1]) * 0.5, k[0], k[1]))]
    lum = most(one)
    if p["cap"]:                                                                      # a shoulder for strong colours alone: film white eats orange first, and beside the burning star he turned pink
        lo, room = p["cap"][0], p["cap"][1] - p["cap"][0]
        bent = (1.0 - g.math("EXPONENT", g.max(lum - lo, 0.0) / -room)) * room + g.min(lum, lo)
        lum = lum + (bent - lum) * pure
    level = lum / most(out)
    # a pixel shared with the background (blur, strands): clothes let go early, or they get a halo in their own colour in front of something bright; orange fur holds on, or its tips turn red by the flame
    part = power(m, (1.0 - fur) * (pure * (p["edge"][2] - p["edge"][1]) + p["edge"][1] - p["edge"][0]) + p["edge"][0])
    return _join(g, [v + (x * level - v) * part for v, x in zip(one, out)])


def _blur(g, img, px):
    n = g.add("CompositorNodeBlur")
    g.put(n.inputs["Image"], img)
    n.inputs["Type"].default_value = "Gaussian"
    n.inputs["Size"].default_value = (px, px)
    return g.out(n)


def _split(g, img):
    n = g.add("CompositorNodeSeparateColor")
    g.put(n.inputs[0], img)
    return [g.out(n, i) for i in range(3)]


def _join(g, rgb):
    n = g.add("CompositorNodeCombineColor")
    for i, v in enumerate(rgb):
        g.put(n.inputs[i], v)
    return g.out(n)


def passes(scene):
    """The two extra passes the materials write into."""
    for vl in scene.view_layers:
        for name, kind in (("own_col", "COLOR"), ("own", "VALUE")):
            if name not in vl.aovs:
                a = vl.aovs.add()
                a.name, a.type = name, kind


def tree(first, last, shot_id=None, scene=None):
    old = bpy.data.node_groups.get("GRADE")
    if old:
        bpy.data.node_groups.remove(old)
    t = bpy.data.node_groups.new("GRADE", "CompositorNodeTree")
    t.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    g = G(t, clear=False)
    keyed = []                                                                       # (socket, function of the settings)

    def knob(node, name, sock, fn):
        node.name = node.label = f"GRADE_{name}"
        keyed.append((node.inputs[sock], fn))
    rl = g.add("CompositorNodeRLayers")
    if scene:
        rl.scene = scene
    img = g.out(rl, "Image")
    if "own" in rl.outputs:
        img = hold(g, img, g.out(rl, "own_col"), g.out(rl, "own"), {**HOLD, **HOLDS.get(shot_id, {})})
    else:
        print("[film] WARNING grade: no own-colour passes, warm light will turn orange fur red")
    # ---- bloom
    b = g.add("CompositorNodeGlare")
    for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 2.2), ("Smoothness", 0.35), ("Clamp", True), ("Maximum", 14.0), ("Saturation", 1.15), ("Tint", (1.0, 0.93, 0.84, 1.0)), ("Size", 0.62)):
        b.inputs[k].default_value = v
    g.put(b.inputs["Image"], img)
    knob(b, "bloom", "Strength", lambda s: s["bloom"])
    img = g.out(b, "Image")
    # ---- the act: ((c * slope + offset) / pivot) ^ power * pivot
    pivot = 0.18
    n = g.add("ShaderNodeVectorMath", operation="MULTIPLY_ADD")
    g.put(n.inputs[0], img)
    knob(n, "slope", 1, lambda s: tuple(v * 2 ** s["exp"] / pivot for v in s["slope"]))
    keyed.append((n.inputs[2], lambda s: tuple(v / pivot for v in s["offset"])))
    n2 = g.add("ShaderNodeVectorMath", operation="POWER")
    g.put(n2.inputs[0], g.vmath("MAXIMUM", g.out(n), (0.0, 0.0, 0.0)))
    knob(n2, "power", 1, lambda s: (s["power"],) * 3)
    img = g.vscale(g.out(n2), pivot)
    # ---- saturation
    n = g.add("CompositorNodeHueSat")
    g.put(n.inputs["Image"], img)
    knob(n, "saturation", "Saturation", lambda s: s["sat"])
    if getattr(g, "spare", None) is not None:
        k = g.add("ShaderNodeMath", operation="MULTIPLY")
        g.put(k.inputs[0], g.spare)
        knob(k, "spare", 1, lambda s: 1.0 if s["sat"] < 1.0 else 0.0)
        g.put(n.inputs["Fac"] if "Fac" in n.inputs else n.inputs["Factor"], 1.0 - g.out(k))
    img = g.out(n)

    def tune(name, v):
        n = g.add("ShaderNodeMath", operation="MULTIPLY")
        g.put(n.inputs[0], v)
        knob(n, name, 1, lambda s: s[name])
        return g.out(n)
    img = separate(g, img, getattr(g, "free", 1.0), tune)
    img = density(g, img)
    # ---- vignette, and the fade at the very end
    c = g.add("CompositorNodeImageCoordinates")
    g.put(c.inputs[0], img)
    x, y, _ = g.xyz(g.out(c, "Normalized"))
    x, y = (x - 0.5) * 2.0, (y - 0.5) * 2.0
    r = g.sqrt(x * x + y * y * 0.62) / 1.273
    n = g.add("ShaderNodeMath", operation="MULTIPLY")
    g.put(n.inputs[0], g.step(r, 0.42, 1.05))
    knob(n, "vignette", 1, lambda s: s["vig"])
    m = g.add("ShaderNodeMath", operation="MULTIPLY")
    g.put(m.inputs[0], 1.0 - g.out(n))
    knob(m, "fade", 1, lambda s: s["fade"])
    img = g.vscale(img, g.out(m))
    # ---- the glass in front of it: red and blue part by about a pixel in the corners
    n = g.add("CompositorNodeLensdist")
    n.inputs["Dispersion"].default_value = 0.004
    n.inputs["Fit"].default_value = False
    g.put(n.inputs["Image"], img)
    n.name = n.label = "GRADE_dispersion"
    o = g.add("NodeGroupOutput")
    g.put(o.inputs[0], g.out(n))
    F = frames_to_key(first, last)
    S = {f: look_at(f, shot_id) for f in F}
    for sock, fn in keyed:
        vals = [fn(S[f]) for f in F]
        if all(v == vals[0] for v in vals):
            sock.default_value = vals[0]
            continue
        for f, v in zip(F, vals):
            sock.default_value = v
            sock.keyframe_insert("default_value", frame=f)
    return t


def apply(scene, shot=None):
    n = mat_lib.refresh()
    if n:
        print(f"[film] grade: {n} library materials brought up to date")
    v = scene.view_settings
    v.view_transform, v.look, v.exposure, v.gamma = "AgX", LOOK, 0.0, 1.0
    first, last, sid = (shot.first, shot.last, shot.id) if shot else (scene.frame_start, scene.frame_end, None)
    for m in {s.material for o in bpy.data.objects if o.name.startswith(("CHR_", "CRD_")) for s in o.material_slots if s.material and not s.material.library}:
        mat_lib.hold(m)
    for m in {s.material for o in scene.objects if o.name.startswith("FX_") for s in o.material_slots if s.material}:
        mat_lib.veil(m)
    passes(scene)
    scene["snow_fire"] = look_at((first + last) // 2, sid)["fire"]
    scene.compositing_node_group = tree(first, last, sid, scene)
    scene.render.use_compositing = True
    scene.render.compositor_device = "GPU"
