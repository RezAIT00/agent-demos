"""The timing is frozen since Gate A (22 Dec 2026). This compares today's shot table and sound cues with core/freeze.json.

  python tools/freeze.py              the whole film, two seconds, no Blender. validate.py asks the same for every shot it checks
  python tools/freeze.py --write      take today's timing as the new frozen one. Only with the orchestrator's word (contract section 3)

error    a shot begins or ends elsewhere, the beat grid, the lamps he taps or a hidden or announced light change moved, or a contract beat is off by more than one frame or gone
warning  another cue that existed at Gate A moved by more than one frame or is gone. New cues are welcome and are not mentioned
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [p for p in (str(ROOT), str(ROOT / "tools")) if p not in sys.path]
from core import defaults_info, shots, world             # noqa: E402

FILE, CUES = ROOT / "core" / "freeze.json", ROOT / "build" / "cues"
SLACK = 1.0
# contract sections 3 and 4: frame, shot, the cue that carries it
BEATS = [(97, "SH010", "reveal"), (200, "SH010", "steam_wipe"), (449, "SH010", "flake_lands"), (465, "SH010", "eyes_cross"), (561, "SH020", "sneeze"), (577, "SH020", "hat_snow_drop"), (641, "SH030", "lamp_lit"), (689, "SH030", "lamp_lit"), (737, "SH030", "lamp_lit"), (785, "SH030", "lamp_lit"),
         (1137, "SH050", "star_flicker"), (1201, "SH060", "star_dies"), (1409, "SH070", "ear_flick"), (1585, "SH080", "bough_crack"), (1601, "SH080", "cane_catch"),
         (1777, "SH090", "star_receives_flame"), (1801, "SH090", "forehead_glass"), (1825, "SH100", "star_ignites"), (2129, "SH110", "kicker"), (2161, "SH110", "snow_impact"),
         (2545, "SH130", "firework_burst"), (2593, "SH130", "firework_burst"), (2641, "SH130", "firework_burst"), (3169, "SH150B", "wink"), (3217, "SH160", "title_write"), (3265, "SH160", "title_done")]


def table():
    """What must not change in core/shots.py and core/world.py, as plain data."""
    return dict(film=dict(frames=world.FRAMES, fps=world.FPS, bar=world.BAR, beat=world.BEAT, tapped_lamps=[list(x) for x in world.TAPPED_LAMPS]),
                shots={s.id: [s.first, s.last] for s in shots.SHOTS}, light_events=[list(x) for x in shots.LIGHT_EVENTS])


def cues_of(sid):
    try:
        return [[round(c["frame"], 2), c["name"], c["module"]] for c in json.loads((CUES / f"{sid}.json").read_text("utf-8"))]
    except (OSError, ValueError):
        return None


def _pair(old, new):
    """Match the cues of one name in order of time: (frozen frame, frame now or None). With fewer than before, those with the nearest partner keep it."""
    new, out = sorted(new), {}
    for d, i, j in sorted((abs(a - b), i, j) for i, a in enumerate(old) for j, b in enumerate(new)):
        if i not in out and j not in out.values():
            out[i] = j
    return [(a, new[out[i]] if i in out else None) for i, a in enumerate(old)]


def problems(sids=None, now=None, cues=None):
    """[(shot, module, frame, level, text)]. now, cues: other data instead of today's files (for the self-test)."""
    was = json.loads(FILE.read_text("utf-8"))
    now, cues, P = now or table(), cues or cues_of, []
    for k, v in was["film"].items():
        if now["film"].get(k) != v:
            P.append((None, None, None, "error", f"core/world.py: {k} is {now['film'].get(k)}, frozen at Gate A as {v}"))
    if now["light_events"] != was["light_events"]:
        odd = [x for x in now["light_events"] + was["light_events"] if x not in now["light_events"] or x not in was["light_events"]]
        P.append((None, None, None, "error", f"core/shots.py: LIGHT_EVENTS differ from Gate A: {odd[:4]}"))
    for sid in sorted({*was["shots"], *now["shots"]}):
        a, b = was["shots"].get(sid), now["shots"].get(sid)
        if a != b and (not sids or sid in sids):
            P.append((sid, None, None, "error", f"the shot is {b and f'f{b[0]}-{b[1]}' or 'gone'}, frozen at Gate A as {a and f'f{a[0]}-{a[1]}' or 'not there'}"))
    for sid in sids or was["shots"]:
        mine = cues(sid)
        if mine is None or sid not in was["cues"]:
            continue
        beats = {(f, n) for f, s, n in BEATS if s == sid}
        for f, n in sorted(beats):
            near = min((c[0] for c in mine if c[1] == n), key=lambda x: abs(x - f), default=None)
            if near is None or abs(near - f) > SLACK:
                who = next((c[2] for c in was["cues"][sid] if c[1] == n), None)
                P.append((sid, who, f, "error", f"the beat on f{f} ({n}) " + ("has no cue any more" if near is None else f"is now on f{near:g}") + "; the timing is frozen, ask 00 before moving it"))
        moved = {}
        for name, mod in sorted({(c[1], c[2] or "") for c in was["cues"][sid]}):
            old = [c[0] for c in was["cues"][sid] if (c[1], c[2] or "") == (name, mod) and (c[0], name) not in beats]
            for a, b in _pair(old, [c[0] for c in mine if (c[1], c[2] or "") == (name, mod) and not any(name == n and abs(c[0] - f) <= SLACK for f, n in beats)]):
                if b is None or abs(a - b) > SLACK:
                    moved.setdefault(mod or None, []).append(f"{name} f{a:g} " + ("gone" if b is None else f"now f{b:g}"))
        for mod, xs in moved.items():
            P.append((sid, mod, None, "warning", f"{len(xs)} cue(s) differ from Gate A: {'; '.join(xs[:5])}{' ...' if len(xs) > 5 else ''}"))
    return P


def owner(mod):
    return defaults_info.OWNER.get(mod, 1)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--write", action="store_true", help="only with the orchestrator's word")
    a = ap.parse_args()
    if a.write:
        import time
        data = dict(written=time.strftime("%Y-%m-%d %H:%M"), **table(), cues={s.id: cues_of(s.id) or [] for s in shots.SHOTS})
        tmp = FILE.with_suffix(".tmp01")
        tmp.write_text(json.dumps(data).replace('"SH', '\n"SH'), "utf-8")
        tmp.replace(FILE)
        print(f"frozen: {len(data['shots'])} shots, {sum(map(len, data['cues'].values()))} cues -> core/freeze.json")
    P = problems()
    for sid, mod, f, level, text in P:
        print(f"{level.upper():8}{sid or 'film':8}{(mod or ''):10}{text}   (agent {owner(mod):02d})")
    bad = sum(p[3] == "error" for p in P)
    print(f"{'NOT AS FROZEN' if bad else 'TIMING AS FROZEN'}: {bad} errors, {len(P) - bad} warnings; {len(shots.SHOTS)} shots, {len(BEATS)} contract beats")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
