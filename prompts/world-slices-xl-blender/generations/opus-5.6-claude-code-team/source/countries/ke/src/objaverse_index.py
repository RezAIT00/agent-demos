# streams Objaverse metadata, keeps only CC0 / CC-BY rows -> shared/objaverse_index.tsv.gz + object-paths
import gzip, json, urllib.request, concurrent.futures as cf, io, os, sys
ROOT = r"{{FOLDER}}"
B = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/"
def get(u):
    for k in range(5):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "asset-fetch/1.0"}), timeout=120).read()
        except Exception as e:
            err = e
    raise err
def one(i):
    d = json.loads(gzip.decompress(get(B + f"metadata/000-{i:03d}.json.gz")))
    out = []
    for uid, v in d.items():
        lic = v.get("license")
        if lic not in ("by", "cc0"): continue
        c = lambda s: str(s or "").replace("\t", " ").replace("\n", " ").replace("\r", " ")
        tags = ",".join(t.get("slug", t.get("name", "")) for t in v.get("tags", []))
        out.append("\t".join(map(c, (uid, f"000-{i:03d}", v.get("name"), tags, lic, v.get("faceCount"), v.get("animationCount"),
            v.get("likeCount"), v.get("viewCount"), v.get("user", {}).get("displayName"), v.get("viewerUrl"), c(v.get("description"))[:160]))))
    return out
n = 0
with gzip.open(os.path.join(ROOT, "shared", "objaverse_index.tsv.gz.part"), "wt", encoding="utf8") as f, cf.ThreadPoolExecutor(8) as ex:
    f.write("uid\tchunk\tname\ttags\tlicense\tfaces\tanims\tlikes\tviews\tauthor\turl\tdesc\n")
    for r in ex.map(one, range(160)):
        n += len(r); f.write("\n".join(r) + "\n"); print(n, flush=True)
os.replace(os.path.join(ROOT, "shared", "objaverse_index.tsv.gz.part"), os.path.join(ROOT, "shared", "objaverse_index.tsv.gz"))
open(os.path.join(ROOT, "countries/ke/downloads/objaverse_meta/object-paths.json.gz"), "wb").write(get(B + "object-paths.json.gz"))
print("DONE", n)
