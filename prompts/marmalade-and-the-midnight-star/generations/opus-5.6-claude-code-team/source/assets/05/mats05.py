"""05's materials. A mesh names them by tuples (kind, colour) and get() makes real ones: ONE material per kind for the whole village, the colour comes from an attribute.

    ("plaster", "#EBD8B4")     fixed colour, stored per point in the attribute `tint`
    ("paint", "@")             instanced part: colour of the instance, attribute `tint` on the instances
    ("timber", "@2")           instanced part: second colour, `tint2`
    ("window", "@")            a lit window with a room behind it: `glow` (colour times level), `lit_at`, `rnd` on the instances; uv 0..1 over the pane
    ("letters", "#FFB45A", 0.8) plain glowing thing: colour times level in `tint`, and `lit_at` (lib/fx_front.py) says when wave and dark reach it

LIBRARY: the kinds that are materials of lib/mat_lib.py (02). For instanced parts they are forked, so that they read the colour of the instance. The rest is made here.
Wood of all kinds reads `rest_position`: kit05 stores the coordinates of each board there, so the grain follows every beam and no two boards are alike."""
import bpy

from core.meshkit import drive_value, srgb
from lib import mat_lib
from lib.mat_nodes import G

LIBRARY = dict(plaster=("plaster", dict(stain=0.18)), timber=("timber_beam", dict(coords="rest")), wood=("wood_raw", dict(coords="rest", polish=0.1)),
               paint=("wood_painted", dict(coords="rest", wear=0.22, gloss=0.3)), roof=("roof_shingle", dict(coords="uv", shingle=(0.25, 0.23), round=0.55)),
               stone=("stone_cobble", dict(stone=0.30, gapsnow=0.22)), brick=("brick", {}), cloth=("felt_cloth", dict(fuzz=0.3)), snow=("snow_cap", {}), brass=("metal_brass", {}),
               iron=("metal_iron", {}), metal=("metal_painted", {}), green=("pine_needle", dict(tip_attr="tip")), bark=("bark", dict(size=0.5)), clear=("glass_clear", {}), glass=("glass_clear", {}), floorwax=("wood_raw", dict(coords="rest", polish=0.55)), sillwood=("wood_raw", dict(coords="rest", polish=0.30)))
MOONWARD, GLITTER = (0.291, 0.894, 0.341), 1.5            # from the bakery to the moon in the sky of SH140; brightness of a crystal that has caught it
UNTINTED = ("snow", "clear", "glass")
#            colour when none is given, roughness, metallic
KIND = dict(enamel=("#E8263E", 0.3, 0), scale=("#74402F", 0.6, 0), plaster=("#EBD8B4", 0.92, 0), timber=("#4A3224", 0.85, 0), wood=("#8A5D38", 0.7, 0), paint=("#A6302E", 0.45, 0), roof=("#74402F", 0.85, 0), stone=("#8E8A92", 0.9, 0),
            cobble=("#8D93A8", 0.8, 0), brick=("#8E5344", 0.9, 0), cloth=("#A6302E", 0.95, 0), snow=("#DCE8F8", 0.85, 0), green=("#24543E", 0.9, 0), bark=("#5B4030", 0.9, 0),
            brass=("#D9A441", 0.28, 1), iron=("#2B2D35", 0.45, 0.8), metal=("#A6302E", 0.3, 0), dark=("#15110F", 0.9, 0), wax=("#F3E6C8", 0.5, 0), ice=("#CFE4F6", 0.1, 0),
            clear=("#E4F0FF", 0.05, 0), shopglass=("#E4F0FF", 0.05, 0), glass=("#E4F0FF", 0.05, 0), glaze=("#C2383A", 0.16, 0), bread=("#B8722E", 0.7, 0), paper=("#EADFC6", 0.85, 0), path=("#DCE8F8", 0.85, 0), roofsnow=("#74402F", 0.85, 0), seatsnow=("#74402F", 0.85, 0), knit=("#C8434A", 0.95, 0),
            floorwax=("#7A4E30", 0.4, 0), sillwood=("#8A5D38", 0.45, 0), rock=("#8C7A70", 0.9, 0), charlog=("#4A3222", 0.9, 0), soot=("#5A3A30", 0.95, 0))
GLOW = dict(window=3.4, shoplight=7.0, shopbulb=420.0, bulb=16.0, ridgebulb=9.0, dial=2.6, fire=9.0, lantern=5.0, pathlight=5.0, letters=3.2, paperglow=2.4, skystar=3.0, skybulb=16.0)          # emission at full power
DARK_SOURCE = ("bulb", "ridgebulb", "skystar", "skybulb")                                                        # thousands of tiny ones only shine; soft lights do their work (contract section 9)
EMBER = 0.062                                                                  # brightness of a stove behind a window in the dark street (00, 22 Dec 23:34: a third of 0.16; Marmalade's lantern stays the only bright warm point)
# (number of the window as the shader sees it, frame at which it goes out, over 8 frames). A list and no draw: when a landing gives the windows other numbers they stay dark, and none lights up behind a face.
# Fill it with tools/seenwindows.py, tools/windowrnd05.py and build/tmp05/emberlist.py. In this order at f1274 (1920 wide): 518,55 far at the back; 789,164 blue house behind the villagers; 1186,-19 upstairs at the corner; 261,77 and 344,78 the red hut
EMBERS = ((0.833285, 1272), (0.915628, 1278), (0.747173, 1286), (0.430299, 1291), (0.256786, 1316))
GLASS = 1.0                                                                    # night sky and moon in windows without light
SNOWLIGHT = 0.10                                                                # and its snow, far away only
SCALELIGHT = (0.18, 0.62)                                                      # the same for the real shingles close to the lake (roof05.py): they are half as bright in themselves
ROOFLIGHT = (0.10, 0.34)                                                       # what the bulbs of a roof give its shingles: near the lens, far away
STEADY = False                                                                 # True while SET_windowsill is built: its fire and bulbs do not listen to the village
SOFT = 0.010                                                                   # width of the front as a share of 150 m: windows pop on within 1.5 m of it
HONEY = ("#F0DDB4", "#E6BE78", "#F4E8CE", "#D9B36A", "#E9D2A0", "#DDA868")         # curtains of every house: linen, honey, cream. Nothing red: the eye belongs to the tree


