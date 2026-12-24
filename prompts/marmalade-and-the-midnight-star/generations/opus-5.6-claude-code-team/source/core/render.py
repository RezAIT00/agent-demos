"""Render settings, the same for everybody. Tools call setup(); shot modules do not touch these.

Everything is Cycles on the RTX card (OptiX) with the OpenImageDenoise GPU denoiser, previews included, so a preview shows the same light and
materials as the final frame. Only solid() is different: Workbench, for motion.
"""
import os

import bpy

WIDTH, HEIGHT, FPS = 1920, 804, 24
SHUTTER = 0.5                # contract: 180 degrees. A shot may ask for less over some frames: key_shutter()

# samples: the most per pixel. noise: a pixel stops early below this. scale: percent of 1920x804. mb: motion blur
PRESETS = {
    "draft": dict(samples=16, noise=0.08, scale=50, mb=False, fmt="JPEG", fast=True),
    "still": dict(samples=64, noise=0.03, scale=100, mb=False, fmt="PNG8", fast=False),
    "final": dict(samples=192, noise=0.01, scale=100, mb=True, fmt="PNG16", fast=False),
}


def gpu():
    """Turn the RTX card on for this process. Blender runs with factory settings, so this is needed every time."""
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "OPTIX"
    p.get_devices()
    for d in p.devices:
        d.use = d.type == "OPTIX"
    if not any(d.use for d in p.devices):
        raise RuntimeError("no OptiX device found: Cycles would fall back to the CPU and take minutes per frame. Check nvidia-smi")


def base(scene):
    """What never changes: format, frame rate, engine, view transform."""
    r = scene.render
    r.engine = "CYCLES"
    r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, HEIGHT, 100
    r.pixel_aspect_x = r.pixel_aspect_y = 1.0
    r.fps, r.fps_base = FPS, 1.0
    r.film_transparent = False
    r.use_file_extension = True
    r.motion_blur_shutter = SHUTTER
    r.motion_blur_position = "CENTER"
    r.use_persistent_data = True
    scene.display_settings.display_device = "sRGB"
    scene.view_settings.view_transform = "AgX"
    if scene.view_settings.look == "None":
        scene.view_settings.look = "AgX - Medium High Contrast"
    scene.unit_settings.system = "METRIC"


def key_shutter(scene, keys):
    """Exposure time per frame, in parts of a frame. For the camera module of a shot, inside apply():

        render.key_shutter(scene, [(230, 0.5), (242, 0.25), (360, 0.25), (372, 0.5)])

    Before the first and after the last key their value holds; from one key to the next it eases in and out. It becomes a curve in the shot file, so still.py --mb, playblast.py --mb
    and the final render all read the same value. Frames without a key anywhere in the shot stay at 0.5."""
    import numpy as np
    from . import anim
    keys = sorted((float(f), float(v)) for f, v in keys)
    if not keys or not all(0.05 <= v <= 1.0 for _, v in keys):
        raise ValueError(f"shutter keys {keys}: give (frame, 0.05 to 1.0)")
    fr = np.arange(scene.frame_start - 2, scene.frame_end + 3)
    val = np.full(len(fr), keys[0][1])
    for (a, x), (b, y) in zip(keys, keys[1:]):
        t = np.clip((fr - a) / max(b - a, 1e-6), 0, 1)
        val = np.where(fr >= a, x + (y - x) * t * t * (3 - 2 * t), val)
    anim.bake(scene, "render.motion_blur_shutter", 0, int(fr[0]), val)


def shutter_at(scene, frame):
    """The exposure time of a frame, 0.5 unless the shot has keyed it. For effects that ask how far something moves while the shutter is open; the camera module runs before fx."""
    from . import anim
    return float(anim.evaluate(scene, "render.motion_blur_shutter", frame, default=SHUTTER))


# ------------------------------------------------------------------ faint glow (00, 22 Dec, 22:40)
# Everything that glows is a lamp for Cycles: it aims light rays at every flake of glowing snow, every iris and every bauble, thousands of them that light next to nothing, and the real lamps get
# fewer rays. So a material that glows only faintly is seen as before, but no longer aimed at. A third less time, less noise, nearer to a very long render: board/handover/01.md, section 9.
# Nobody has to change an asset for it. A lamp, bulb, window, fire or the star is brighter than FAINT and stays a light.
FAINT = 0.5                                                      # emission strength (white paper in the key light of the film is about 1)
FAINT_NAMES = ("MAT_eye_glint",)                                 # the painted light in an eye: bright, a few pixels large, and it shines on nothing


def _painted(sock):
    """The strength is multiplied by "Is Camera Ray": zero for every ray that carries light, so this glow shines on nothing at all."""
    for l in sock.links:
        n = l.from_node
        if n.type == "LIGHT_PATH" and l.from_socket.name == "Is Camera Ray" or n.type == "MATH" and n.operation == "MULTIPLY" and any(_painted(i) for i in n.inputs):
            return True
    return False


