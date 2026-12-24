"""Cut the whole film from playblasts: all 3360 frames, shot ID and frame number burned in, current sound underneath, then check the finished file.

  python tools/animatic.py v1 --bg                    everything lit                   renders/playblast/animatic_v1.mp4   (an hour or more of GPU time)
  python tools/animatic.py v1 --lit none --bg         everything solid, no lights: minutes instead of an hour
  python tools/animatic.py v1 --lit SH010,SH060 --bg  these shots lit, the rest solid
  python tools/animatic.py v1 --step 2 --bg           every second frame rendered and held: half the time, sound and length stay right
  python tools/animatic.py v1 --only SH030,SH040      bring only these shots up to date, take the rest as they were in this animatic
  python tools/animatic.py v1 --only none             render nothing: cut again, for example because there is a new sound file
  python tools/animatic.py v1 --check                 render nothing, cut nothing: assemble all shots and say what is real, plain or broken

It can be stopped and started again: finished frames stay. The animatic keeps its own copy of its pictures (renders/playblast/frames/_animatic_v1), so that
work on a shot during the long render does not take frames away. A shot that cannot be rendered lit is taken solid, then from the last run of this
animatic, and only then becomes a red card; the film is always complete and always 3360 frames long.
Writes the movie, <name>.txt (state of every shot) next to it, review/sheets/<name>.jpg (six pictures of every shot) and review/sheets/<name>/SH###.jpg,
and the contract beats as single pictures in review/sheets/<name>/beats/ and together in beats.jpg. Sheets show only rendered frames under their true number; in the movie a held
frame says f0562 (0559).
"""
import argparse
import bisect
import json
import os
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import _jobs
import _film as F
import _video as V
import playblast as PB

OUT = F.ROOT / "renders" / "playblast"
SHEETS = F.ROOT / "review" / "sheets"
MODULES = ("camera", "light", "hero", "ensemble", "fx")
BEATS = (200, 449, 561, 577, 641, 689, 737, 785, 1201, 1409, 1601, 1761, 1777, 1801, 1817, 1825, 1889, 2161, 2545, 2593, 2641, 3073, 3217)      # contract beats: always rendered, whatever --step says
JOIN = range(3070, 3076)                                            # the match cut into the snow globe, six frames in a row


def wanted(sid, step):
    fr = F.shots.shot(sid).frames
    return sorted({*list(fr)[::step], *(f for f in (*BEATS, *JOIN) if f in fr)})


def options(a, look):
    """What playblast.shot_frames wants to know."""
    return argparse.Namespace(quality=a.quality, modules=None, rebuild=False, look=look, size="half", samples=a.samples, tag=None, fresh=False, label="animatic")


def keep(sid, folder, want, store, note):
    """Take the pictures of a shot into the animatic's own folder. Hard links cost no space, and stay when the playblast folder is emptied."""
    new = store / f"tmp_{sid}"
    shutil.rmtree(new, ignore_errors=True)
    new.mkdir(parents=True)
    n = 0
    for f in want:
        src, dst = folder / f"f_{f:04d}.jpg", new / f"f_{f:04d}.jpg"
        try:
            try:
                os.link(src, dst)
            except FileNotFoundError:
                continue
            except OSError:
                shutil.copy2(src, dst)
            n += 1
        except OSError:
            continue
    if n == len(want):
        (new / "note.json").write_text(json.dumps(note, indent=1), "utf-8")
        shutil.rmtree(store / sid, ignore_errors=True)
        os.replace(new, store / sid)
        return True
    shutil.rmtree(new, ignore_errors=True)
    return False


def describe(sid, rep):
    S = F.shots.shot(sid)
    st = {m: rep["modules"].get(m, {}).get("state", "missing") for m in MODULES}
    cast = dict(hero="CHR_marmalade" in S.asset_ids, ensemble=any(x.startswith(("CRD_", "CHR_")) and x != "CHR_marmalade" for x in S.asset_ids))      # nobody to act: no module needed
    used = rep.get("assets") or {}
    plain = [x for x in S.asset_ids if used.get(x, {}).get("source", "standin") == "standin"]
    rank = F._deps.QUALITIES.index
    low = [f"{k} ({v['source']})" for k, v in used.items() if v["source"].startswith("built:") and rank(v["source"][6:]) < rank(v["wanted"])]      # a preview where the shot wants the real thing
    return dict(real=[m for m in MODULES if st[m] == "ok"], broken={m: rep.get("broken", {}).get(m, "") for m in MODULES if st[m].startswith("BROKEN")},
                plain=[m for m in MODULES if st[m] != "ok" and not st[m].startswith("BROKEN") and (m not in cast or cast[m])], standins=len(plain), assets=len(S.asset_ids), low=low, deps=rep.get("deps"))