FLICKER = "1+{0}*(.070*sin(frame*0.0711+4.19)+.058*sin(frame*0.1806+2.57)+.048*sin(frame*0.2937+3.77)+.034*sin(frame*0.6960+2.06)+.020*sin(frame*0.9375+3.01))"      # the fire at home: sines whose periods never meet again. Flames, embers, walls and (through the empties) the lamps use the same one
FIREPLACE = (-1.15, 4.42, -0.52)                                                # middle of the flames in SET_windowsill


def flicker(g, k=1.0):
    n = g.add("ShaderNodeValue")
    n.label = "flicker"
    d = n.outputs[0].driver_add("default_value").driver
    d.type, d.expression = "SCRIPTED", FLICKER.format(k)
    return mat_lib.S(g, n.outputs[0])


def control():
    """CTRL_ENV_village. Every asset file brings a copy, core/assets.py joins them when a shot is assembled."""
    from core import registry
    from core.standin_world import make_control
    c = bpy.data.objects.get("CTRL_ENV_village")
    if c is None:
        c = make_control("ENV_village", registry.CONTROLS["ENV_village"], bpy.context.scene.collection)
        bpy.context.scene.collection.objects.unlink(c)
    return c


def signal(g, where):
    """0..1 times glow: on where lit_at < wave and lit_at > dark."""
    if STEADY:
        return g.value(1.0)
    c = control()
    at = g.attr("lit_at", "Fac", where)
    on = g.clamp((g.driven(c, "wave", 1 + SOFT) - at) / SOFT)
    keep = g.clamp((at - g.driven(c, "dark", 1 + 2 * SOFT, -SOFT)) / SOFT)
    return on * keep * g.driven(c, "glow")


def _cat(g, x, y, cx, k, ears):
    """Somebody in the window, as a mask: body, head and two ears. k: size; ears: 1 for a cat, 3 for a rabbit, 0.45 for a bear."""
    e = lambda px, py, rx, ry: g.length(g.vec((x - px) / rx, (y - py) / ry, 0.0))
    m = g.min(e(cx, 0.10 * k, 0.17 * k, 0.26 * k), e(cx, 0.42 * k, 0.115 * k, 0.095 * k))
    for s in (-1, 1):
        t = (y - 0.47 * k) / (0.085 * k * ears + 0.02)                        # a pointed ear
        ear = g.max(abs(x - (cx + 0.07 * k * s)) / (0.05 * k) + t, 1.02 - t * 8.0)
        m = g.min(m, ear)
    return g.step(m, 1.03, 0.95)


def _window(g, where):
    """The library's room behind the pane, with the light of this window, somebody at some windows, and frost in the corners."""
    x, y, _ = g.xyz(g.coords("uv"))
    glow = g.attr("glow" if where == "INSTANCER" else "tint", "Color", where)
    r = g.fract(g.attr("rnd", "Fac", where) * 0.997 + 0.0013)
    cr, cg, cb = g.xyz(glow)
    level = g.max(cr, g.max(cg, cb))
    hue = g.vscale(glow, 1.0 / g.max(level, 0.001))
    orange = g.fract(r * 29.17) < 1.0 / 6.0                                    # one in six burns warmer
    cloth = g.mix(orange, g.pick(g.fract(r * 13.73), HONEY), "#FF8FB8")
    weave = 0.93 + 0.07 * g.sin(x * 520.0) * g.sin(y * 640.0) * mat_lib.near(g, 5.0, 12.0)
    hem = 1.0 - 0.30 * g.step(abs(y - 0.10), 0.018, 0.010) - 0.18 * g.step(abs(g.fract(x * 9.0 + 0.5 * g.floor(y * 11.0)) - 0.5) + abs(g.fract(y * 11.0) - 0.5), 0.13, 0.09)      # a hem, and little woven diamonds
    cloth = g.tint(cloth, weave * hem)
    room = mat_lib.interior(g, x, y, r, cloth, (0.86, 1.10), "#FFFFFF")
    room = g.mix(1.0, room, g.mix(0.16, "#FFF1DC", hue), "MULTIPLY")
    room = g.mix(1.0, room, (1.0, 1.24, 1.06, 1.0), "MULTIPLY")                      # golden, not red, from far away
    room = g.hsv(room, g.lerp(orange, 0.526, 0.488), g.lerp(orange, 0.86, 1.0), 0.92)      # from red-orange to the honey of the shop windows
    lum = g.dot(room, (0.35, 0.55, 0.10))                                      # from across the lake a window is one warm point: gold, whatever colour its curtains have
    room = g.mix((1.0 - mat_lib.near(g, 22.0, 75.0)) * 0.72, room, g.vscale((1.40, 0.77, 0.25), lum * 1.05))
    # somebody at the window, a hand's breadth behind the glass: a cat on the sill, or a taller one further back that sways a little
    q = g.fract(r * 41.3)
    N, I = g.geo("Normal"), g.geo("Incoming")
    T = g.norm(g.vmath("CROSS_PRODUCT", (0.0, 0.0, 1.0), N))
    su = g.dot(I, T) * -1.0 / g.max(g.dot(I, N), 0.2)
    c1 = _cat(g, x + su * 0.12, y, g.fract(r * 5.9) * 0.3 + 0.35, 0.72, 1.0) * (q < 0.14)
    sway = g.sin(g.time(0.7) + r * 40.0) * 0.03
    c2 = _cat(g, x + su * 0.45, y, 0.5 + sway, 1.45, g.lerp(g.fract(r * 77.0) > 0.5, 0.6, 2.6)) * (q > 0.84)
    room = g.mix(g.max(c1, c2 * 0.9), room, "#2A1008")
    has = (q > 0.36) * (q < 0.60)                                              # one in four has a small fir with lights on the sill
    tx, ty = x - (g.fract(r * 5.9) * 0.36 + 0.32), (y - 0.05) / 0.56
    tier = 0.72 + 0.42 * (1.0 - g.fract(ty * 4.0))
    fir = g.step(abs(tx) / g.max(0.20 * (1.0 - ty) * tier, 0.002), 1.04, 0.94) * (ty > 0.0) * (ty < 1.0) * has
    row = g.floor(ty * 7.0)
    cell = tx * 15.0 + 0.5 * g.fract(row * 0.5) * 2.0
    dot = g.step(g.length(g.vec((g.fract(cell) - 0.5) / 15.0, (g.fract(ty * 7.0) - 0.5) * 0.08, 0.0)), 0.017, 0.011) * fir
    room = g.mix(fir, room, "#0F4A34")
    room = g.mix(dot, room, g.vscale(g.pick(g.fract(g.floor(cell) * 0.371 + row * 0.618 + r * 3.0), ("#FF3B5C", "#FFC24A", "#35C8FF", "#FF6AD5", "#FFF0C0")), 1.7))
    star = g.step(g.length(g.vec(tx, y - 0.62, 0.0)), 0.034, 0.024) * has
    room = g.mix(star, room, g.vscale(g.pick(0.1, ("#FFE58A", "#FFE58A")), 1.8))
    v3 = g.vec(x, y * 1.2, r * 9.0)
    corner = g.max(abs(x - 0.5), abs(y - 0.5)) * 2.0
    fern = 1.0 - abs(g.noise(v3, 8.0, 5.0, 0.66, 1.4) - 0.5) * 9.0
    ice = g.step(corner + g.max(fern, -0.6) * 0.26, 1.10, 1.36)
    room = g.mix(ice * 0.6, room, "#FFCF96")
    on = signal(g, where)
    shine = g.vscale(room, on * level * g.lerp(mat_lib.near(g, 50.0, 150.0), 1.8, 1.0))          # from the lake a window has to win against two hundred metres of blue air
    if not STEADY:                                                              # SH060: when the dark has passed, a stove still glows behind a few windows; one after the other goes out (f1256 to f1326)
        ember = g.value(0.0)
        for number, until in EMBERS:
            ember = ember + g.math("COMPARE", r, number, 0.00001) * g.step(g.time(24.0), until + 8, until)
        foot = g.step(y + abs(x - 0.35 - 0.3 * g.fract(r * 7.7)) * 0.22, 0.36, 0.12)          # only at the foot of the pane: a third of the old light up to a tenth of its height, nothing above a third (measured on f1274, q2: a fade from the very edge drowns in frame and frost)
        ember = ember * g.clamp(1.0 - on) * (0.78 + 0.22 * g.sin(g.time(5.3) + r * 40.0)) * foot * (1.0 - ice)
        shine = g.vadd(shine, g.vscale((1.0, 0.115, 0.010), ember * EMBER))
        off = g.clamp(1.0 - on - ember)                                            # nobody at home: the night sky stands in the glass, brighter above, and in every second pane a slanting gleam of the moon. Without it a dark window is a hole in the wall
        gleam = g.step(abs(x * 0.7 + y * 0.8 - 0.35 - 0.8 * g.fract(r * 23.7)), 0.17, 0.04) * (g.fract(r * 31.9) < 0.5)
        shine = g.vadd(shine, g.vscale((0.10, 0.22, 0.62), off * (0.010 + 0.034 * y) * GLASS))
        shine = g.vadd(shine, g.vscale((0.42, 0.68, 1.0), off * gleam * 0.055 * GLASS))
    p = g.principled(Base_Color=g.mix(ice, "#0A0D18", "#C9DCF5"), Roughness=g.lerp(ice, 0.07, 0.6), Emission_Color=shine, Emission_Strength=g.lerp(g.lightpath("Is Camera Ray"), 2.2, 1.0) * GLOW["window"])      # a little more light on the snow than the lens sees in the pane
    g.output(p.outputs[0])


