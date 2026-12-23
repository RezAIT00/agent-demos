"""Candidate finder. python -I audio/sources.py search | get [n]   Freesound, CC0 only, public search pages and their HQ previews.
Writes candidates.json (title, author, licence, link, duration) and downloads/fs/<key>/<id>.mp3."""
import os, re, sys, json, time, html, urllib.request, urllib.parse, concurrent.futures as cf
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, "downloads", "fs"); os.makedirs(D, exist_ok=True); UA = {"User-Agent": "Mozilla/5.0"}
Q = {  # key: (min s, max s, [queries])
 "air_rush": (8, 180, ["wind rushing fast", "skydiving wind", "strong wind in ears", "glider cockpit wind"]), "air_high": (20, 300, ["high altitude wind", "mountain summit wind", "steady wind howl"]),
 "whoosh_big": (.8, 8, ["deep whoosh", "big whoosh low", "cinematic whoosh", "large swoosh pass by"]), "whoosh_fast": (.3, 3, ["fast whoosh", "air swoosh stick"]),
 "stone_slice": (1, 15, ["stone slab slide", "heavy stone drag", "stone grinding", "sarcophagus lid"]), "rock_crack": (.4, 8, ["rock crack", "ice crack deep", "stone break heavy", "boulder split"]),
 "stone_groan": (4, 90, ["stone groan", "rock rumble", "rockslide", "landslide", "ice glacier groan"]), "rumble": (8, 180, ["earthquake rumble", "deep earth rumble", "low rumble recording"]),
 "impact": (1, 15, ["huge impact boom", "massive door slam", "deep impact", "thunder crack close", "explosion distant boom"]), "debris": (2, 25, ["debris falling", "rocks falling gravel", "pebbles falling"]), "fire_core": (8, 180, ["furnace roar", "lava", "large fire roar", "bonfire roar"]),
 "jp_train": (5, 60, ["shinkansen pass", "high speed train pass", "bullet train passing"]), "jp_bell": (4, 60, ["japanese temple bell", "bonsho bell", "temple bell kyoto"]), "jp_frogs": (10, 300, ["frogs rice field japan", "japan rice paddy frogs", "tree frogs night"]), "jp_birds": (8, 240, ["japan bush warbler uguisu", "japan garden birds water", "japan countryside birds"]),
 "eg_adhan": (15, 400, ["call to prayer distant", "adhan distance cairo", "muezzin far"]), "eg_water": (10, 240, ["water lapping boat wood", "river lapping small boat", "nile"]), "eg_oar": (3, 90, ["rowing oars wooden boat", "oar creak water"]), "eg_sail": (3, 90, ["sail flapping", "canvas flapping wind", "sailing boat rope creak"]), "eg_tomb": (10, 240, ["tomb room tone", "cave ambience drips", "crypt ambience"]), "eg_desert": (10, 240, ["desert wind sand", "desert ambience"]), "eg_doves": (6, 180, ["palm dove", "laughing dove", "egypt birds village"]), "eg_camel": (1, 30, ["camel groan", "camel"]),
 "is_surf": (10, 300, ["iceland black beach waves", "heavy surf pebbles", "ocean waves shingle"]), "is_fall": (10, 300, ["iceland waterfall", "large waterfall roar close", "waterfall thunder"]), "is_geyser": (2, 120, ["geyser strokkur", "geyser eruption"]), "is_birds": (8, 240, ["puffin colony", "arctic tern iceland", "seabird cliff"]), "is_horse": (1, 60, ["icelandic horse", "horse snort neigh"]),
 "br_under": (8, 240, ["underwater ambience", "underwater sea hydrophone", "underwater bubbles diving"]), "br_burst": (.8, 12, ["emerge from water", "water surface breach splash", "diving out of water"]), "br_surf": (10, 300, ["beach waves copacabana", "beach surf crowd distant", "ocean waves sandy beach"]), "br_samba": (6, 240, ["samba batucada", "samba drums street rio", "samba percussion"]), "br_macaw": (2, 90, ["macaw", "parrots flock jungle", "atlantic rainforest birds"]),
 "us_wind": (10, 300, ["canyon wind", "grand canyon", "desert canyon ambience"]), "us_rapids": (10, 300, ["river rapids white water", "whitewater rapids close", "colorado river"]), "us_raven": (1, 60, ["raven call canyon", "raven croak", "red tailed hawk"]), "us_paddle": (1, 60, ["paddle splash raft", "kayak paddle"]),
 "in_market": (10, 400, ["india market ambience", "indian street bazaar", "delhi street"]), "in_horn": (.5, 60, ["auto rickshaw horn", "rickshaw pass", "tuk tuk pass india"]), "in_sitar": (4, 200, ["sitar", "sitar phrase"]), "in_bansuri": (4, 200, ["bansuri flute", "indian flute"]), "in_birds": (8, 240, ["peacock call", "india birds morning", "pigeons flapping wings"]), "in_bells": (2, 90, ["hindu temple bells", "india temple bell"]),
 "au_horn": (1, 40, ["ferry horn", "ship horn harbour", "sydney ferry"]), "au_harbour": (10, 300, ["sydney harbour", "harbour water lapping pier", "marina rigging"]), "au_gulls": (3, 180, ["silver gulls", "seagulls harbour"]), "au_cockatoo": (1, 90, ["cockatoo", "kookaburra"]), "au_roo": (.5, 40, ["kangaroo", "hopping thump ground", "heavy footsteps running dirt"]), "au_outback": (10, 300, ["outback australia ambience", "australian bush cicadas"]), "au_train": (5, 90, ["train on steel bridge", "train crossing bridge"]),
 "ke_hooves": (4, 180, ["horses galloping herd", "stampede hooves", "cattle running herd"]), "ke_splash": (3, 120, ["horses running through water", "animals splashing river crossing", "wading splash heavy"]), "ke_grunt": (1, 120, ["wildebeest", "gnu grunt", "buffalo grunt", "cow bull grunt"]), "ke_burner": (1, 60, ["hot air balloon burner", "balloon burner"]), "ke_savanna": (10, 400, ["savanna ambience africa", "kenya masai mara", "african bush morning"]), "ke_elephant": (1, 40, ["elephant trumpet", "elephant"]), "ke_bells": (4, 120, ["cow bells herd", "goat bells"]),
 "crowd_far": (8, 240, ["distant crowd murmur outdoor", "children playing distant beach"]), "slam_metal": (1, 15, ["huge metal gate slam", "vault door close"]), "sub": (1, 20, ["sub drop", "sub bass hit", "low frequency boom"]), "riser": (3, 40, ["reverse cymbal", "orchestral riser", "bowed cymbal swell"])}

