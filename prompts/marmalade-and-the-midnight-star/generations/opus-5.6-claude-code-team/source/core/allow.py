"""Tell the validator that something it would report is on purpose. Call it from the shot module that causes it.

    from core import allow
    allow.add("camera_near", 210, 222, "steam and snow wipe the lens")
    allow.add("foot_slide", 830, 1008, "skating", who="CHR_marmalade")
Checks: foot_slide, foot_below, foot_float, frozen, overlap, camera_near, camera_jerk, subject, luminance. A reason is required.
"""
import json

import bpy

CHECKS = ("foot_slide", "foot_below", "foot_float", "frozen", "overlap", "camera_near", "camera_jerk", "subject", "luminance")


def add(check, first, last, reason, who=None):
    if check not in CHECKS:
        raise ValueError(f"unknown check '{check}', use one of {', '.join(CHECKS)}")
    if not reason:
        raise ValueError("say why")
    sc = bpy.context.scene
    data = json.loads(sc.get("film_allow", "[]"))
    data.append(dict(check=check, first=int(first), last=int(last), reason=reason, who=who))
    sc["film_allow"] = json.dumps(data)


def load(scene):
    return json.loads(scene.get("film_allow", "[]"))


def allowed(data, check, frame, who=None):
    return any(a["check"] == check and a["first"] <= frame <= a["last"] and (a["who"] is None or who is None or a["who"] in (who if isinstance(who, (tuple, list)) else (who,)))
               for a in data)