def _peak(tree, sock):
    """The largest value of an input in the whole shot, None when a driver sets it. Not the value of now: a material must be the same in every frame, whichever frame a Blender starts with."""
    from . import anim
    path, v = sock.path_from_id("default_value"), sock.default_value
    if any(d.data_path == path for d in (tree.animation_data.drivers if tree.animation_data else [])):
        return None
    top = max([k.co[1] for fc in anim.fcurves(tree) if fc.data_path == path for k in fc.keyframe_points], default=0.0)
    return max(top, *v[:3]) if hasattr(v, "__len__") else max(top, v)


def faint(m):
    """True: glows, but too faintly to be aimed at. False: a real light. None: does not glow."""
    if not m.node_tree:
        return None
    if m.name.startswith(FAINT_NAMES):
        return True
    got = []
    for n in m.node_tree.nodes:
        if n.type not in {"EMISSION", "BSDF_PRINCIPLED"}:
            continue
        s, c = (n.inputs["Strength"], n.inputs["Color"]) if n.type == "EMISSION" else (n.inputs["Emission Strength"], n.inputs["Emission Color"])
        if s.is_linked:
            got.append(_painted(s))
            continue
        top, colour = _peak(m.node_tree, s), 1.0 if c.is_linked else _peak(m.node_tree, c)
        if top is None or colour is None:
            got.append(False)
        elif top > 0:
            got.append(top * colour <= FAINT)
    return all(got) if got else None


def faint_lists():
    """(materials that glow faintly, real lights) among those that are aimed at now."""
    a, b = [], []
    for m in bpy.data.materials:
        if m.users and m.cycles.emission_sampling != "NONE":
            x = faint(m)
            if x is not None:
                (a if x else b).append(m)
    return a, b


def setup(scene, preset="still", samples=None, scale=None, mb=None, rt=None, faint_light=False):
    """rt is left over from EEVEE and ignored. faint_light=True: faint glow is aimed at like a lamp, as it was until 22 Dec (for comparing, and for files that are saved afterwards)."""
    p = dict(PRESETS[preset])
    r, c = scene.render, scene.cycles
    r.engine = "CYCLES"
    c.device = "GPU"
    gpu()
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = samples or p["samples"], True, p["noise"]
    c.use_animated_seed = True
    c.use_light_tree = True
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 10, 4, 6, 10, 32
    c.volume_bounces = 1
    c.volume_biased = True                                          # march volumes in steps: 06's cloud 21.6 -> 3.4 s per draft frame, same picture
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_direct, c.sample_clamp_indirect = 0, 6
    c.use_denoising, c.denoiser, c.denoising_use_gpu = True, "OPENIMAGEDENOISE", True
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.denoising_prefilter = "FAST" if p["fast"] else "ACCURATE"
    if not faint_light:
        weak, real = faint_lists()
        for m in weak:
            m.cycles.emission_sampling = "NONE"
        print(f"faint glow: {len(weak)} materials are not aimed at as lights, {len(real)} are: {' '.join(sorted(m.name for m in real))}")
    r.use_motion_blur = p["mb"] if mb is None else mb
    r.resolution_percentage = scale or p["scale"]
    r.use_simplify = p["fast"]
    if p["fast"]:
        r.simplify_subdivision_render = 1
        r.simplify_child_particles_render = 0.15
    im = r.image_settings
    if hasattr(im, "media_type"):
        im.media_type = "IMAGE"
    if p["fmt"] == "JPEG":
        im.file_format, im.quality, im.color_mode = "JPEG", 92, "RGB"
    else:
        im.file_format, im.color_mode, im.compression = "PNG", "RGB", 15
        im.color_depth = "16" if p["fmt"] == "PNG16" else "8"
    return p


def no_viewport_copies():
    """For a process that only renders: Blender keeps every object twice, once for the viewport that nobody sees. Without that copy a render takes 1.7 GB less reserved and 1.5 GB less real
    memory (SH120), and the picture is the same: review/bench/memory_cures.txt, with fur, cloth and motion blur. Call it after setup(). Not for scripts that measure evaluated objects
    (evaluated_depsgraph_get, ray_cast) or for solid(): for them the objects are gone. Never save the file afterwards."""
    if os.environ.get("FILM_VIEWPORT_COPIES"):                       # for comparing
        return 0
    n = 0
    for o in bpy.data.objects:
        if o.type in {"MESH", "CURVES", "POINTCLOUD", "VOLUME", "CURVE", "FONT", "ARMATURE", "LATTICE"} and not o.hide_viewport:
            o.hide_viewport = True
            n += 1
    bpy.context.view_layer.update()
    return n


