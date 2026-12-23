"""Which flight a rendered layer belongs to. renders/<x>/stamps.json holds one fingerprint per layer and film frame, so a layer from an older flight is rendered again instead of being skipped (22 Dec: an old cloud layer under a new camera)."""
import os, json, hashlib


KEYS = dict(cam=0, wedges=0, scene_frame=0, rate=1., shutter=.5, night=0., gap=0., core_pos=0, core_scale=1., core_power=1., sun_az=0, sun_el=0, sun=0, sky=0, cloud_drop=0.)      # what the render sees; white, exposure and haze are added in grade.py


def sig(e):
    r = lambda v: [r(x) for x in v] if isinstance(v, (list, tuple)) else round(float(v or 0), 3) + 0.
    return hashlib.md5(json.dumps([r(e.get(k, d)) for k, d in KEYS.items()]).encode()).hexdigest()[:12]


def load(d):
    try: return json.load(open(os.path.join(d, "stamps.json")))
    except (OSError, ValueError): return {}


def fresh(d, layer, e, S=None): return (S if S is not None else load(d)).get(f"{layer}_{e['f']:04d}") == sig(e)


def put(d, layer, e):
    S = load(d); S[f"{layer}_{e['f']:04d}"] = sig(e); p = os.path.join(d, "stamps.json"); json.dump(S, open(p + ".t", "w")); os.replace(p + ".t", p)