def _glow(g, kind, where):
    col = g.attr("glow" if where == "INSTANCER" else "tint", "Color", where)
    k = signal(g, where) * GLOW[kind]
    if kind in ("lantern", "pathlight"):                                                      # a flame behind milky glass: bright in the middle, orange to the rims
        f = g.facing(None, 0.35)
        col, k = g.mix(f, g.mix(0.55, col, "#FFE2B0"), g.hsv(col, 0.49, 1.1, 0.75)), k * g.lerp(f, 1.35, 0.45)
        if kind == "pathlight":                                                # few and far from each other: each lays a pool of light on the path
            k = k * g.lerp(g.lightpath("Is Camera Ray"), 5.0, 1.0)
    if kind == "paperglow":                                                    # a candle behind coloured paper: keeps its colour, darker at the rims, and lays a pool of light on the snow
        k = k * g.lerp(g.facing(None, 0.35), 1.25, 0.55) * g.lerp(g.lightpath("Is Camera Ray"), 4.0, 1.0)
    if kind == "skystar":                                                       # a paper star high over the square: keeps its colour, paler in the middle
        f = g.facing(None, 0.35)
        col, k = g.mix(f, g.mix(0.35, col, "#FFF6DC"), col), k * g.lerp(f, 1.15, 0.6)
    if kind in ("bulb", "lantern"):                                             # across the lake thousands of them run together into a white veil: a quarter as bright there, in clearer colours, the white ones gold
        far = 1.0 - mat_lib.near(g, 90.0, 210.0)
        r_, g_, b_ = g.xyz(col)
        white = g.step(g.min(r_, g.min(g_, b_)) / g.max(g.max(r_, g.max(g_, b_)), 0.001), 0.35, 0.65)
        col = g.mix(far, col, g.mix(white, g.hsv(col, 0.5, 1.35, 1.0), "#FFB040"))
        k = k * g.lerp(far, 1.0, 0.25)
    if kind == "ridgebulb":                                                     # a glass globe with its light in the middle; pure in colour from afar
        f = g.facing(None, 0.35)
        col, k = g.mix(f * 0.6, g.hsv(col, 0.5, 1.15, 1.0), "#FFF4DC"), k * g.lerp(f, 0.7, 1.25) * g.lerp(mat_lib.near(g, 40.0, 120.0), 0.8, 0.5)
    if kind == "letters":                                                       # the sign over the gate has to be read from the middle of the lake
        k = k * g.lerp(mat_lib.near(g, 60.0, 180.0), 2.2, 1.0)
    if kind == "fire" and STEADY:
        k = k * flicker(g, 0.8)
    if kind == "shopbulb":                                                     # soft on the goods beside it, strong enough to throw the bars of the window on the snow of the street, and no glare for the lens
        k = k * g.lerp(g.lightpath("Is Camera Ray"), g.lerp(g.step(g.lightpath("Ray Length"), 1.15, 1.9), 1.0, 9.0), 0.12)
    p = g.principled(Base_Color="#8CA2D0" if kind == "dial" else "#6A5A48", Roughness=0.15, Emission_Color=col, Emission_Strength=k)
    if kind in ("skybulb", "skystar"):                                          # the canopy over the square is for those who stand under it: from afar it would hide the tree
        g.output(g.mixsh(mat_lib.near(g, 70.0, 115.0), g.transparent((1, 1, 1, 1)), p.outputs[0]))
        return
    g.output(p.outputs[0])


