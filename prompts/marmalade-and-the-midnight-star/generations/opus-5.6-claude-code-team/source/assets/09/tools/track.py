"""09. Bakes where he really is: plays shots/<id>/hero.py on the real rig and writes assets/09/track/<id>.json, which lib/hero_path.py then uses instead of its estimates.

  python assets/09/tools/track.py              all shots, in four Blender jobs at the same time
  python assets/09/tools/track.py SH030 SH040  only these
Written: first, and one point per frame in metres for head (middle), eyes (between them), nose (tip), hips, flame (only where he carries the lantern)."""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
ALL = ["SH010", "SH020", "SH030", "SH040", "SH050", "SH060", "SH070", "SH080", "SH090", "SH100", "SH110", "SH120", "SH130", "SH140", "SH150", "SH150B"]


def inside(ids):
    import importlib.util
    import json
    import traceback

    import bpy
    from mathutils import Vector

    from core import assets, cues, defaults, shots
    from lib import hero_path as hp
    for sid in ids:
        try:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            sc = bpy.context.scene
            S0 = shots.shot(sid)
            S = shots.Shot(S0.id, S0.first, S0.last, S0.title, S0.act, ["CHR_marmalade:proxy", "PRP_handlantern:proxy", "PRP_pole:proxy"], S0.set, [], S0.part)
            S.folder = S0.folder
            sc.render.fps, sc.frame_start, sc.frame_end = 24, S.first, S.last
            objs = assets.load_all(S, sc)
            sc.frame_set(S.first)
            cues.begin(S.id)
            for name in ("camera", "hero"):
                p = ROOT / "shots" / S.folder / f"{name}.py"
                try:
                    spec = importlib.util.spec_from_file_location(f"{name}_{sid}", p)
                    m = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(m)
                    m.apply(S, sc, objs)
                except Exception:
                    if name == "hero":
                        raise
                    defaults.camera(S, sc, objs)
            rig = objs["CHR_marmalade"]
            fl = next((o for o in sc.objects if o.name.startswith("ATT_PRP_handlantern_flame")), None) if hp.LANTERN.get(sid) else None
            rest = rig.data.bones["head"].matrix_local.inverted()
            pts = {"head": Vector((0, 0, hp.HEAD_Z)), "eyes": Vector((0, -0.20, hp.EYE_Z)), "nose": Vector(hp.NOSE)}
            out = {k: [] for k in (*pts, "hips")}
            if fl:
                out["flame"] = []
            r = lambda v: [round(c, 4) for c in v]
            for f in range(S.first, S.last + 1):
                sc.frame_set(f)
                M = rig.matrix_world
                H = M @ rig.pose.bones["head"].matrix @ rest
                for k, p in pts.items():
                    out[k].append(r(H @ p))
                out["hips"].append(r(M @ rig.pose.bones["hips"].head))
                if fl:
                    out["flame"].append(r(fl.matrix_world.translation))
            d = ROOT / "assets" / "09" / "track"
            d.mkdir(parents=True, exist_ok=True)
            (d / f"{sid}.json").write_text(json.dumps({"first": S.first, **out}, separators=(",", ":")), "utf-8")
            print(f"[film] track {sid} {S.last - S.first + 1} frames")
        except Exception:
            traceback.print_exc()
            print(f"[film] track {sid} FAILED")


if __name__ == "__main__":
    try:
        import bpy                                            # noqa: F401
    except ImportError:
        ids = sys.argv[1:] or ALL
        n = min(4, len(ids))
        ps = [subprocess.Popen([sys.executable, "tools/bl.py", "--label", "track09", "assets/09/tools/track.py", "--", *ids[k::n]], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace") for k in range(n)]
        bad = 0
        for p in ps:
            t = p.communicate()[0]
            print("\n".join(q for q in t.splitlines() if "track SH" in q or "Error" in q or "[hero]" in q))
            bad |= p.returncode
        sys.exit(bad)
    inside(sys.argv[1:])
