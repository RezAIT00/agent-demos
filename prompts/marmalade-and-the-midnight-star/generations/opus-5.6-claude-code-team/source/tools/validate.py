"""Find what is broken before somebody else does. Ends with code 1 if there are errors (also when a shot could not be checked), 3 if shots were left out,
0 if everything was checked and there are only warnings or nothing.

  python tools/validate.py --mine 05           everything agent 05 owns: assets, and shots with their modules. Do this before you say you are done
  python tools/validate.py --anim SH030        motion only, no pictures: sliding, sinking and hovering feet, frozen characters, camera jerk. Seconds
  python tools/validate.py --anim SH030 --mine 09 --modules hero     only the findings of 09, with only the hero module (defaults for the rest)
  python tools/validate.py --shot SH030        one shot, every frame
  python tools/validate.py --shot SH030 --step 4     quicker; feet and camera smoothness are only checked with every frame
  python tools/validate.py --asset PRP_star    one or more assets
  python tools/validate.py --film --bg         all shots and all assets
  python tools/validate.py --film --final      the same, and stand-ins, default modules and missing pictures count as errors

Checks: missing and out-of-date files, broken modules, default or missing materials, names, impossible transforms, skeleton, face shapes, controls,
planted feet that slide more than 1 cm, go below the ground or hover, characters in the picture who hold every bone still for more than 12 frames, characters inside each other, camera within 10 cm of something or inside it, camera
jumps, main subject outside the frame or covered, blank or pink pictures, brightness jumps without a light cue (both from the latest lit playblast),
light collections that include and exclude at once, sound cues outside their shot, and the budgets of contract section 11.
If something is meant to be like that, say so in the shot module: core/allow.py. Results are also written to build/validate/.
"""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import _jobs
import _film as F
import freeze
from core import defaults_info

OUT = F.ROOT / "build" / "validate"


def item(check, text, owner=1, shot=None, frame=None, last=None, level="error"):
    return dict(check=check, text=text, owner=owner, shot=shot, frame=frame, last=last, level=level)


def timing(sids):
    """What has moved since Gate A (tools/freeze.py)."""
    return [item("frozen", text, freeze.owner(mod), sid, f, level=level) for sid, mod, f, level, text in freeze.problems(sids)]