def _home(g, kind, col):
    """What only Marmalade's room has (SET_windowsill): the fire, and what stands in its light."""
    P = mat_lib.SimpleNamespace(**{**mat_lib.COMMON, "vary": 0.0})
    v = g.coords("object")
    if kind == "flame":                                                        # cards one behind the other; uv: across + number of the card, up. They only add light, so no edge of a card can show
        u, y, _ = g.xyz(g.coords("uv"))
        k = g.floor(u)
        x, t = (u - k - 0.5) * 2.0, g.time(1.0)
        n1 = g.noise(g.vec(x * 0.9 + k * 7.3, y * 1.3 - t * 0.95, t * 0.22 + k * 3.1), 1.5, 3.0, 0.5) - 0.5
        n2 = g.noise(g.vec(x * 2.4 + k * 5.7, y * 2.6 - t * 1.9, t * 0.45 + k * 1.7), 2.0, 2.0, 0.5) - 0.5
        high = 0.50 + g.noise(g.vec(k * 9.1, t * 0.55, 0.0), 1.0, 2.0, 0.6) * 0.62                      # each tongue grows and sinks in its own time
        q = y / high
        bent = x + (n1 * 2.1 + n2 * 0.6) * g.clamp(y * 1.4)
        wide = g.math("POWER", g.max(1.0 - q, 0.0), 0.75) * g.lerp(g.clamp(q * 3.0), 0.42, 0.72)
        d = 1.0 - abs(bent) / g.max(wide, 0.001) + n2 * 1.1 * q
        a = g.step(d, 0.0, 0.55) * g.step(y, 0.0, 0.10) * g.step(abs(x), 1.0, 0.8) * g.step(y, 1.0, 0.85)
        heat = g.clamp(d * 0.75 + (1.0 - q) * 0.30)
        c = g.ramp(heat, [(0.0, "#A8240A"), (0.35, "#F0560E"), (0.68, "#FF9A30"), (1.0, "#FFCB72")])
        e = g.emission(c, a * g.lerp(heat * heat, 0.35, 3.4) * flicker(g, 1.3))
        g.output(g.addsh(g.transparent((1, 1, 1, 1)), e))
    elif kind in ("ember", "charlog"):
        t = g.time(1.0)
        slow = g.noise(g.vadd(v, g.vec(0.0, 0.0, t * 0.035)), 7.0, 3.0, 0.6)      # the glow wanders through the coals, a breath at a time
        lump = g.noise(v, 34.0, 4.0, 0.65)
        crack = g.voronoi(v, 26.0 if kind == "ember" else 12.0, "DISTANCE_TO_EDGE")
        if kind == "ember":
            hot = g.step(crack, 0.13, 0.02) * 0.55 + g.step(slow, 0.48, 0.68) * 0.75
            c = g.mix(g.step(lump, 0.45, 0.7), "#0E0A09", "#3A3432")               # black coal under grey ash
        else:
            fx, fy, fz = FIREPLACE
            x, y, z = g.xyz(v)
            near = g.step(g.length(g.vec((x - fx) * 0.8, y - fy, (z - fz + 0.10) * 1.3)), 0.36, 0.10)
            burnt = g.step(near + (lump - 0.5) * 0.6, 0.10, 0.45)
            hot = g.step(crack, 0.055, 0.008) * g.step(near + (slow - 0.5) * 1.8, 0.55, 0.95) * g.step(z - fz, 0.10, -0.12)      # they glow from below
            c = g.mix(burnt, g.mix(g.noise(g.vmul(v, (1.0, 6.0, 6.0)), 14.0, 4.0, 0.7), "#1C120C", "#4A3324"), g.mix(g.step(lump, 0.52, 0.72), "#070505", "#2A2624"))
        glow = g.ramp(g.clamp(hot), [(0.0, "#5A0A02"), (0.5, "#E8420A"), (1.0, "#FF9A3A")])
        mat_lib.surface(g, P, c, 0.95, lump * 0.012 - g.step(crack, 0.10, 0.0) * 0.006, spec=0.1, emit=glow, emit_strength=g.clamp(hot) * g.clamp(hot) * (2.4 if kind == "ember" else 3.0) * flicker(g, 0.7))
    elif kind == "soot":                                                       # the bricks behind the fire. Their light is painted: real light from the flames would only make noise
        x, y, z = g.xyz(v)
        fx, fy, fz = FIREPLACE
        w = g.vec(x + y * 0.8, z, 0.0)
        n = g.add("ShaderNodeTexBrick", offset=0.5)
        g.set(n, Vector=g.vadd(w, g.vscale(g.vsub(g.noise(v, 6.0, 2.0, 0.6, out="Color"), (0.5, 0.5, 0.5)), 0.02)), Color1=(0.35, 0.35, 0.35, 1), Color2=(1, 1, 1, 1), Mortar=(0.2, 0.2, 0.2, 1), Scale=1.0, Mortar_Size=0.009, Mortar_Smooth=0.4, Brick_Width=0.21, Row_Height=0.075)
        tone, m = g.lum(mat_lib.S(g, n.outputs[0])), mat_lib.S(g, n.outputs[1])
        f = g.noise(v, 40.0, 4.0, 0.7)
        black = g.step(z - fz + (f - 0.5) * 0.3, -0.15, 0.40)                       # sooty towards the top
        c = g.mix(black * 0.85, g.tint(col, tone * g.map(f, 0.25, 0.75, 0.6, 1.3)), "#0C0808")
        r = g.length(g.vec(x - fx, (y - fy) * 0.7, z - fz))
        mat_lib.surface(g, P, c, 0.95, (1.0 - m) * 0.010 + f * 0.004, spec=0.1, emit=g.mix(1.0, c, "#FF8A34", "MULTIPLY"), emit_strength=g.step(r, 0.75, 0.05) * 5.0 * flicker(g))
    elif kind == "rock":                                                       # hewn fieldstone of the fireplace, stone by stone
        big, f, grit = g.noise(v, 3.4, 3.0, 0.6), g.noise(v, 21.0, 5.0, 0.68), g.noise(v, 140.0, 2.0, 0.7)
        c = g.mix(g.step(big, 0.3, 0.7), g.hsv(col, 0.49, 1.15, 0.62), g.hsv(col, 0.505, 0.9, 1.18))
        c = g.tint(c, g.map(f * 0.7 + grit * 0.3, 0.3, 0.7, 0.66, 1.22))
        mat_lib.surface(g, P, c, 0.88, f * 0.016 + grit * 0.0015, spec=0.25)
    elif kind == "steam":                                                      # over the mug. uv as with the flames; thin enough that fur stays fur behind it
        u, y, _ = g.xyz(g.coords("uv"))
        k = g.floor(u)
        x, t = (u - k - 0.5) * 2.0, g.time(1.0)
        n1 = g.noise(g.vec(k * 4.1, y * 1.1 - t * 0.16, t * 0.05), 1.8, 2.0, 0.5) - 0.5
        n2 = g.noise(g.vec(x * 0.62 + k * 3.3 + n1, y * 1.7 - t * 0.21, t * 0.07), 2.0, 2.0, 0.5, 0.5)
        body = g.step(abs(x + n1 * 1.7 * y), g.lerp(y, 0.42, 0.85), 0.0)
        a = body * (0.25 + 0.75 * g.step(abs(n2 - 0.5), 0.24, 0.0)) * g.step(y, 0.0, 0.12) * g.step(y, 1.0, 0.35) * g.step(abs(x), 1.0, 0.7)
        g.output(g.addsh(g.transparent((1, 1, 1, 1)), g.emission("#FFDCB8", a * 0.085)))
    elif kind == "frostpane":                                                  # uv 0..1 over one pane: ice ferns grow in from its corners
        x, y, _ = g.xyz(g.coords("uv"))
        cx, cy = 0.5 - abs(x - 0.5), 0.5 - abs(y - 0.5)                             # distance to the nearest edges
        n = g.noise(g.vec(x, y, 0.0), 6.0, 5.0, 0.62, 1.2)
        fern = 1.0 - abs(g.noise(g.vec(x * 1.4, y, 2.0), 13.0, 6.0, 0.7, 2.2) - 0.5) * 7.0
        reach = g.math("POWER", cx * cx + cy * cy, 0.5) + g.min(cx, cy) * 0.9
        ice = g.step(reach + (n - 0.5) * 0.30 - g.max(fern, -0.4) * 0.07, 0.36, 0.13)
        mirror = g.mixsh(mat_lib.pane_fresnel(g), g.transparent((0.96, 0.98, 1.0, 1.0)), g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=0.03))
        white = g.addsh(g.mixsh(0.5, g.shader("ShaderNodeBsdfDiffuse", Color="#E6F0FF"), g.shader("ShaderNodeBsdfTranslucent", Color="#DCEBFF")), g.emission("#9FC0FF", g.max(fern, 0.0) * 0.10 + 0.05))
        g.output(g.mixsh(ice * 0.86, mirror, white))