EXTRA = {'air_rush': ['wind gust', 'strong wind', 'windy'], 'air_high': ['mountain wind', 'wind howling'], 'jp_birds': ['japan birds', 'bush warbler', 'japanese garden'], 'jp_bell': ['temple bell', 'buddhist bell'], 'eg_adhan': ['call to prayer', 'adhan', 'mosque'], 'eg_water': ['water lapping', 'boat river water'], 'eg_oar': ['rowing', 'oars'], 'eg_sail': ['sailing boat', 'canvas flap'], 'eg_doves': ['dove', 'doves cooing'], 'is_surf': ['ocean waves rocks', 'pebble beach waves'], 'is_geyser': ['geyser', 'steam vent'], 'is_birds': ['arctic tern', 'puffin', 'kittiwake', 'seabirds'], 'is_horse': ['horse snort', 'horse neigh'], 'br_burst': ['surfacing water', 'big splash'], 'br_macaw': ['macaw', 'parrots', 'rainforest'], 'br_surf': ['beach waves people'], 'us_raven': ['raven', 'crow caw'], 'us_paddle': ['paddle water', 'kayak'], 'in_horn': ['rickshaw', 'india traffic horn'], 'in_bansuri': ['bamboo flute'], 'in_market': ['india street'], 'au_roo': ['footsteps thud dirt', 'body thud ground'], 'au_outback': ['cicadas', 'australia birds'], 'au_train': ['train bridge'], 'ke_hooves': ['horse gallop', 'horses galloping'], 'ke_splash': ['wading water', 'horse water splash', 'running through water'], 'ke_grunt': ['cow grunt', 'buffalo', 'animal grunt'], 'ke_burner': ['hot air balloon', 'gas burner'], 'ke_savanna': ['africa ambience', 'kenya', 'savannah'], 'ke_elephant': ['elephant'], 'crowd_far': ['crowd distant', 'children playing distance'], 'slam_metal': ['heavy door slam']}
if "extra" in sys.argv: sys.argv.remove("extra"); Q = {k: (Q[k][0], Q[k][1], v) for k, v in EXTRA.items()}; sys.argv += list(Q)

