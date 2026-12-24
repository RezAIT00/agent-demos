"""CAM's cameras.  import cam;  cam.apply('S09')  -> keyed Blender camera, frame range set.
cam.time('S09', 40.5) -> (t, dt): real seconds elapsed in the scene / real seconds per film frame. Works without bpy.
cam.track('S01', 'drop', 12) -> [x,y,z];  cam.event('S08','contact') -> frame;  cam.point('S08','cross') -> [x,y,z]"""
import json, os
_R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_c = {}
def shots(): return json.load(open(os.path.join(_R, "core", "shots.json")))
def data(shot):
    if shot not in _c: _c[shot] = json.load(open(os.path.join(_R, "core", "cams", shot + ".json")))
    return _c[shot]
def _lerp(a, f):
    f = max(0.0, min(len(a) - 1.0, float(f))); i = min(int(f), len(a) - 2); u = f - i; p, q = a[i], a[i + 1]
    return [x + (y - x) * u for x, y in zip(p, q)] if isinstance(p, (list, tuple)) else p + (q - p) * u
def time(shot, frame):
    F = data(shot)["f"]; return _lerp([e["t"] for e in F], frame), _lerp([e["dt"] for e in F], frame)
def track(shot, name, frame): return _lerp(data(shot)["tracks"][name], frame)
def event(shot, name): return shots()[shot]["events"][name]
def point(shot, name): return shots()[shot]["points"][name]
def loc(shot, frame): return _lerp([e["loc"] for e in data(shot)["f"]], frame)
def apply(shot, scene=None, dof=True, name="CAM"):
    """Make (or refill) the camera object `name` with one linear key per frame 0..N+1."""
    import bpy
    s = scene or bpy.context.scene; d = data(shot); F = d["f"]
    ob = bpy.data.objects.get(name)
    if ob is None or ob.type != 'CAMERA':
        ob = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    if ob.name not in s.collection.all_objects: s.collection.objects.link(ob)
    c = ob.data; ob.animation_data_clear(); c.animation_data_clear()
    c.sensor_fit = 'HORIZONTAL'; c.sensor_width = d.get("sensor", 36); c.clip_start = 0.001; c.clip_end = 600
    c.dof.use_dof = dof; ob.rotation_mode = 'QUATERNION'; ob.scale = (1, 1, 1)
    prefs = bpy.context.preferences.edit; old = prefs.keyframe_new_interpolation_type
    prefs.keyframe_new_interpolation_type = 'LINEAR'
    for e in F:
        n = e["n"]; ob.location = e["loc"]; ob.rotation_quaternion = e["quat"]; c.lens = e["lens"]
        c.dof.aperture_fstop = e["fstop"]; c.dof.focus_distance = e["focus"]
        ob.keyframe_insert("location", frame=n); ob.keyframe_insert("rotation_quaternion", frame=n)
        c.keyframe_insert("lens", frame=n); c.keyframe_insert("dof.aperture_fstop", frame=n); c.keyframe_insert("dof.focus_distance", frame=n)
    prefs.keyframe_new_interpolation_type = old
    s.camera = ob; s.frame_start = 1; s.frame_end = d["frames"]; s.render.fps = 24
    s.render.motion_blur_shutter = d.get("shutter", 0.5)
    s.frame_set(1)
    return ob