SPILL = 10.0                                                                    # what a shop window throws on the snow of the street, at full power


def _shopglass(g, where):
    """The panes of a shop window. uv: number of the pane + 0..1 across, 0..1 up. Clear in the middle, so that the goods stay to be seen; ice ferns stand in the lower corners, in every pane others.
    Its outer side throws the warm light of the display on the snow. The lens and the mirrors do not see that light, they see through."""
    u, y, _ = g.xyz(g.coords("uv"))
    k = g.floor(u)
    x, r = u - k, g.attr("rnd", "Fac", where)
    cx, up = 0.5 - abs(x - 0.5), y * 1.5
    far = g.min(up, (1.0 - y) * 1.5 + 0.13)                                       # the upper corners get a breath of it
    one = g.white(g.vec(k, g.floor(r * 997.0), g.step(x, 0.4999, 0.5001)))          # this corner
    n = g.noise(g.vec(x + k * 3.7, up, r * 31.0), 6.0, 5.0, 0.62, 1.2)
    fern = 1.0 - abs(g.noise(g.vec(x * 1.4 + k * 5.1, up, r * 17.0 + 2.0), 13.0, 6.0, 0.7, 2.2) - 0.5) * 7.0
    fine = 1.0 - abs(g.noise(g.vec(x * 1.2 + k * 2.3, up, r * 13.0 + 7.0), 30.0, 4.0, 0.7, 2.4) - 0.5) * 6.0
    reach = g.math("POWER", cx * cx + far * far, 0.5) + g.min(cx, far) * 0.7 - one * 0.13
    ice = g.step(reach + (n - 0.5) * 0.30 - g.max(fern, -0.4) * 0.07, 0.31, 0.08)
    lace = g.clamp(g.max(fern, fine * 0.7))                                       # an even veil looked like fog and hid the clock behind it (f689, 23 Dec): thin between the ferns, thick only on them and in the very corner
    ice = ice * g.clamp(0.22 + 0.60 * lace + 0.35 * g.step(reach, 0.12, 0.02))
    mirror = g.mixsh(mat_lib.pane_fresnel(g), g.transparent((0.96, 0.98, 1.0, 1.0)), g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=0.03))
    white = g.mixsh(0.5, g.shader("ShaderNodeBsdfDiffuse", Color="#E6F0FF"), g.shader("ShaderNodeBsdfTranslucent", Color="#F4F2FF"))
    seen = g.clamp(g.lightpath("Is Camera Ray") + g.lightpath("Is Glossy Ray") + g.lightpath("Is Transmission Ray") + g.geo("Backfacing"))
    # Only forwards and down, to the snow of the street: light to all sides lit the bars of the window itself twice as bright as before and the snow by 6 % (f689, 23 Dec)
    way, out = g.geo("Incoming"), g.geo("True Normal")
    down = 0.0 - g.xyz(way)[2]
    side = abs(g.dot(way, g.norm(g.vmath("CROSS_PRODUCT", out, (0.0, 0.0, 1.0)))))
    aim = g.step(side, 0.42, 0.15) * g.step(down, 0.10, 0.40) * g.step(down, 0.97, 0.80)
    warm = g.emission(g.attr("glow" if where == "INSTANCER" else "tint", "Color", where), signal(g, where) * SPILL * (1.0 - seen) * aim)
    g.output(g.addsh(g.mixsh(ice, mirror, white), warm))


HOME = ("flame", "ember", "charlog", "soot", "rock", "steam", "frostpane")


