"""Which kind of moving thing is this object? By its name. Used by flight/alive.py; offline test: python flight/kinds.py us in ... (reads flight/work/alive_<cc>.json)."""
import re, json, os, sys
B = r"(?:^|_)"; E = r"(?=_|#|\d|$)"                                       # word borders inside object names
K = [("walkers", r"_(walk|run|jog|stand|talk|sit|wave|photo|stoop|squat|carry|point|cheer|clap|dance|sell|look|wade|climb)_L[#\d]|_L[#\d]+(_at)?" + E + r"|crd_|" + B + r"(us|in|br|eg|ke|jp|au|is)_(polo|hiker|shirt|plaid|man|kurta|sari\w*|salwar|girl|boy)_"),
     ("scenery", r"deep_|lantern|forest|bush|treeseat|rivergum|riverine|riverweed|goat_|_lamps?_post|bridge|poolside|parked|_lait|helipad|helihut|perched|_stern|lamp_|kite_string|curtain|diyas|cricket|baseball|_pool" + E),
     ("birds", B + r"(\w*flock\w*|gulls?|ravens?|condor|vultures?|egrets?|crows?|macaws?|cockatoos?|flamingos?|birds?|puffins?|ibis|eagles?|storks?|herons?|parrots?|pigeon\w*|urubus?|frigates?|bats?|terns?|cranes_fly)" + E),
     ("air", B + r"(balloon\w*|glid\w*|heli|plane\w*|paraglid\w*|drones?|kites?|rider_ke_balloon\w*)" + E),
     ("trains", B + r"(\w*train\w*|cog|tram|w?cab|cabins?|gondolas?|ttrack|buckets|shink\w*|monorail|metro|skyfly)" + E),
     ("boats", r"boat|" + B + r"(raft\w*|ferr\w+|tug|container|wakes?|zod\w*|felucca\w*|paddles?|ships?|skiff|canoe|dhow\w*|barge\w*|trawl\w*|cruise|yacht\w*|sail\w*|floatrun|bt)" + E),
     ("traffic", B + r"(trl?|\w*traffic\w*|trf|trd|\w*cars|car|carlights|tuktuk\w*|truck\w*|bus|buses|lorry|jeep|moto\w*|bikes?)" + E),
     ("animals", B + r"(\w*horses?|sheep|cows?|cattle\w*|\w*camels?|camel_riders|elephants?|wedding_elephants|giraffes?|zebra\w*|wildebeest\w*|roos?|roo_dust|emus?|mules?|donkeys?|ox|oxen|herds?|deer|monkeys?|lions?|buffalo|dogs?|fish|dolphin\w*|whale\w*|sharks?|ray|koi\w*|turtles?|croc\w*|hippos?|seals?|reindeer|sch|snapper|groper|jellies|splash_f|caravan\w*)" + E),
     ("walkers", r"walk|" + B + r"(\w*hikers?|crowd\w*|march\w*|jog\w*|climb\w*|wedding|\w*miners?|\w*workers?|ppl|people|\w*folk|surfers?|divers?|skat\w*|cyclists?|samba|rowers|vests|crew|ball|field_hands)" + E),
     ("water", B + r"(sea|ocean|river|\w*falls?|creek\w*|spring\w*|lake|lagoon|pond|breaker\w*|surf|foam\w*|mist|spray\w*|geys\w*|steam\w*|plume\w*|stream|canal|waves?|fountain\w*|water\w*|splash\w*|nile|lava\w*)" + E)]
K = [(k, re.compile(r, re.I)) for k, r in K]
def kind(n):
    n = re.sub(r"^[a-z]{2}_", "_", n)
    for k, r in K:
        if r.search(n): return k
    return "other"
if __name__ == "__main__":
    R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for c in sys.argv[1:]:
        G = json.load(open(f"{R}/flight/work/alive_{c}.json")); print("=====", c)
        for l in ("MAIN", "NEAR", "FAR", "CUT"):
            D = {}
            for g in G:
                if g[0] != l: continue
                mv = g[4] + g[8] if len(g) > 8 else g[4]; j = bool(g[7]) and not mv
                D.setdefault(kind(g[1]), []).append((mv, g[7], g[3], g[1]))
            for k, L in sorted(D.items()):
                M = sorted([x for x in L if x[0] or x[1]], reverse=True); S = sorted([x for x in L if not x[0] and not x[1]], key=lambda x: -x[2])
                if k == "other" and not M: continue
                print(f" {l:4} {k:8} moving copies {sum(x[0] for x in M):6d} of {sum(x[2] for x in L):6d}, joined {sum(1 for x in M if x[1])}:", " ".join(f"{x[3][3:]}({x[0] or 'p' + str(x[1])})" for x in M[:14]), "| STILL:", " ".join(f"{x[3][3:]}({x[2]})" for x in S[:6]) if k != "other" else "")