def refresh(sid, a, store):
    """Render what is missing of one shot and store it. Returns a problem or None."""
    S = F.shots.shot(sid)
    want = wanted(sid, a.step)
    trouble = []
    for look in (["lit"] if sid in a.lit else []) + ["solid"]:
        for _ in range(2):                                         # a second time if somebody emptied the folder between rendering and linking
            folder, _ext, err, rep = PB.shot_frames(sid, options(a, look), want)
            if err:
                trouble.append(f"{look}: {err}")
                break
            if keep(sid, folder, want, store, dict(describe(sid, rep), look=look, quality=a.quality or "table", step=a.step, frames=want, trouble=trouble, time=time.strftime("%d %b %H:%M"))):
                return "; ".join(trouble) or None
        if folder is None:                                         # not assembled: solid would not help
            break
    return "; ".join(trouble) or "the frames were taken away twice by somebody else's playblast"


def card(size, sid, why):
    from PIL import Image
    im = Image.new("RGB", size, (70, 0, 0))
    F.label(im, f"{sid} is missing", size[1] // 9, (size[0] // 12, size[1] // 3))
    words, lines = str(why or "never rendered").split(), [""]
    for w in words:
        if len(lines[-1]) + len(w) > 62:
            lines.append("")
        lines[-1] += w + " "
    for i, x in enumerate(lines[:4]):
        F.label(im, x, size[1] // 24, (size[0] // 12, round(size[1] * (0.52 + 0.07 * i))))
    return im


def sound(path, first=0.0, seconds=None):
    """Mono samples at 8 kHz."""
    import numpy as np
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{first:.6f}"] + (["-t", f"{seconds:.6f}"] if seconds else []) + ["-i", str(path), "-map", "0:a:0", "-ac", "1", "-ar", "8000", "-f", "f32le", "pipe:1"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, creationflags=V.LOW).stdout, "<f4")


def verify(mp4, plan, picture, snd):
    """Problems found in the finished file itself: length, pictures on both sides of every cut, sound present and in time."""
    import numpy as np
    from PIL import Image
    P, n = [], len(plan)
    info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-of", "json", str(mp4)], capture_output=True, text=True, creationflags=V.LOW).stdout or "{}")
    v = next((s for s in info.get("streams", []) if s["codec_type"] == "video"), None)
    a = next((s for s in info.get("streams", []) if s["codec_type"] == "audio"), None)
    if not v:
        return ["no picture in the file"], ""
    if int(v.get("nb_read_frames", 0)) != n or v["r_frame_rate"] != "24/1":
        P.append(f"{v.get('nb_read_frames')} frames at {v['r_frame_rate']}, not {n} at 24/1")
    pick = [i for i in range(n) if i in (0, n - 1) or plan[i][0] != plan[i - 1][0] or plan[i][0] != plan[min(n - 1, i + 1)][0]]
    got, worst = V.read_frames(mp4, pick, 480), 0.0
    for i in pick:
        if i not in got:
            P.append(f"f{plan[i][1]} cannot be read back")
            continue
        x = np.asarray(got[i], "f")
        y = np.asarray(picture(i).resize(got[i].size, Image.BOX), "f")
        d = float(np.abs(x - y).mean())
        worst = max(worst, d)
        if d > 6:
            P.append(f"the picture at f{plan[i][1]} ({plan[i][0]}) is not the one that belongs there (difference {d:.1f} of 255)")
    text = f"{v.get('nb_read_frames')} frames decoded, {len(pick)} pictures at the cuts compared, largest mean difference {worst:.1f} of 255"
    if snd:
        if not a:
            return P + ["no sound in the file"], text
        x, y = sound(mp4), sound(snd)[:round(n / 24 * 8000)]
        lags = []
        for t in range(0, int(min(len(x), len(y)) / 8000) - 8, 12):   # eight-second pieces, every twelve seconds
            p, q = x[t * 8000:(t + 8) * 8000], y[t * 8000:(t + 8) * 8000]
            if np.sqrt((q ** 2).mean()) < 1e-3:
                continue
            c = np.fft.irfft(np.fft.rfft(p, 131072) * np.conj(np.fft.rfft(q, 131072)))
            k = int(c.argmax())
            lags.append((k if k < 65536 else k - 131072) / 8)
        if not lags:
            P.append("the sound is silent")
        elif max(map(abs, lags)) > 10:
            P.append(f"the sound is not in time with {F.rel(snd)}: off by {min(lags):.0f} to {max(lags):.0f} ms")
        else:
            text += f"; sound compared in {len(lags)} places, off by at most {max(map(abs, lags)):.1f} ms"
        if len(y) / 8000 < n / 24 - 0.05:
            text += f"; NOTE the sound file ends at {len(y) / 8000:.1f} s, the film at {n / 24:.1f} s"
    return P, text


def state_line(sid, note, late):
    if not note:
        return f"{sid:<7} MISSING"
    x = f"{sid:<7} {note['look']:<6}" + (f"every {note['step']}. frame  " if note["step"] > 1 else "") + f"own: {', '.join(note['real']) or 'nothing':<38}"
    x += f" plain: {', '.join(note['plain']) or 'nothing':<38} assets still stand-ins: {note['standins']:>2} of {note['assets']:<3} rendered {note['time']}"
    for m, why in note["broken"].items():
        x += f"\n        BROKEN {m}.py: {why}"
    for why in note.get("trouble", []):
        x += f"\n        {why}"
    return x + (f"\n        changed since then: {late}" if late else "")


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("name", help="v1 gives animatic_v1.mp4")
    ap.add_argument("--lit", default="all", help="shots to render lit: all, none, SH010,SH060 or SH010-SH050; the others are solid")
    ap.add_argument("--only", default="all", help="shots to bring up to date: all, none, or a list")
    ap.add_argument("--step", type=int, default=1, help="render every Nth frame and hold it")
    ap.add_argument("--samples", type=int, default=8)
    ap.add_argument("--quality", choices=F._deps.QUALITIES)
    ap.add_argument("--rebuild", action="store_true", help="first rebuild assets whose source changed")
    ap.add_argument("--audio", metavar="FILE", help="another sound file")
    ap.add_argument("--no-audio", action="store_true")
    ap.add_argument("--jobs", type=int, default=F.q.POOLS["gpu"], help="shots rendered side by side; with bl.py --first animatic take half of the GPU slots, so that the others keep the rest")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    from PIL import Image
    ids = list(F.shots.IDS)
    a.lit = [] if a.lit == "none" else F.parse_shots(a.lit)
    todo = [] if a.only == "none" else F.parse_shots(a.only)
    name = "animatic_" + a.name
    store = OUT / "frames" / f"_{name}"
    t0 = time.time()

    # every shot file first: whatever is broken shows in the first minutes, not after an hour of rendering
    problems, notes = {}, {}
    with ThreadPoolExecutor(2) as pool:
        for sid, (ok, _b, rep) in zip(todo, pool.map(lambda s: F.assemble(s, a.quality, None, False, a.rebuild), todo)):
            if ok:
                notes[sid] = dict(describe(sid, rep), look="lit" if sid in a.lit else "solid", step=a.step, time="-")
            else:
                problems[sid] = f"the shot cannot be assembled: {rep.get('reason')}"
    if todo:
        F.say(f"[animatic] {len(notes)} of {len(todo)} shot files are ready after {F.q.hms(time.time() - t0)}")
    if a.check:
        for sid in todo:
            F.say(state_line(sid, notes.get(sid), "") + (f"\n        {problems[sid]}" if sid in problems else ""))
        return 1 if problems else 0

    with F.file_lock(name, f"making {name}"):
        store.mkdir(parents=True, exist_ok=True)
        done, total, t1 = 0, sum(len(wanted(s, a.step)) for s in todo if s not in problems), time.time()
        go = [s for s in todo if s not in problems]
        with ThreadPoolExecutor(max(1, a.jobs)) as pool:            # several shots side by side; the queue still lets everybody else in first
            jobs = {pool.submit(refresh, sid, a, store): sid for sid in sorted(go, key=lambda s: -len(F.shots.shot(s).frames))}
            for j in as_completed(jobs):
                sid = jobs[j]
                try:
                    err = j.result()
                except Exception as e:                               # one shot must not take the film with it
                    err = f"{type(e).__name__}: {e}"
                if err:
                    problems[sid] = err
                done += len(wanted(sid, a.step))
                t = time.time() - t1
                F.say(f"[animatic] {sid} {'has a PROBLEM' if err else 'done'}; {done} of {total} frames after {F.q.hms(t)}" + (f", about {F.q.hms(t / done * (total - done))} to go" if done < total else ""))

        # the cut
        plan, info = [], {}
        for sid in ids:                                                # frames of another quality from an earlier run must not slip in
            is_q = (F._deps.read(store / sid / "note.json") or {}).get("quality", "table")
            if (store / sid / "note.json").exists() and is_q != (a.quality or "table"):
                problems.setdefault(sid, f"its frames were made in quality '{is_q}', not '{a.quality or 'table'}'; run: animatic.py {a.name} --only {sid}")
        for sid in ids:
            S = F.shots.shot(sid)
            info[sid] = F._deps.read(store / sid / "note.json")
            made = info[sid] and (info[sid].get("frames") or list(S.frames)[::info[sid]["step"]]) or list(S.frames)
            plan += [(sid, f, store / sid / f"f_{made[bisect.bisect_right(made, f) - 1]:04d}.jpg") for f in S.frames]      # the last one rendered is held
        if [f for _, f, _ in plan] != list(range(1, 3361)):
            raise SystemExit("the shot list does not cover frames 1 to 3360 exactly once")
        have = next((p for _, _, p in plan if p.exists()), None)
        size = Image.open(have).size if have else (960, 402)
        cards = {}

        def raw(i):
            sid, _, p = plan[i]
            if info[sid] and p.exists():
                im = Image.open(p).convert("RGB")
                return im if im.size == size else im.resize(size, Image.LANCZOS)
            if sid not in cards:
                cards[sid] = card(size, sid, problems.get(sid))
            return cards[sid].copy()

        def picture(i):
            return PB.burn(raw(i), plan[i][0], plan[i][1], PB.true_frame(plan[i][2], plan[i][1]) if info[plan[i][0]] else None)
        snd = None if a.no_audio else (F.ROOT / a.audio if a.audio else V.audio_file())
        mp4 = OUT / f"{name}.mp4"
        t1 = time.time()
        err = V.write_mp4((picture(i) for i in range(len(plan))), size, mp4, first=1, count=len(plan), audio=snd or False)
        if err:
            F.say(f"FAILED: movie not written: {err}")
            return 1
        F.say(f"[animatic] cut {len(plan)} frames in {F.q.hms(time.time() - t1)}")
        P, text = verify(mp4, plan, picture, snd)

        pics, labels = [], []
        for sid in ids:
            S = F.shots.shot(sid)
            real = [i for i in range(S.first - 1, S.last) if not info[sid] or PB.true_frame(plan[i][2], i + 1) == i + 1]      # only frames that were rendered, never held ones
            six = PB.spread(real, 6)
            six += six[-1:] * (6 - len(six))
            pics += [raw(i) for i in six]
            labels += [f"{sid} f{i + 1}" for i in six]
            many = PB.spread(real, 24)
            F.save_picture(F.grid([raw(i) for i in many], [f"{sid} f{i + 1}" for i in many], cols=4), SHEETS / name / f"{sid}.jpg")
        beats = [f for f in BEATS if not info[plan[f - 1][0]] or PB.true_frame(plan[f - 1][2], f) == f]
        for f in beats:
            F.save_picture(raw(f - 1), SHEETS / name / "beats" / f"f{f:04d}.jpg")
        if beats:
            F.save_picture(F.grid([raw(f - 1) for f in beats], [f"{plan[f - 1][0]} f{f}" for f in beats], cols=4), SHEETS / name / "beats.jpg")
        F.save_picture(F.grid([raw(f - 1) for f in JOIN], [f"{plan[f - 1][0]} f{f}" for f in JOIN], cols=3), SHEETS / name / f"join_f{JOIN[0]}-{JOIN[-1]}.jpg")
        for sid in ids:
            if info[sid] and (info[sid].get("low") or info[sid]["standins"] or info[sid]["plain"]):
                problems.setdefault(sid, "not the real thing: " + ", ".join([*info[sid].get("low", []), *([f"{info[sid]['standins']} stand-ins"] if info[sid]["standins"] else []), *(f"module {m} is plain" for m in info[sid]["plain"])]))
        if len(beats) < len(BEATS):
            problems.setdefault("beats", f"contract beats not rendered: {', '.join(f'f{f}' for f in BEATS if f not in beats)}")
        sheet = F.save_picture(F.grid(pics, labels, cols=6), SHEETS / f"{name}.jpg")

    late = {}
    for sid in ids:
        if info[sid]:
            late[sid] = ", ".join(F._deps.changed(dict(deps=info[sid]["deps"]))[:5])
    lines = [state_line(sid, info[sid], late.get(sid)) + (f"\n        PROBLEM {problems[sid]}" if sid in problems else "") for sid in ids]
    lines += [f"PROBLEM {problems['beats']}"] if "beats" in problems else []
    lines += ["", f"{len(plan)} frames = {len(plan) / 24:.2f} s; sound: {F.rel(snd) if snd else 'none yet' if not a.no_audio else 'left out'}", text] + [f"FILE {p}" for p in P]
    (OUT / f"{name}.txt").write_text("\n".join(lines) + "\n", "utf-8")
    for x in lines:
        F.say(x)
    F.show_paths(mp4, sheet, OUT / f"{name}.txt")
    gone = [s for s in ids if not info[s]]
    F.say(f"{'FAILED' if P or gone else 'VERIFIED'}: {name}.mp4, {mp4.stat().st_size / 1048576:.1f} MB, {len(P)} problems in the file, {len(gone)} shots missing, "
          f"{len(problems)} shots with trouble, {F.q.hms(time.time() - t0)} in all")
    return 1 if P or gone or problems else 0


if __name__ == "__main__":
    F.friendly(main)
