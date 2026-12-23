"""Second round of real recordings: thin sounds of round one and the new places of briefs/fill.md. python -I audio/more.py search | get [n]
Freesound, CC0 and CC-BY (both allowed), public search pages, one page every 2.5 s. -> candidates_more.json, downloads/fs2/<key>/<id>.mp3"""
import os, sys, json, re, time, html, urllib.request, urllib.parse, concurrent.futures as cf
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import sources as S
Q = {
 "rock_crack": (.5, 12, ["stone cracking apart", "breaking large rock sledgehammer", "ice sheet crack lake", "tree trunk splitting crack"]), "quarry": (1, 30, ["quarry blast", "rock blasting explosion", "cannon shot echo valley"]), "stone_hit": (.3, 8, ["heavy stone drop", "large boulder impact", "concrete slab drop"]),
 "eg_tomb": (8, 240, ["inside pyramid", "tomb interior ambience", "crypt room tone", "empty stone chamber"]), "in_sitar": (3, 200, ["sitar recording live", "sitar raga", "tanpura drone real", "indian street musician"]), "au_roo": (.4, 60, ["kangaroos", "kangaroo hopping", "wallaby"]),
 "ke_elephant": (1, 60, ["elephant", "elephant rumble", "elephants africa"]), "ke_savanna": (10, 400, ["serengeti", "masai mara", "kenya birds morning", "african bush night", "tanzania ambience"]), "train_fast": (4, 60, ["TGV passing", "ICE high speed train pass by", "eurostar passing", "intercity train passing fast platform"]), "rails": (5, 120, ["train on rails singing", "railway track hum approaching"]),
 "jp_crossing": (4, 90, ["japan railway crossing bell", "railroad crossing japan"]), "jp_taiko": (3, 180, ["taiko drums festival", "matsuri"]), "jp_baseball": (.5, 90, ["baseball bat hit", "baseball game crowd japan"]), "jp_town": (10, 300, ["tokyo street ambience", "japan shopping street"]), "jp_cicada": (8, 200, ["japan cicadas", "higurashi"]),
 "eg_donkey": (1, 40, ["donkey bray", "donkey cart"]), "eg_village": (10, 300, ["egypt village", "egypt street", "cairo traffic", "rooster village morning"]), "eg_wheel": (4, 120, ["water wheel creaking", "wooden wheel creak water"]),
 "is_harbour": (6, 200, ["fishing boat engine harbour", "harbour halyards wind"]), "is_steam": (5, 200, ["geothermal steam vent", "fumarole", "mud pot boiling"]), "is_ice": (1, 120, ["glacier calving", "iceberg cracking", "ice lagoon"]), "is_sheep": (2, 120, ["sheep flock bleating", "sheep gathering"]), "is_seal": (2, 60, ["seals barking", "grey seal"]),
 "br_stadium": (4, 200, ["stadium crowd goal cheer", "maracana", "football stadium brazil"]), "br_jungle": (10, 400, ["amazon rainforest", "atlantic forest brazil", "jungle howler monkey"]), "br_tram": (4, 90, ["old tram passing bell", "tram squeal"]), "br_parade": (6, 240, ["rio carnival parade", "samba school drums"]),
 "us_steam": (3, 120, ["steam locomotive whistle", "steam train passing", "steam train chuffing"]), "us_heli": (4, 60, ["helicopter flyby", "helicopter pass overhead"]), "us_elk": (1, 60, ["elk bugle", "coyotes howling", "bison"]), "us_road": (3, 60, ["motorcycle pass highway desert", "truck pass by highway"]),
 "in_train": (4, 120, ["indian railways train horn", "india train passing"]), "in_wedding": (6, 240, ["indian wedding band", "dhol drums", "indian brass band procession"]), "in_cricket": (.4, 120, ["cricket bat hit ball", "cricket match crowd"]), "in_ghat": (10, 300, ["varanasi ghat", "ganges aarti bells"]),
 "au_lunapark": (4, 120, ["roller coaster screams", "amusement park rides distant", "fairground carousel"]), "au_surf": (8, 240, ["australia beach surf", "bondi"]), "au_kooka": (2, 60, ["kookaburra laugh", "magpie australia"]), "au_cattle": (2, 90, ["cattle mooing stockyard", "sheep dog cattle"]),
 "ke_flamingo": (3, 200, ["flamingos", "flamingo colony"]), "ke_hippo": (1, 90, ["hippo grunt", "hippopotamus"]), "ke_lion": (1, 90, ["lion roar", "lion africa night"]), "ke_plane": (4, 60, ["small propeller plane flyby", "cessna pass"]), "ke_village": (5, 240, ["african village", "cow bells herd africa", "goats village africa"]), "ke_wilde": (2, 200, ["wildebeest migration", "wildebeest herd", "zebra bark"]),
 "crowd_cheer": (3, 120, ["crowd cheering outdoor", "crowd applause large outdoor"]), "breath": (.5, 20, ["wind stops", "deep underwater silence"])}
def page(q, a, b, lic):
    u = "https://freesound.org/search/?" + urllib.parse.urlencode({"q": q, "f": f'license:"{lic}" duration:[{a} TO {b}]', "s": "Automatic by relevance"}); time.sleep(2.5)
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=S.UA), timeout=40).read().decode("utf-8", "replace")
        except Exception as e: err = e; time.sleep(15 * (k + 1))
    print("FAIL", q, err, flush=True); return ""
J = os.path.join(H, "candidates_more.json"); C = json.load(open(J, encoding="utf-8")) if os.path.exists(J) else {}
if sys.argv[1] == "search":
    for k, (a, b, qs) in Q.items():
        if k in C: continue
        L = []; seen = set()
        for q in qs:
            for lic, name in (("Creative Commons 0", "CC0 1.0"), ("Attribution", "CC-BY, version on the page")): L.append([dict(c, licence=name, query=q) for c in S.parse(page(q, a, b, lic)) if not S.SYN.search(c["title"])])
        out = [L_[r] for r in range(5) for L_ in L if r < len(L_)]; C[k] = [c for c in out if not (c["id"] in seen or seen.add(c["id"]))]; json.dump(C, open(J, "w", encoding="utf-8"), indent=0); print(k, len(C[k]), flush=True)
else:
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 5; D = os.path.join(H, "downloads", "fs2")
    def fetch(x):
        k, c = x; p = os.path.join(D, k, f"{c['id']}.mp3"); os.makedirs(os.path.dirname(p), exist_ok=True)
        if os.path.exists(p): return 0
        for j in range(3):
            try: d = urllib.request.urlopen(urllib.request.Request(c["url"], headers=dict(S.UA, Range=f"bytes=0-{S.CAP}")), timeout=60).read(); open(p, "wb").write(d); return len(d)
            except Exception as e: err = e; time.sleep(1 + j)
        print("miss", k, c["id"], err); return 0
    with cf.ThreadPoolExecutor(4) as ex: print(round(sum(ex.map(fetch, [(k, c) for k, v in C.items() for c in v[:n]])) / 1e6, 1), "MB")