def _own(g, kind, col):
    """The few kinds the library does not have."""
    P = mat_lib.SimpleNamespace(**{**mat_lib.COMMON, "vary": 0.0})
    v = g.coords("object")
    if kind == "ice":                                                          # icicles: clear, wavy, a little milky at the root
        n = g.bump(g.noise(g.vmul(v, (1.0, 1.0, 0.25)), 60.0, 2.0) * 0.004, 0.8)
        p = g.principled(Base_Color="#DCEEFF", Roughness=0.06, Transmission_Weight=0.88, IOR=1.31, Normal=n, Coat_Weight=0.3)
        g.output(g.lets_light_in(p.outputs[0], "#DCEEFF"))
    elif kind == "path":                                                       # trodden snow between soft banks; `tip` is 1 where feet have been
        t, close = g.attr("tip"), mat_lib.near(g, 14.0, 45.0)
        c0, r0, h0 = mat_lib.snow_parts(g, P, v, "ground")
        c1, r1, h1 = mat_lib.snow_parts(g, P, v, "packed")
        d, cc = g.voronoi(g.vmul(v, (1.0, 1.0, 0.0)), 3.4, out=("Distance", "Color"), dims="2D")      # single prints, sunk a little deeper
        step = g.step(d, 0.17, 0.10) * (g.xyz(cc)[0] > 0.45)
        c1 = g.mix(0.62 + step * 0.25, c1, "#8FA2C8")
        surf = g.lerp(t, h0, h1 - step * 0.018)
        w, nr = mat_lib.glints(g, v, 0.005, 0.25)
        sh = mat_lib.surface(g, P, g.mix(t, c0, c1), g.lerp(t, r0, r1), surf, spec=0.3, sss=close * 0.25, sss_radius=(0.35, 0.6, 1.0), sss_scale=0.03, output=False)
        mat_lib.sparkle(g, sh, w * (1.0 - t * 0.6), nr, cover=1.0 - t * 0.6)
    elif kind in ("roofsnow", "seatsnow"):                                                   # snow on a shingled roof. col: the shingles; tip: 0 thick .. 1 blown or melted thin; uv: metres along the slope, shade of this roof
        tip, (m, uu, _) = g.attr("tip"), g.xyz(g.coords("uv"))
        thin, tread = g.max(tip, 0.0), g.clamp(tip * -1.0) if kind == "seatsnow" else None            # below 0: trodden, on the bakery only
        shade = g.floor((uu + 50.0) / 100.0)
        u, tone = uu - shade * 100.0, shade / 50.0
        c, r, h = mat_lib.snow_parts(g, P, v, "cap")
        n1, n2 = g.noise(v, 1.3, 3.0, 0.6), g.noise(v, 6.5, 2.0, 0.6)
        close = mat_lib.near(g, 30.0, 80.0)
        calm = 1.0 - (g.clamp(tip * -1.0) if kind == "roofsnow" else 0.0)           # below 0 on a house: the firm cap over a gable, where the ridges of creeping snow would look like the grain of wood
        m = m + (n2 - 0.5) * 0.03
        row = g.floor(m / 0.23)
        fy, fy2 = m / 0.23 - row, g.fract(m / 0.69 + 0.31)                        # every row of shingles, and from far away every third, which stands a little higher
        uc = u / 0.25 + g.fract(row * 0.5) + 200.0
        one = g.white(g.vec(g.floor(uc), row, 0.5))                                 # this very shingle
        seam = g.step(abs(g.fract(uc) - 0.5), 0.40, 0.49) * close
        butt = g.lerp(close, g.step(abs(fy2 - 0.5), 0.05, 0.36), g.step(fy, 0.55, 0.02))      # 1 at the lower edge of a row, where snow lies thinnest
        press = g.step(thin + (n1 - 0.5) * 0.7, 0.02, 0.46) * calm              # the rows begin to show
        bare = thin + (n1 - 0.5) * 1.05 + (n2 - 0.5) * 0.35 + (one - 0.5) * g.lerp(close, 0.12, 0.34)
        out = g.step(bare + butt * 0.32, 0.78, 0.90) * calm                      # and here the snow is gone
        white = g.mix(1.0, c, g.ramp(tone, [(0.0, "#D6E2FA"), (0.35, "#F6F8FF"), (0.65, "#ECE7FA"), (1.0, "#FFF8F2")]), "MULTIPLY")
        white = g.mix(press * g.lerp(butt, 0.10, 0.66), white, "#8497C4")          # thin snow lets the dark of the roof through
        if tread is not None:
            white = g.mix(tread * 0.62, white, "#7C90C8")                          # pressed snow is bluer and swallows light
        wood = g.hsv(col, 0.5, 0.95, g.map(one, 0.0, 1.0, 1.0, 2.6))
        wood = g.tint(wood, 1.0 - g.max(seam, g.step(fy, 0.70, 1.0) * close) * 0.6)
        wood = g.mix(g.step(bare, 1.10, 0.90) * 0.55, wood, "#7F8EB4")             # rime on the shingles that came out last
        creep = g.noise(g.vec(u * 0.55, m * 2.3 + n1 * 1.5, tone * 9.0), 1.0, 3.0, 0.55)      # it creeps: long soft ridges across the slope
        crest = 1.0 - abs(creep - 0.5) * 5.0
        white = g.mix(g.step(crest, 0.1, 0.9) * 0.16 * calm, white, "#9FB0D8")
        surf = h + creep * 0.16 * calm + g.max(crest, 0.0) * 0.022 * calm + (n1 * 0.05 + n2 * 0.012) * (1.0 - calm) + (1.0 - fy) * press * close * 0.020 - (1.0 - butt) * press * (1.0 - close) * 0.045 - out * 0.030 - seam * out * 0.006
        w, nr = mat_lib.glints(g, v, 0.004, 0.08)
        sh = mat_lib.surface(g, P, g.mix(out, white, wood), g.lerp(out, r, 0.55), surf, spec=0.2, sheen=0.18 * (1.0 - out), sheen_rough=0.6, sss=mat_lib.near(g, 15, 40) * 0.6 * (1.0 - out), sss_radius=(0.22, 0.45, 1.0), sss_scale=0.06, output=False)
        lit_ = signal(g, "GEOMETRY") * (1.0 - mat_lib.near(g, 60.0, 140.0)) * SNOWLIGHT * (1.0 - out)                    # from the lake and from the air: the bulbs of the roof make its snow white, painted like the light on the shingles
        sh = g.addsh(sh, g.emission("#FFF2E4", lit_ * g.lightpath("Is Camera Ray")))
        if tread is not None:                                                     # the slope behind the two lies in the shadow of its own ridge, so the moon (it stands behind the great tree) is given to its crystals by hand:
            w2, n2_ = mat_lib.glints(g, v, 0.004, 0.50, 1.6)                       # a crystal flashes when it stands half way between lens and moon; they come and go as the lens moves
            half = g.norm(g.vadd(g.geo("Incoming"), MOONWARD))
            hit = g.math("POWER", g.step(g.dot(n2_, half), 0.930, 1.0), 2.0) * w2 * (1.0 - tread) * (1.0 - out)
            hit = hit * g.step(g.noise(v, 1.1, 2.0, 0.6), 0.42, 0.62)              # in drifts, not evenly, or it looks like falling snow
            sh = g.addsh(sh, g.emission("#D6E2FF", hit * g.lightpath("Is Camera Ray") * GLITTER))
        mat_lib.sparkle(g, sh, w * (1.0 - out), nr, cover=1.0 - out)
    elif kind == "scale":                                                      # one round shingle. tip: 0 at its lower end .. 1 at the upper; from 0.7 on it lies under the next row
        tip = g.attr("tip")
        n1, n2 = g.noise(g.vmul(v, (1.0, 0.18, 1.0)), 55.0, 3.0, 0.6), g.noise(v, 6.0, 2.0, 0.6)
        shade = g.lerp(g.step(tip, 0.72, 0.40), 0.26, 1.0) * g.map(n1, 0.25, 0.75, 0.80, 1.15)
        c = g.tint(g.mix(g.step(n2, 0.62, 0.80) * 0.25, col, "#8FA2D0"), shade)
        sh = mat_lib.surface(g, P, c, 0.55, n1 * 0.004 + n2 * 0.004, spec=0.4, output=False)
        g.output(g.addsh(sh, g.emission(c, signal(g, "INSTANCER") * g.lerp(mat_lib.near(g, 95.0, 170.0), SCALELIGHT[1], SCALELIGHT[0]))))
    elif kind == "wax":
        mat_lib.surface(g, P, col, 0.42, g.noise(v, 30.0, 2.0) * 0.002, sss=0.5, sss_radius=(1.0, 0.5, 0.25), sss_scale=0.02)
    elif kind == "enamel":                                                     # the hanging signs: bright enamel with a breath of light of its own, so that they read at night from both sides
        sh = mat_lib.surface(g, P, g.mix(g.noise(v, 9.0, 2.0) * 0.18, col, g.hsv(col, 0.49, 1.1, 0.7)), 0.30, coat=0.6, coat_rough=0.12, spec=0.4, output=False)
        g.output(g.addsh(sh, g.emission(col, signal(g, "INSTANCER") * 0.14)))
    elif kind == "glaze":                                                      # sweets, enamel, porcelain
        mat_lib.surface(g, P, g.mix(g.noise(v, 9.0, 2.0) * 0.4, col, g.hsv(col, 0.49, 1.1, 0.65)), 0.22, coat=0.9, coat_rough=0.05, spec=0.5)
    elif kind == "bread":                                                      # crust: darker on the bumps, flour in between
        f, m = g.noise(v, 45.0, 4.0, 0.65), g.noise(v, 11.0, 3.0, 0.6)
        c = g.mix(g.step(m, 0.35, 0.7), g.hsv(col, 0.49, 1.05, 0.55), g.hsv(col, 0.51, 0.85, 1.5))
        mat_lib.surface(g, P, g.mix(g.step(f, 0.60, 0.75) * 0.35, c, "#F3E2C0"), 0.55, f * 0.004 + m * 0.006, spec=0.35)
    elif kind == "paper":
        mat_lib.surface(g, P, g.mix(g.noise(v, 60.0, 3.0) * 0.35, col, g.hsv(col, 0.49, 1.1, 0.7)), 0.8, spec=0.25)
    elif kind == "knit":                                                       # balls of wool: strands wound round
        a = g.fract((g.xyz(v)[0] + g.xyz(v)[2] * 0.8 + g.noise(v, 5.0, 1.0) * 0.2) * 55.0)
        h = g.sin(a * 3.14159)
        mat_lib.surface(g, P, g.mix(h, g.hsv(col, 0.49, 1.1, 0.4), g.hsv(col, 0.505, 0.95, 1.2)), 0.95, h * 0.004, spec=0.1, sheen=0.5, sheen_rough=0.4)
    else:
        base, rough, metal = KIND[kind]
        mat_lib.surface(g, P, col, rough, metal=metal)