def see_through():
    """Workbench knows nothing of shaders and would draw every glow card and pane of glass as a solid block. Give those materials a viewport alpha,
    unless their owner has set one (material.diffuse_color[3] below 1 wins; but star glints and bokeh, flat cards across the whole picture, are never drawn)."""
    n = 0
    clouds = {s.material for o in bpy.data.objects if o.type == "VOLUME" for s in o.material_slots if s.material}
    for m in bpy.data.materials:
        if m.name.startswith(("FX_glint", "FX_bokeh")):
            m.diffuse_color = (*m.diffuse_color[:3], 0.0)
            n += 1
            continue
        if m.name.startswith(("FX_ground", "FX_ring")):              # the golden wave: a sheet over the valley and a dome. Workbench would show all of them, not the wave, and they dimmed SH100
            m.diffuse_color = (*m.diffuse_color[:3], 0.0)
            n += 1
            continue
        if m.name.startswith("FX_puff"):                             # billows are cards with a painted edge that Workbench does not see: squares. Many faint ones still read as steam
            m.diffuse_color = (*m.diffuse_color[:3], 0.1)
            n += 1
            continue
        if m in clouds or m.node_tree and any(x.type in ("PRINCIPLED_VOLUME", "VOLUME_SCATTER", "VOLUME_PRINCIPLED") for x in m.node_tree.nodes):      # clouds are white here, not in the colour of their light
            m.diffuse_color = (0.80, 0.85, 0.95, m.diffuse_color[3])
            n += 1
            continue
        if m.node_tree is None or m.diffuse_color[3] < 0.999:
            continue
        kinds = {x.type for x in m.node_tree.nodes}
        body = kinds & {"BSDF_PRINCIPLED", "BSDF_DIFFUSE", "BSDF_GLOSSY", "BSDF_GLASS", "BSDF_REFRACTION", "BSDF_HAIR", "BSDF_HAIR_PRINCIPLED"}
        clear = "BSDF_GLASS" in kinds or any(x.type == "BSDF_PRINCIPLED" and x.inputs["Transmission Weight"].default_value > 0.5 for x in m.node_tree.nodes)
        name = m.name.lower()
        if not body and {"BSDF_TRANSPARENT", "EMISSION", "ADD_SHADER"} <= kinds:
            a = 0.25 if "MIX_SHADER" in kinds else 0.0           # breath, smoke, dust; or light that is only added: halo, flare, glint (several cards at 0.05 veiled SH090)
        elif "cornea" in name:
            a = 0.03                                             # or every eye is a white ball
        elif "glass" in name and "star" not in name and (clear or "BSDF_TRANSPARENT" in kinds):
            a = 0.15
        else:
            continue
        c = m.diffuse_color
        m.diffuse_color = (c[0], c[1], c[2], a)
        n += 1
    return n


def painted_eyes():
    """Iris and pupil of the cast are vertex colours, which Workbench does not show beside material colours: white eyes, and nobody can judge a gaze.
    Give every face of an eye material the colour painted on it, as a plain material."""
    import numpy as np
    plain = {}
    for me in bpy.data.meshes:
        for slot, m in enumerate(list(me.materials)):
            if m is None or m.node_tree is None or "eye" not in m.name.lower():
                continue
            at = next((n for n in m.node_tree.nodes if n.type == "ATTRIBUTE" and n.attribute_name in me.color_attributes), None)
            if at is None:
                continue
            a = me.color_attributes[at.attribute_name]
            col = np.empty(len(a.data) * 4, "f")
            a.data.foreach_get("color", col)
            col = col.reshape(-1, 4)[:, :3]
            index, start = np.empty(len(me.polygons), "i"), np.empty(len(me.polygons), "i")
            me.polygons.foreach_get("material_index", index)
            me.polygons.foreach_get("loop_start", start)
            faces = np.flatnonzero(index == slot)
            corner = start[faces]
            if a.domain == "POINT":
                vert = np.empty(len(me.loops), "i")
                me.loops.foreach_get("vertex_index", vert)
                corner = vert[corner]
            kinds, which = np.unique(np.round(np.sqrt(np.clip(col[corner], 0, 1)) * 6).astype(int), axis=0, return_inverse=True)      # seven steps per channel are plenty
            for i, k in enumerate(map(tuple, kinds.tolist())):
                if k not in plain:
                    plain[k] = bpy.data.materials.new(f"SOLID_{k[0]}{k[1]}{k[2]}")
                    plain[k].diffuse_color = (*((x / 6) ** 2 for x in k), 1.0)
                me.materials.append(plain[k])
                index[faces[which.ravel() == i]] = len(me.materials) - 1
            me.polygons.foreach_set("material_index", index)
            me.update()
    return len(plain)


def solid(scene, scale=50):
    """The Workbench look: no lights or shaders, but very fast. For checking motion."""
    r, s = scene.render, scene.display.shading
    r.engine = "BLENDER_WORKBENCH"
    see_through()
    painted_eyes()
    r.resolution_percentage = scale
    r.use_motion_blur = False
    scene.display.render_aa = "FXAA"
    s.light, s.color_type = "STUDIO", "MATERIAL"
    s.show_cavity, s.cavity_type = True, "BOTH"
    s.show_shadows = False                                       # worked out on the processor: 0.7 s a frame with a crowd, 0.2 s without
    s.background_type, s.background_color = "VIEWPORT", (0.10, 0.13, 0.24)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.compositing_node_group = None
    im = r.image_settings
    im.file_format, im.quality, im.color_mode = "JPEG", 92, "RGB"


def extension(preset):
    return "jpg" if PRESETS[preset]["fmt"] == "JPEG" else "png"
