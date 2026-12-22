"""One wind for everything: grass, leaves, curtains, clothes AND the sound mix. LIFE owns it. FINAL v1.
Light late-afternoon breeze, blowing toward +X with a little -Y (from the hero tree's side, across him, toward the house).
  gust(t)        0..1 strength where he stands on the lawn. Pure function of time.        t = seconds = (frame - 1) / 30
  at(t, x, y)    0..1 local strength. Gust fronts roll across the yard at 3.6 m/s, uneven front, smaller eddies ride along, sheltered near the house.
  speed(t,x,y,z) the same in m/s at height z.   vec(t,x,y) = local strength * wandering direction, as (x, y) components.
  indoor(t)      faint draught in the room once the back door is open (curtains, papers). 0 before that.
  heavy(t,x,y,tau) at() as felt by something slow: tau 0.25 s twigs, 0.6 s branches, 1.2 s limbs and trunk.
  node_group()   the same at() as a Geometry Nodes group (outputs Strength and Vector), for things instanced over an area. Same formula by construction.
All take floats or numpy arrays (any mix that broadcasts).
STORY: 0-15 s easy breeze, soft swell at 5. 17.3 a first small gust as he reaches the lawn. 19.5-23.5 nearly still (grass, shoes). 25.9 THE gust while he looks up, a second
pulse at 28.8. 31.5-37 LULL (leaf between his fingers). 40.4 second gust while he turns to the yard. 48.3 a last soft one behind him. Then easy.
HOW TO USE IT so it looks right: drag grows with speed squared, so LEAN = k * at**1.6, always downwind, never swinging symmetrically around the rest pose. On top of the lean comes the
object's OWN frequency, its amplitude ~ at(): grass blades 1.5-2.5 Hz, leaves 3-6 Hz flutter (only above ~0.25), twigs 1-2 Hz, branches 0.5-0.8 Hz, 8 m trunk 0.3 Hz, curtain 0.4 Hz.
Give each thing its own phase and +-20 % frequency. Do not multiply time by strength inside a sine (sin(t * at)): that makes the phase run away. Change amplitude, keep frequency."""
import math
DIR = (0.94, -0.34, 0.0)          # unit vector, downwind
FRONT = 3.6                       # m/s, how fast a gust front crosses the yard
BASE = 0.205                      # mean breeze
SWELL = ((0.050, 0.71, 0.6), (0.036, 1.37, 2.1), (0.020, 3.1, 0.4), (0.011, 5.3, 1.9))                        # amplitude, rad/s, phase
GUSTS = ((4.9, 0.09, 1.3, 2.0), (17.3, 0.22, 0.9, 1.5), (25.9, 0.52, 1.1, 2.0), (28.8, 0.27, 0.8, 1.7), (40.4, 0.43, 1.0, 2.2), (48.3, 0.17, 1.0, 1.8), (56.0, 0.07, 1.4, 2.2),
         (21.4, -0.085, 1.7, 1.7), (34.2, -0.105, 2.3, 2.5))                                                    # peak time s, height, rise s, decay s. Negative = lull
DOOR_OPEN = (11.2, 13.0)          # s, the back door swings open (CAMERA v2)

class _F:                         # plain floats
    sin, exp, mx, mn = math.sin, math.exp, staticmethod(max), staticmethod(min)
def _ops(*a):
    if any(hasattr(q, "backend") for q in a): return next(q for q in a if hasattr(q, "backend")).backend
    if all(isinstance(q, (int, float)) for q in a): return _F
    import numpy as np
    class A: sin, exp, mx, mn = np.sin, np.exp, np.maximum, np.minimum
    return A
def gust(t):
    o = _ops(t); g = BASE
    for a, w, p in SWELL: g = o.sin(t * w + p) * a + g
    h = 0.0
    for t0, a, r, d in GUSTS:     # quick rise, slow decay
        u = t + -t0; q = o.mn(u, 0.0) * (1 / r) + o.mx(u, 0.0) * (1 / d); h = o.exp(q * q * -1.0) * a + h
    g = h * (o.sin(t * 4.1 + 1.0) * 0.11 + o.sin(t * 7.3 + 2.2) * 0.06 + 1.0) + g      # a gust is ragged, a breeze is smooth
    return o.mx(0.03, o.mn(1.0, g))
