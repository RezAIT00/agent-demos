"""Agent 1's film scene, plus one thing in memory: Christ turns towards the eclipse between scene 780 and the white (br_christ rotation z 122 -> -6.4 degrees), until br.blend does it itself.
python tools/ws.py gpu --world -- blender -b --factory-startup --python flight/film_scene.py -- --layer both --frames 1793 --res 960x540 --spp 24 --out renders/fold_m     (same arguments as world/assemble.py)"""
import sys, os
if "--near" not in sys.argv: sys.argv += ["--near", "off"]      # frames from all over the fold would load the near detail of five lands at once (agent 1, 22:58)
RT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W = os.path.join(RT, "world"); sys.path[:0] = [W, os.path.join(RT, "lib"), os.path.join(RT, "shared"), os.path.join(RT, "flight")]
p = os.path.join(W, "assemble.py"); s = open(p, encoding="utf-8").read(); a = "    sc.frame_set(i, subframe=min(.9999, max(0., s - i)))\n"; assert s.count(a) == 1, "assemble.py changed, look again"
s = s.replace(a, '    c_ = bpy.data.objects.get("br_christ")\n    if c_ and not c_.animation_data: c_.rotation_euler[2] = math.radians(-6.4 if 780 < s <= 1622.5 else 122); c_.update_tag(); print("CHRIST", round(math.degrees(c_.rotation_euler[2]), 1), flush=True)\n    import statue_light; statue_light.go(s)\n' + a)
b = '.5 * e["rate"]'                                              # shutter in film frames comes from the flight (shorter while the camera turns inside the fold)
if s.count(b) == 1: s = s.replace(b, 'e.get("shutter", .5) * e["rate"]')
exec(compile(s, p, "exec"), {"__name__": "__main__", "__file__": p})