# ------------------------------------------------------------------ pictures of the latest playblast
def pictures(s, allow, final):
    import glob
    import numpy as np
    from PIL import Image
    P = []
    dirs = [Path(d) for d in glob.glob(str(F.ROOT / "renders" / "playblast" / "frames" / f"{s.id}_lit*"))]
    dirs = [d for d in dirs if any(d.glob("f_*.jpg"))]
    if not dirs:
        return [item("picture", f"no lit playblast yet, so no pictures were checked (python tools/playblast.py {s.id} --bg)", 1, s.id, level="error" if final else "warning")]
    d = max(dirs, key=lambda x: max(q.stat().st_mtime for q in x.glob("f_*.jpg")))
    lum, blank, pink = {}, [], []
    for q in sorted(d.glob("f_*.jpg")):
        f = int(q.stem[2:])
        try:
            im = np.asarray(Image.open(q).convert("RGB").resize((240, 100)), "f")
        except OSError:
            P.append(item("picture", f"{q.name} cannot be read", 1, s.id, f))
            continue
        y = im @ np.array([0.2126, 0.7152, 0.0722], "f")
        lum[f] = float(y.mean())
        if y.std() < 1.0 and not (s.id == "SH160" and f >= 3337):
            blank.append(f)
        r, g, b = im[..., 0], im[..., 1], im[..., 2]
        if ((r > 200) & (b > 200) & (g < 60)).mean() > 0.003:
            pink.append(f)
    if blank:
        P.append(item("picture", f"{len(blank)} blank pictures", 8, s.id, blank[0], blank[-1]))
    if pink:
        P.append(item("picture", f"{len(pink)} pictures with the pink of a missing texture", 2, s.id, pink[0], pink[-1]))
    fs = sorted(lum)
    diff = {b: lum[b] - lum[a] for a, b in zip(fs, fs[1:]) if b - a == 1}
    for f, v in diff.items():
        near = sorted(abs(diff[g]) for g in range(f - 8, f + 9) if g in diff and g != f)
        med = near[len(near) // 2] if near else 0
        cue = any(a <= f <= b for a, b, _ in F.shots.LIGHT_EVENTS) or any(x["check"] == "luminance" and x["first"] <= f <= x["last"] for x in allow)
        if abs(v) > 5 * med + 5 and not cue:
            P.append(item("luminance", f"brightness jumps from {lum[f - 1]:.0f} to {lum[f]:.0f} (of 255) without a light cue", 8, s.id, f))
    return P


# ------------------------------------------------------------------ one shot
def check_anim(sid, modules):
    """Skeletons, feet and the camera, without looking at meshes, materials or pictures."""
    ok, blend, rep = F.assemble(sid, None, modules)
    if not ok:
        return [item("assemble", f"the shot cannot be assembled: {rep.get('reason')}", 1, sid)]
    P = [item("module", f"shots/{F.shots.shot(sid).folder}/{m}.py is broken: {rep['broken'].get(m, '')}", defaults_info.OWNER[m], sid) for m, st in rep["modules"].items() if st["state"].startswith("BROKEN")]
    OUT.mkdir(parents=True, exist_ok=True)
    res = OUT / f"tmp_anim_{sid}_{F.os.getpid()}.json"
    r = F.q.run_blender("tools/_bl_validate.py", [res, 1, "anim"], blend=blend, label=f"anim-{sid}")
    if not r.ok or not res.exists():
        P.append(item("validate", f"the check itself failed: {r.reason}", 1, sid))
    else:
        P += json.loads(res.read_text("utf-8"))["problems"]
    res.unlink(missing_ok=True)
    if not modules:                                               # a file without all modules writes no cues
        P += timing([sid])
    mine = [m for m, st in rep["modules"].items() if st["state"] == "ok"]
    F.say(f"{sid}: modules {', '.join(mine) or 'none'}; plain default for {', '.join(m for m in rep['modules'] if m not in mine) or 'none'}")
    return P


def check_shot(sid, step, final):
    s = F.shots.shot(sid)
    test = sid.startswith("TST")
    ok, blend, rep = F.assemble(sid)
    if not ok:
        return [item("assemble", f"the shot cannot be assembled: {rep.get('reason')}", 1, sid)]
    P = []
    soft = "error" if final else "warning"
    for m, st in rep["modules"].items():
        if st["state"].startswith("BROKEN"):
            P.append(item("module", f"shots/{s.folder}/{m}.py is broken: {rep['broken'].get(m, '')}", defaults_info.OWNER[m], sid))
        elif st["state"] != "ok" and not test:
            P.append(item("module", f"shots/{s.folder}/{m}.py: {st['state']}", defaults_info.OWNER[m], sid, level=soft))
    if rep.get("grade", "").startswith("BROKEN"):
        P.append(item("module", f"lib/grade.py: {rep['grade']}", 2, sid))
    if not test:
        for aid in rep.get("standins", []):
            P.append(item("standin", f"{aid} is still a stand-in", F.registry.get(aid).owner, sid, level=soft))
    if final:
        for aid, v in rep["assets"].items():
            if v["source"].startswith("built:") and v["source"][6:] != v.get("wanted"):
                P.append(item("quality", f"{aid} is used in {v['source'][6:]} quality, the shot wants {v.get('wanted')}: python tools/build.py {aid}", F.registry.get(aid).owner, sid))
    for aid, q, why in F.stale_assets(s):
        P.append(item("stale", f"{aid} {q or ''} {why}: python tools/build.py {aid}", F.registry.get(aid).owner, sid, level=soft))
    OUT.mkdir(parents=True, exist_ok=True)
    res = OUT / f"tmp_{sid}_{F.os.getpid()}.json"
    r = F.q.run_blender("tools/_bl_validate.py", [res, step], blend=blend, label=f"validate-{sid}")
    allow = []
    if not r.ok or not res.exists():
        P.append(item("validate", f"the check itself failed: {r.reason}", 1, sid))
    else:
        info = json.loads(res.read_text("utf-8"))
        P += info["problems"]
        allow = info["allow"]
        if r.peak_mb > 12288:
            P.append(item("budget", f"Blender needed {r.peak_mb / 1024:.1f} GB of memory, the limit is 12 GB", 1, sid))
    res.unlink(missing_ok=True)
    P += pictures(s, allow, final)
    if not test:
        P += timing([sid])
    cue = F.ROOT / "build" / "cues" / f"{sid}.json"
    if cue.exists():
        for c in json.loads(cue.read_text("utf-8")):
            if not s.first <= c["frame"] <= s.last:
                P.append(item("cue", f"sound cue '{c['name']}' lies outside the shot", defaults_info.OWNER.get(c.get("module"), 1), sid, int(c["frame"])))
    try:
        sec = json.loads((F.ROOT / "renders" / "final" / "profile.json").read_text("utf-8"))[sid]["seconds"]
        if sec > 25:
            P.append(item("budget", f"renders at {sec:.1f} s per frame at final settings, the limit is 25 s", 1, sid))
    except (OSError, ValueError, KeyError):
        pass
    return P


# ------------------------------------------------------------------ assets
def check_assets(ids, final):
    P, files = [], []
    for aid in ids:
        a = F.registry.get(aid)
        if a.source() is None:
            if final:
                P.append(item("standin", f"{aid}: no module in assets/{a.owner:02d}/", a.owner))
            continue
        for q in F._deps.qualities_of(aid):
            st, why = F.asset_state(aid, q)
            if st == "missing":
                P.append(item("missing_file", f"{aid} {q} was never built: python tools/build.py {aid} --quality {q}", a.owner, level="error" if final or q == "proxy" else "warning"))
                continue
            if st == "stale":
                ch = F._deps.changed(F._deps.read(f"{F._deps.ASSETS / f'{aid}__{q}.blend'}.json"))
                shared = ch and all(x.startswith(("lib/", "core/")) or x in F._deps.WORLD_DATA and a.owner != 6 for x in ch)     # somebody else's change: rebuild when it suits you
                P.append(item("stale", f"{aid} {q} {why}", a.owner, level="warning" if shared and not final else "error"))
            files.append(str(F._deps.ASSETS / f"{aid}__{q}.blend"))
    for i in range(0, len(files), 24):
        OUT.mkdir(parents=True, exist_ok=True)
        res = OUT / f"tmp_assets_{i}_{F.os.getpid()}.json"
        r = F.q.run_blender("tools/_bl_validate_asset.py", [res] + files[i:i + 24], label="validate-assets")
        if not r.ok or not res.exists():
            P.append(item("validate", f"the check itself failed: {r.reason}", 1))
        else:
            P += json.loads(res.read_text("utf-8"))["problems"]
        res.unlink(missing_ok=True)
    return P


def fold(err):
    """The same mistake of the same character in one shot is one line, and a crowd with the same mistake is one line too. Everything is in the .json."""
    who, res = {}, []
    for p in err:
        aid = p["text"].split()[0] if p["check"] in ("foot_slide", "foot_below", "foot_float", "frozen", "overlap") else p["text"]
        who.setdefault((p["shot"], p["owner"], p["check"], aid), []).append(p)
    crowd = {}
    for (shot, owner, check, aid), ps in who.items():
        crowd.setdefault((shot, owner, check, "" if aid != ps[0]["text"] else aid), []).append((aid, ps))
    for group in crowd.values():
        n = 5 if len(group) > 7 else len(group)
        for aid, ps in group[:n]:
            more = [str(p["frame"]) for p in ps[1:]]
            res.append(dict(ps[0], text=ps[0]["text"] + (f"; {len(more)} more times, from f{', f'.join(more[:6])}{' ...' if len(more) > 6 else ''}" if more else "")))
        if group[n:]:
            res.append(dict(group[n][1][0], last=None, text=f"the same for {len(group) - n} more: {', '.join(a for a, _ in group[n:])}"))
    return res


def only_of(P, nn):
    """The findings of one agent, and whatever kept a shot from being checked at all: that is 01's to repair, but without it `CLEAN` would be said of shots nobody has looked at (23 Dec)."""
    return [p for p in P if p["owner"] == nn or p["check"] in ("assemble", "validate") and p["level"] == "error"]


def show(P, title, unseen=0, seen=0):
    """unseen, seen: how many shots were left out because they are out of date, and how many were checked."""
    if title == "film":                                            # one line per owner instead of one per shot
        for p in P:
            if p["check"] in ("standin", "module") and p["level"] != "error":
                p["shot"] = "film"
    P.sort(key=lambda p: (p["level"] != "error", p["owner"], p["shot"] or "", p["frame"] or 0))
    err = [p for p in P if p["level"] == "error"]
    warn = [p for p in P if p["level"] != "error"]

    def line(p):
        fr = ""
        if p.get("frame"):
            fr = f" f{p['frame']}" + (f"-{p['last']}" if p.get("last") and p["last"] != p["frame"] else "")
        return f"{p['level'].upper():<8}{p['owner']:02d}  {(p['shot'] or '-') + fr:<20} {p['check']:<12} {p['text']}"
    lines, groups = [], {}
    for i, p in enumerate(warn):                                   # stand-ins and default modules would drown everything else
        groups.setdefault((p["check"], p["owner"], p["shot"]) if p["check"] in ("standin", "module", "stale") else i, []).append(p)
    for ps in groups.values():
        if len(ps) > 2 or title == "film" and ps[0]["check"] in ("standin", "module"):
            names = list(dict.fromkeys(p["text"].split(" is still")[0].split(":")[0].replace("shots/", "") for p in ps))
            if ps[0]["check"] == "stale":
                lines.append(line(dict(ps[0], text=f"{len(ps)} built files are older than a shared file ({ps[0]['text'].split('changed: ')[-1]}): python tools/build.py --mine {ps[0]['owner']:02d}")))
                continue
            what = "still stand-ins" if ps[0]["check"] == "standin" else "still the plain default"
            lines.append(line(dict(ps[0], text=f"{len(names)} {what}: {', '.join(names[:8])}{' ...' if len(names) > 8 else ''}")))
        else:
            lines += [line(p) for p in ps]
    lines += [line(p) for p in fold(err)]                          # last, where a terminal and wait.py show them
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{title}.json").write_text(json.dumps(P, indent=1), "utf-8")
    (OUT / f"{title}.txt").write_text("\n".join(lines) + "\n", "utf-8")
    if len(lines) > 200:
        F.say(f"{len(lines) - 200} more in build/validate/{title}.txt ...")
    for x in lines[-200:]:
        F.say(x)
    if unseen and seen and not err:                                # the same with some of them
        F.say(f"PARTLY CHECKED: {title}: {seen} of {seen + unseen} shots, no errors in those, {len(warn)} warnings; {unseen} are out of date and were not looked at   (build/validate/{title}.txt)")
        return 3
    if unseen and not err:                                         # 09, 22 Dec: "CLEAN" after 0 of 9 shots
        F.say(f"NOT CHECKED: {title}: no shot was looked at, {unseen} are out of date; the assets have no errors, {len(warn)} warnings. This says nothing about your shots   (build/validate/{title}.txt)")
        return 3
    F.say(f"{'FAILED' if err else 'CLEAN'}: {title}: {len(err)} errors, {len(warn)} warnings   (build/validate/{title}.txt)")
    return 1 if err else 0


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group()
    ap.add_argument("--mine", metavar="NN", help="everything of this agent; together with --anim or --shot: only the findings of this agent")
    g.add_argument("--shot", metavar="SH###")
    g.add_argument("--anim", metavar="SH###", help="motion only: SH030, SH010-SH050, all")
    g.add_argument("--asset", metavar="ID", nargs="+")
    g.add_argument("--film", action="store_true")
    ap.add_argument("--all-shots", action="store_true", help="with --mine: also the shots that are out of date; each of them is assembled again for it")
    ap.add_argument("--final", action="store_true", help="nothing may be missing any more")
    ap.add_argument("--modules", type=F.modules_arg, help="with --anim: only these shot modules, plain defaults for the rest")
    ap.add_argument("--step", type=int, default=1, help="check every Nth frame")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    if not (a.mine or a.shot or a.anim or a.asset or a.film):
        ap.error("say what to check: --anim SH030, --shot SH030, --mine 05, --asset PRP_star or --film")
    P, sids, aids, late = [], [], [], []
    if a.mine:
        F.q.i_am(int(a.mine), sure=False)
    if a.anim:
        ids = F.parse_shots(a.anim)
        title = "anim_" + (ids[0] if len(ids) == 1 else f"{ids[0]}-{ids[-1]}")
        with ThreadPoolExecutor(2) as pool:
            for ps in pool.map(lambda s: check_anim(s, a.modules), ids):
                P += ps
        if a.mine:
            title += f"_{int(a.mine):02d}"
            P = only_of(P, int(a.mine))
        return show(P, title)
    if a.shot:
        sids = F.parse_shots(a.shot)
        title = sids[0] if len(sids) == 1 else f"{sids[0]}-{sids[-1]}"
    elif a.asset:
        aids = [F.registry.get(x).id for x in a.asset]
        title = aids[0]
    elif a.film:
        sids, aids, title = list(F.shots.IDS), [x for x in F.registry.ASSETS if not x.startswith("PRP_test")], "film"
    else:
        nn = int(a.mine)
        title = f"mine_{nn:02d}"
        aids = [x.id for x in F.registry.by_owner(nn)]
        mods = [m for m, o in defaults_info.OWNER.items() if o == nn]
        sids = [s for s in F.shots.IDS if any((F.ROOT / "shots" / F.shots.shot(s).folder / f"{m}.py").exists() for m in mods)]
        late = [] if a.all_shots or a.final or nn == 1 else [s for s in sids if F.shot_state(s)[0] != "ok"]
        if late:                                                     # after a change of the grade that is all of them: nobody asked for seventeen assemblies
            sids = [s for s in sids if s not in late]
            F.say(f"[film] not looked at, because something newer has overtaken them: {', '.join(late)}. Check the ones you are working on: python tools/validate.py --shot {late[0]} --mine {nn:02d}   (all: --all-shots)")
            P.append(item("stale", f"{len(late)} shots are out of date and were not checked: {', '.join(late)}", nn, level="warning"))
        if nn == 1:
            sids = ["TST001"]
    if aids:
        P += check_assets(aids, a.final)
    with ThreadPoolExecutor(2) as pool:                            # one build slot stays free for others
        for ps in pool.map(lambda s: check_shot(s, a.step, a.final), sids):
            P += ps
    if a.mine:
        P = only_of(P, int(a.mine))
        F.say(f"checked {len(aids)} assets and {len(sids)} shots" + (f", NOT CHECKED: {len(late)} shots" if not a.shot and late else "") + f"; only findings of agent {int(a.mine):02d} are shown")
    return show(P, title, len(late), len(sids))


if __name__ == "__main__":
    F.friendly(main)