def _local(o, t, x, y):
    a = x * DIR[0] + y * DIR[1] + 4.0; c = x * 0.34 + y * 0.94                          # metres along and across the wind. a = 0 about where he stands (-1.4, 7.5)
    late = a * (1 / FRONT) + o.sin(c * 0.62 + 0.5) * 0.18 + o.sin(c * 1.37 + 2.0) * 0.08
    m = a + t * -FRONT                                                                  # moving with the air
    e = o.sin(m * 1.1 + c * 0.7 + t * 0.3) * 0.10 + o.sin(m * 2.3 + c * -1.6 + t * 0.5 + 1.0) * 0.07
    s = o.mx(0.0, o.mn(1.0, y * 0.25)); s = s * s * (s * -2.0 + 3.0) * 0.45 + 0.55       # lee of the house: 0.55 at the wall, full from y = 4
    return late, e, s
def at(t, x, y):
    o = _ops(t, x, y); late, e, s = _local(o, t, x, y)
    return o.mx(0.02, o.mn(1.0, gust(t + late * -1.0) * (e + 0.95) * s))
def veer(t, x, y):
    """how far the direction swings from DIR, radians, + = counter-clockwise from above"""
    o = _ops(t, x, y); return o.sin(t * 0.53 + x * 0.21 + 0.4) * 0.16 + o.sin(t * 1.21 + y * -0.33 + 2.0) * 0.10
def vec(t, x, y):
    o = _ops(t, x, y); s = at(t, x, y); v = veer(t, x, y); c = v * v * -0.5 + 1.0
    return s * (c * DIR[0] + v * -DIR[1]), s * (c * DIR[1] + v * DIR[0])
def speed(t, x, y, z=1.5):
    """m/s. 0.2 -> 1.5 m/s, 0.8 -> 4.9 m/s at 1.5 m; slower in the grass, faster in the crown"""
    return (at(t, x, y) * 5.7 + 0.3) * max(0.35, min(1.6, (max(z, 0.02) / 1.5) ** 0.25))
def indoor(t):
    o = _ops(t); u = o.mx(0.0, o.mn(1.0, (t + -DOOR_OPEN[0]) * (1 / (DOOR_OPEN[1] - DOOR_OPEN[0]))))
    return at(t, 0.0, 1.0) * u * u * (u * -2.0 + 3.0) * 0.45
def heavy(t, x, y, tau=0.6):
    s = w = 0.0
    for i in range(9): k = math.exp(-i * 0.4); s = at(t + -tau * 0.4 * i, x, y) * k + s; w += k
    return s * (1 / w)

def node_group(name="WIND"):
    """Geometry Nodes group: in Position (leave unlinked = the element's own position) and Time Offset (s); out Strength (= at()) and Vector (strength * direction, world XY)."""
    import bpy
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree"); N = ng.nodes; K = ng.links; I = ng.interface
    p = I.new_socket("Position", in_out="INPUT", socket_type="NodeSocketVector"); p.default_input = "POSITION" if hasattr(p, "default_input") else p.default_input; I.new_socket("Time Offset", in_out="INPUT", socket_type="NodeSocketFloat")
    I.new_socket("Strength", in_out="OUTPUT", socket_type="NodeSocketFloat"); I.new_socket("Vector", in_out="OUTPUT", socket_type="NodeSocketVector")
    gi, go, st, sp, cv = (N.new(q) for q in ("NodeGroupInput", "NodeGroupOutput", "GeometryNodeInputSceneTime", "ShaderNodeSeparateXYZ", "ShaderNodeCombineXYZ"))
    class S:
        def __init__(s, k): s.k = k
        def __add__(s, b): return op("ADD", s, b)
        def __mul__(s, b): return op("MULTIPLY", s, b)
        __radd__, __rmul__ = __add__, __mul__
    def op(kind, a, b=None):
        n = N.new("ShaderNodeMath"); n.operation = kind
        for i, q in enumerate((a, b)):
            if isinstance(q, S): K.new(q.k, n.inputs[i])
            elif q is not None: n.inputs[i].default_value = q
        return S(n.outputs[0])
    class B: sin = staticmethod(lambda a: op("SINE", a)); exp = staticmethod(lambda a: op("EXPONENT", a)); mx = staticmethod(lambda a, b: op("MAXIMUM", a, b)); mn = staticmethod(lambda a, b: op("MINIMUM", a, b))
    S.backend = B; K.new(gi.outputs[0], sp.inputs[0]); x, y = S(sp.outputs[0]), S(sp.outputs[1])
    t = op("ADD", S(st.outputs["Seconds"]), S(gi.outputs[1])) + -1 / 30                   # Scene Time says frame / fps, our clock starts at frame 1
    s = at(t, x, y); v = veer(t, x, y); c = v * v * -0.5 + 1.0
    K.new(s.k, go.inputs[0]); K.new((s * (c * DIR[0] + v * -DIR[1])).k, cv.inputs[0]); K.new((s * (c * DIR[1] + v * DIR[0])).k, cv.inputs[1]); K.new(cv.outputs[0], go.inputs[1])
    return ng
