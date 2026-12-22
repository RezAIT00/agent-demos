"""get.py <short name> <words of the Commons title> ...   download one Commons file, keep its credit line in downloads/sound/credits.json"""
import json, sys, os, re, time, urllib.parse, urllib.request, urllib.error
UA = {"User-Agent": "SoundLicenceSearch/1.0 (generic client)"}; D = "../downloads/sound/"
def op(u):
    for go in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60)
        except urllib.error.HTTPError as e:
            w = int(e.headers.get("Retry-After") or 60 * (go + 1)); print("asked to wait", w, "s", e.code, u[:60], flush=True)
            if e.code != 429 or w > 300: raise SystemExit("stopped: not retrying sooner than asked")
            time.sleep(w + 1)
    raise SystemExit("gave up")
c = json.load(open(D + "credits.json")) if os.path.exists(D + "credits.json") else {}
strip = lambda s: re.sub(r"\s+", " ", re.sub("<[^>]+>", "", s or "")).strip()
for name, words in zip(sys.argv[1::2], sys.argv[2::2]):
    r = json.load(op("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(dict(action="query", format="json", generator="search", gsrnamespace=6, gsrlimit=1, gsrsearch=words, prop="imageinfo", iiprop="url|extmetadata|size"))))
    P = list(r.get("query", {}).get("pages", {}).values())
    if not P: print(name, "not found"); continue
    i = P[0]["imageinfo"][0]; m = i["extmetadata"]; ext = i["url"].split("?")[0].rsplit(".", 1)[-1]
    c[name] = dict(file=name + "." + ext, title=P[0]["title"][5:], artist=strip(m.get("Artist", {}).get("value")), licence=m.get("LicenseShortName", {}).get("value"), licence_url=m.get("LicenseUrl", {}).get("value"), page=i["descriptionurl"], about=strip(m.get("ImageDescription", {}).get("value"))[:300])
    time.sleep(4)
    with op(i["url"]) as q, open(D + name + "." + ext, "wb") as f:
        while b := q.read(1 << 20): f.write(b)
    json.dump(c, open(D + "credits.json", "w"), indent=1); print(name, c[name]["title"], "|", c[name]["licence"], "|", c[name]["artist"][:60], flush=True); time.sleep(6)