def page(q, a, b):
    u = "https://freesound.org/search/?" + urllib.parse.urlencode({"q": q, "f": f'license:"Creative Commons 0" duration:[{a} TO {b}]', "s": "Automatic by relevance"})
    time.sleep(2.5)
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode("utf-8", "replace")
        except Exception as e: err = e; ra = getattr(e, "headers", None); time.sleep(float((ra or {}).get("Retry-After") or 0) or 15 * (k + 1))
    print("FAIL", q, err); return ""

def parse(t):
    out = []
    for m in re.split(r'(?=data-score=)', t)[1:]:
        g = lambda k: (re.search(rf'data-{k}="([^"]*)"', m) or [0, ""])[1]
        mp = re.search(r'data-mp3="([^"]+)"', m) or re.search(r'data-ogg="([^"]+)"', m)
        if not mp or not g("sound-id"): continue
        url = re.sub(r"-lq\.(ogg|mp3)", "-hq.mp3", mp[1]); dl = re.search(r'(\d[\d,]*)\s*</?[^>]*>?\s*downloads', m)
        out.append(dict(id=int(g("sound-id")), title=html.unescape(g("title")), author=g("username"), dur=float(g("duration") or 0), sr=float(g("samplerate") or 0), url=url, link=f"https://freesound.org/people/{g('username')}/sounds/{g('sound-id')}/", licence="CC0 1.0"))
    return out

def do(k):
    a, b, qs = Q[k]; seen = {}
    lists = [parse(page(q, a, b)) for q in qs]
    for r in range(8):                                    # interleave the queries so every one is heard
        for q, L in zip(qs, lists):
            if r < len(L) and L[r]["id"] not in seen: seen[L[r]["id"]] = dict(L[r], query=q)
    return k, list(seen.values())

SYN = re.compile(r"synth|\bfm\b|waveform|guitar|\bgame|bgm|space ?ship|starship|shuttle|sci-?fi|8-?bit|boing|sub ?drop|bass ?drop|electronic|designed|generated|\bai\b|sine|plugin|granular", re.I)   # not a recording of the thing: never used
CAP = 1_350_000   # first ~55 s of a long clip is enough to judge and to loop
def fetch(k, c):
    if SYN.search(c["title"]): return 0
    p = os.path.join(D, k, f"{c['id']}.mp3"); os.makedirs(os.path.dirname(p), exist_ok=True)
    if os.path.exists(p): return 0
    for j in range(3):
        try: d = urllib.request.urlopen(urllib.request.Request(c["url"], headers=dict(UA, Range=f"bytes=0-{CAP}")), timeout=60).read(); open(p, "wb").write(d); return len(d)
        except Exception as e: err = e; time.sleep(1 + j)
    print("miss", k, c["id"], err); return 0

if __name__ == "__main__":
    J = os.path.join(H, "candidates.json"); C = json.load(open(J if sys.argv[1]=="search" else os.path.join(H,"cand_a.json"), encoding="utf-8")) if os.path.exists(J) else {}
    if sys.argv[1] == "search":
        ks = [k for k in (sys.argv[2:] or Q) if k not in C or sys.argv[2:]]
        with cf.ThreadPoolExecutor(1) as ex:
            for k, v in ex.map(do, ks):
                old = {c["id"] for c in C.get(k, [])}; C[k] = C.get(k, []) + [c for c in v if c["id"] not in old]; json.dump(C, open(J, "w", encoding="utf-8"), indent=0)
        json.dump(C, open(J, "w", encoding="utf-8"), indent=0); print({k: len(v) for k, v in C.items()})
    else:
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 6
        with cf.ThreadPoolExecutor(4) as ex: print(round(sum(ex.map(lambda x: fetch(*x), [(k, c) for k, v in C.items() for c in v[:n]])) / 1e6, 1), "MB")
