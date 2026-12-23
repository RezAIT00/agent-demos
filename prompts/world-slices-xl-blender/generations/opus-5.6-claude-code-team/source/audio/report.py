"""python audio/report.py  picks.py + measures + pages -> SOURCES.md, credits.json (first picks + music), stills/picks_*.png (spectrograms)"""
import os, json, glob, numpy as np, concurrent.futures as cf
from picks import PICKS
from measure import load, one, H
R = lambda n: json.load(open(os.path.join(H, n), encoding="utf-8")) if os.path.exists(os.path.join(H, n)) else {}
M, P = R("measures.json"), R("pages.json"); T = {str(c["id"]): c for d in (R("candidates.json"), R("candidates_by.json"), R("candidates_more.json")) for v in d.values() for c in v}; Z = {c["id"]: c for c in R("rez_candidates.json")}
F = {os.path.basename(p).rsplit(".", 1)[0]: p for p in glob.glob(os.path.join(H, "downloads", "*", "*", "*.*")) if p.endswith((".mp3", ".ogg"))}
LIC = {"publicdomain/zero/1.0": "CC0 1.0", "licenses/by/3.0": "CC BY 3.0", "licenses/by/4.0": "CC BY 4.0"}
def info(i):
    if i.startswith("rz:"): c = Z[i[3:]]; return dict(id=i, file=F.get(i[3:]), title=c["title"], author=c["author"], link=c["link"], licence="CC0 1.0", ok=True, text="", synth=[])
    c = T.get(i, {}); p = P.get(i); l = [LIC.get(x, x) for x in (p or {}).get("licence", [])]; return dict(id=i, file=F.get(i), title=c.get("title", "?"), author=c.get("author", "?"), link=c.get("link"), licence="/".join(l) or "NOT CHECKED", ok=bool(p) and all(x in LIC.values() for x in l) and bool(l), text=(p or {}).get("text", ""), synth=(p or {}).get("synth", []))
def panel(x):
    from scipy import signal
    k, f = x; s = load(f, 48000, 30).mean(1); q, t, S = signal.spectrogram(s, 48000, nperseg=2048, noverlap=1024); e = np.geomspace(30, 20000, 97); B = np.array([S[(q >= a) & (q < b)].mean(0) if ((q >= a) & (q < b)).any() else S[np.argmin(abs(q - a))] for a, b in zip(e[:-1], e[1:])]); return k, t, 10 * np.log10(B + 1e-12)
if __name__ == "__main__":
    rows = [(k, w, [info(i) for i in s.split()], n) for k, w, s, n in PICKS]; bad = [(k, c["id"], c["title"], c["licence"], "no file" if not c["file"] else "") for k, _, cs, _ in rows for c in cs if not c["ok"] or not c["file"]]; print("PROBLEMS", bad)
    L = ["# Sound sources (CP1 candidates, first line of each group = my pick)", "", "Numbers: seconds measured (first 55 s of long clips), LUFS, peak dBFS, noise floor dBFS, share of energy under 250 Hz. Licence read from the clip's own page.", ""]
    for k, w, cs, n in rows:
        L.append(f"**{k}** ({w}){': ' + n if n else ''}")
        for j, c in enumerate(cs):
            m = M.get(os.path.relpath(c["file"], H).replace("\\", "/"), {}) if c["file"] else {}; L.append(f"- {'PICK ' if not j else ''}[{c['title']}]({c['link']}) by {c['author']}, {c['licence']}" + (f" | {m['dur']} s, {m['lufs']} LUFS, peak {m['peak']}, floor {m['floor']}, low {m['low']:.0%}" if m else " | not downloaded"))
        L.append("")
    mu = R("music_candidates.json"); L += ["## Music", ""] + [f"- [{r['title']}]({r['link']}) by {r['author']}, {r['licence']}" for r in mu]
    open(os.path.join(H, "SOURCES.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    json.dump([dict(sound=k, title=cs[0]["title"], author=cs[0]["author"], licence=cs[0]["licence"], link=cs[0]["link"], file=os.path.relpath(cs[0]["file"], H).replace("\\", "/") if cs[0]["file"] else None, status="planned, not mixed yet") for k, _, cs, _ in rows], open(os.path.join(H, "credits.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt; os.makedirs(os.path.join(H, "stills"), exist_ok=True)
    with cf.ProcessPoolExecutor(6) as ex: G = list(ex.map(panel, [(k, cs[0]["file"]) for k, _, cs, _ in rows if cs[0]["file"]]))
    n = 8; fig, ax = plt.subplots(-(-len(G) // n), n, figsize=(22, 1.75 * -(-len(G) // n))); [a.axis("off") for a in ax.flat]
    for a, (k, t, S) in zip(ax.flat, G): a.imshow(S, origin="lower", aspect="auto", cmap="magma", vmin=S.max() - 75, vmax=S.max(), extent=(0, t[-1], 0, 96)); a.set_title(k, fontsize=9, loc="left", pad=2)
    plt.subplots_adjust(.005, .005, .995, .975, .03, .2); plt.savefig(os.path.join(H, "stills", "picks_spectrograms.png"), dpi=72); print(len(rows), "sounds", sum(len(c) for _, _, c, _ in rows), "clips")