def _floor(g, name, full):
    """The painted floor of floor05.py: stones under trodden snow. The picture holds heights; which of the two lies on top is decided here, with fine noise, so the edge
    of the snow is sharp at any distance."""
    import floor05
    f = floor05.path(name) if full else floor05.path(name).with_name(floor05.path(name).stem + "_mid.png")
    im = bpy.data.images.load(str(f), check_existing=True)
    im.colorspace_settings.name, im.alpha_mode = "Non-Color", "CHANNEL_PACKED"
    n = g.add("ShaderNodeTexImage", image=im, interpolation="Cubic", extension="EXTEND")
    g.put(n.inputs["Vector"], g.coords("uv"))
    r, gg, tone = g.xyz(mat_lib.S(g, n.outputs["Color"]))
    polish = mat_lib.S(g, n.outputs["Alpha"])
    (a0, a1), (b0, b1) = floor05.STONE, floor05.SNOW
    hs, hn = r * (a1 - a0) + a0, gg * (b1 - b0) + b0
    v = g.coords("object")
    lump, fine, grain = g.noise(v, 30.0, 3.0, 0.62), g.noise(v, 110.0, 2.0, 0.7), g.noise(v, 430.0, 1.0, 0.6)
    close = mat_lib.near(g, 14.0, 45.0)
    hn = hn + (lump - 0.5) * 0.007 + (fine - 0.5) * 0.0022
    d = hn - hs
    snow = g.step(d, -0.0012, 0.0016)
    # stone: slate to sandstone, damp where the snow has just melted off it
    base = g.ramp(tone, [(0.0, "#2F3D72"), (0.22, "#4A5C9C"), (0.45, "#6A76B8"), (0.65, "#8478BC"), (0.85, "#9A8CCA"), (1.0, "#B4A8DA")])
    grit = g.noise(v, 60.0, 5.0, 0.7)
    stone = g.tint(base, g.map(grit, 0.28, 0.72, 0.55, 1.30))
    damp = g.step(d, -0.010, -0.001)
    stone = g.tint(stone, g.lerp(damp, 1.0, 0.55))
    # snow: blue-white, a little grey and glassy where many feet have polished it
    big = g.noise(v, 1.4, 3.0, 0.55)
    white = g.mix(g.step(big, 0.3, 0.7), "#C6D8FA", "#E4EDFF")
    white = g.mix(g.step(fine, 0.52, 0.30) * 0.18, white, "#B4C8EC")
    white = g.mix(polish * 0.45, white, "#B9C6DE")
    white = g.mix(g.step(d, 0.004, 0.0) * 0.45, white, "#8E9BB6")                 # thin snow lets the stone through
    h = g.max(hs + (grit - 0.5) * 0.0025, hn) + grain * 0.0006 * close
    w, nr = mat_lib.glints(g, v, 0.006, 0.16)
    P = mat_lib.SimpleNamespace(**mat_lib.COMMON)
    sh = mat_lib.surface(g, P, g.mix(snow, stone, white), g.lerp(snow, g.lerp(damp, 0.55, 0.28), g.lerp(polish, 0.85, 0.52)), h, spec=0.4,
                         sss=mat_lib.near(g, 12, 35) * 0.2 * snow, sss_radius=(0.35, 0.6, 1.0), sss_scale=0.025, bump=g.lerp(mat_lib.near(g, 25.0, 90.0), 0.35, 1.0), output=False)
    mat_lib.sparkle(g, sh, w * snow, nr, cover=snow * (1.0 - polish * 0.6))


