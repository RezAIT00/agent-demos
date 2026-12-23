"""python -I audio/pages.py  Reads each downloaded clip's own Freesound page: licence, description, format. One page every 2.5 s -> pages.json. Flags anything the author says is synthesised."""
import os, re, sys, json, time, html, glob, urllib.request
H = os.path.dirname(os.path.abspath(__file__)); J = os.path.join(H, "pages.json"); P = json.load(open(J, encoding="utf-8")) if os.path.exists(J) else {}
C = json.load(open(os.path.join(H, "candidates.json"), encoding="utf-8")); BY = os.path.join(H, "candidates_by.json"); MO = os.path.join(H, "candidates_more.json"); T = {str(c["id"]): c for d in ([C] + [json.load(open(q, encoding="utf-8")) for q in (BY, MO) if os.path.exists(q)]) for v in d.values() for c in v}
BAD = re.compile(r"synth|serum|vital\b|massive|fm8|kontakt|plugin|vst|generated|omnisphere|sine wave|white noise|pink noise|audacity effect|made with (?:ableton|fl studio)|sound design|elevenlabs|\bai\b|artificial", re.I)
t0 = time.time(); ids = sys.argv[1:] or [os.path.basename(p)[:-4] for p in sorted(glob.glob(os.path.join(H, "downloads", "fs", "*", "*.mp3")))]
for i in ids:
    if i in P: continue
    if i not in T: print("unknown", i); continue
    try: t = urllib.request.urlopen(urllib.request.Request(T[i]["link"], headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read().decode("utf-8", "replace")
    except Exception as e:
        print("ERR", i, e, flush=True); time.sleep(20 if "429" in str(e) else 3); continue
    lic = sorted(set(re.findall(r"creativecommons\.org/(licenses/[a-z\-]+/[\d.]+|publicdomain/zero/[\d.]+)", t))); d = re.search(r'<meta (?:name|property)="(?:og:)?description" content="([^"]*)"', t); body = re.search(r'id="soundDescriptionSection"[^>]*>(.*?)</div>', t, re.S)
    txt = html.unescape(re.sub(r"<[^>]+>", " ", (body or d or [0, ""])[1])); txt = re.sub(r"\s+", " ", txt).strip()[:700]
    P[i] = dict(licence=lic, text=txt, synth=sorted({m.lower() for m in BAD.findall(txt + " " + T[i]["title"])})); json.dump(P, open(J, "w", encoding="utf-8"), indent=0); time.sleep(2.5)
print("DONE", len(P), round(time.time() - t0), "s")
