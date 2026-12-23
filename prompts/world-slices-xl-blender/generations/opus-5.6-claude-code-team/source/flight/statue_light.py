"""Christ at the eclipse (scene 1500-1562): leans towards the camera below him and gets his own three rim lamps (gold, from behind) and one cool fill. In memory only; agent 3 can bake the same numbers into br.blend.
Everything in Brazil's own coordinates. LEAN about the front edge of his feet (0, 2.6 m in front of the axis); YAW on top of the keyed -6.4 degrees, so that he looks straight at the camera.
Brazil's floodlights and forest lamps are off while his own lamps are on: they light him flat and white from the front."""
import bpy, math, os
from mathutils import Matrix, Vector
BASE = Vector((85., 806., 147.)); LEAN, YAW, PIVOT = 16., 3.3, Vector((0., 2.6, 0.)); FADE = (1500., 1516., 1548., 1562.)
LAMPS = [("rim_l", (-34, -9, 14), (0, 1, 19), (1., .50, .12), 7.0e4, 60, 1.2), ("rim_r", (34, -9, 14), (0, 1, 19), (1., .50, .12), 7.0e4, 60, 1.2), ("rim_t", (0, -7, 58), (0, 2, 24), (1., .50, .12), 7.0e4, 70, 1.2), ("fill", (38, 34, -4), (0, 0, 21), (.55, .72, 1.), 5.5e3, 50, 2.)]      # name, place and aim from his feet, colour, watts, cone, radius
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1., max(0., (x - a) / (b - a))))
def go(s):
    c = bpy.data.objects.get("br_christ"); rig = bpy.data.objects.get("RIG_br")
    if not c or not rig: return
    on = 1450 < s <= 1622.5; R = Matrix.Rotation(math.radians(YAW), 3, "Z") @ Matrix.Rotation(math.radians(-LEAN), 3, "X"); c.delta_rotation_euler = R.to_euler() if on else (0, 0, 0); c.delta_location = PIVOT - R @ PIVOT if on else (0, 0, 0); c.update_tag(); w = ss(FADE[0], FADE[1], s) * (1 - ss(FADE[2], FADE[3], s))
    for n, p, t, col, e, cone, r in LAMPS:
        o = bpy.data.objects.get("STATUE_" + n)
        if not o: l = bpy.data.lights.new("STATUE_" + n, "SPOT"); l.color = col; l.spot_size = math.radians(cone); l.spot_blend = .7; l.shadow_soft_size = r; o = bpy.data.objects.new("STATUE_" + n, l); bpy.context.scene.collection.objects.link(o); o.parent = rig; o.location = BASE + Vector(p); o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
        o.data.energy = e * w; o.hide_render = w < .002
    K_ = [float(x) for x in os.environ.get("STATUE_K", "1,1").split(",")]
    G_ = os.environ.get("STATUE_GOLD"); H_ = tuple(x for x in os.environ.get("STATUE_HIDE", "br_flood,br_forest_lamp").split(",") if x)
    for o in bpy.data.objects:
        if H_ and o.name.startswith(H_): o.hide_render = w > .5; o.update_tag()
    for n in ("rim_l", "rim_r", "rim_t"):
        if G_: bpy.data.objects["STATUE_" + n].data.color = [float(x) for x in G_.split(",")]
    for n in ("rim_l", "rim_r", "rim_t", "fill"): bpy.data.objects["STATUE_" + n].data.energy *= K_[n == "fill"]
    print("STATUE", round(s, 1), "lean", LEAN if on else 0, "lamps", round(w, 2), flush=True)