def get(mat):
    kind, colour = mat[0], mat[1]
    if kind == "floor":                                                        # ("floor", "street"), ("floor", "square_low")
        key = f"V05_floor_{colour}"
        m = bpy.data.materials.get(key)
        if m is None:
            m = bpy.data.materials.new(key)
            import floor05
            m["film_key"] = f"05|{key}|{floor05.VER}|3"
            m.diffuse_color = srgb("#B9C6DE")
            _floor(G(m.node_tree), colour.replace("_low", ""), not colour.endswith("_low"))
        return m
    inst = isinstance(colour, str) and colour.startswith("@")
    src = "g" if not inst else ("i2" if colour == "@2" else "i")
    where, name = "INSTANCER" if inst else "GEOMETRY", "tint2" if src == "i2" else "tint"
    if kind == "roof" and not inst:                                             # painted shingles. When the wave has passed, the bulbs on the ridge and in the eaves shine on them: that light is painted, thousands of bulbs would only make noise
        lib, par = LIBRARY[kind]
        m = bpy.data.materials.get("V05_roof_lit")
        if m is None:
            src_ = mat_lib.get(lib, **par, tint_attr="tint", color=KIND[kind][0])
            m = mat_lib.fork(src_, "V05_roof_lit")
            m["film_key"] = f"05|V05_roof_lit|{mat_lib._version(lib)}|1"
            g = G(m.node_tree, clear=False)
            p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            base = p.inputs["Base Color"].links[0].from_socket if p.inputs["Base Color"].links else None
            g.put(p.inputs["Emission Color"], mat_lib.S(g, base) if base else g.attr("tint", "Color"))
            g.put(p.inputs["Emission Strength"], signal(g, "GEOMETRY") * g.lerp(mat_lib.near(g, 25.0, 90.0), ROOFLIGHT[1], ROOFLIGHT[0]))
            m.cycles.emission_sampling = "NONE"
        return m
    if kind in LIBRARY and (kind in UNTINTED or not inst):
        lib, par = LIBRARY[kind]
        return mat_lib.get(lib, **par, **({} if kind in UNTINTED else dict(tint_attr="tint", color=KIND[kind][0])))
    key = f"V05_{kind}_{src}" + ("_steady" if STEADY and (kind in GLOW or kind == "shopglass") else "")
    m = bpy.data.materials.get(key)
    if m:
        return m
    if kind in LIBRARY:
        lib, par = LIBRARY[kind]
        m = mat_lib.fork(mat_lib.get(lib, **par, tint_attr="tint", color=KIND[kind][0]), key)
        for n in m.node_tree.nodes:
            if n.bl_idname == "ShaderNodeAttribute" and n.attribute_name == "tint":
                n.attribute_type, n.attribute_name = "INSTANCER", name
        m["film_key"] = f"05|{key}|{mat_lib._version(lib)}|2"
        return m
    m = bpy.data.materials.new(key)
    m["film_key"] = f"05|{key}|20"
    g = G(m.node_tree)
    m.diffuse_color = srgb("#FFB45A" if kind in GLOW else KIND.get(kind, ("#22306A",))[0])
    if kind == "window":
        _window(g, where)
    elif kind == "shopglass":
        _shopglass(g, where)
        m.cycles.emission_sampling = "FRONT"
    elif kind in GLOW:
        _glow(g, kind, where)
    elif kind == "night":                                                    # what lies outside the window of the cottage
        g.output(g.principled(Base_Color=(0, 0, 0, 1), Emission_Color=g.attr("tint", "Color", where), Emission_Strength=0.8).outputs[0])
    elif kind in HOME:
        _home(g, kind, g.attr(name, "Color", where))
        m.cycles.emission_sampling = "NONE"
    else:
        _own(g, kind, g.attr(name, "Color", where))
        if kind in ("roofsnow", "seatsnow", "scale", "enamel"):
            m.cycles.emission_sampling = "NONE"
    if kind in GLOW:
        m.cycles.emission_sampling = "NONE" if kind in DARK_SOURCE else "FRONT"
    return m


def colour_of(mat):
    """What goes into the attribute `tint` of a point, linear RGB."""
    kind, c = mat[0], mat[1]
    if kind == "floor":
        return (1.0, 1.0, 1.0)
    if c is None or (isinstance(c, str) and c.startswith("@")):
        c = KIND[kind][0] if kind in KIND else "#FFB45A"
    rgb = srgb(c)[:3] if isinstance(c, str) else tuple(c)[:3]
    k = mat[2] if len(mat) > 2 else 1.0
    return tuple(v * k for v in rgb)
