"""Fetch chosen clips of the rezsfx library (CC0 field recordings) into downloads/rz/<key>/<id>.ogg"""
import json, os, urllib.request, concurrent.futures as cf
from rez import L
H = os.path.dirname(os.path.abspath(__file__)); I = {s["id"]: s for s in L}
PICK = dict(whoosh_big="jet-overhead-352134 jet-takeoff-219466 commercial-plane-at-100-feet-approx-242951", air_rush="sound-of-strong-wind-344887 wind-gust-352421 strong-wind-directly-on-a-microphone-382591", impact="deep-explosion-258195 thunder-close-up-264826 thunder-crack-361772 distant-thunder-claps-434352 thunder-clap-and-rumble-397952", is_horse="horse-neigh-385947 horse-s-whinny-347036 horse-blows-farm-400702", is_fall="at-the-top-of-a-large-waterfall-352902 waterfall-215711 waterfall-whangarei-falls-new-zealand-406065", ke_burner="large-gas-torch-ignition-244229 flame-in-furnace-395883 cooking-gas-burner-342637", ke_savanna="lions-two-69571 guineafowl-calls-isolated-south-africa-386985", au_horn="cruise-ship-horn-3x-352374 ocean-and-fog-horn-128093", ke_hooves="srs-foley-horse-galloping-165532 two-horses-walking-on-a-dirt-road-159498", jp_birds="ravens-in-sapporo-390250", br_macaw="field-recording-at-night-at-brazil-thick-vegetation-370864 mineiros-brasil-selva-3-12-17-midnight-frog-chorus-short-414400", crowd_far="small-crowd-outside-hot-weather-199340 festival-cheering-242861", us_rapids="river-flowing-over-rocks-381197 waterfall-against-rapids-348825", is_surf="sea-waves-medium-77467 waves-on-the-shore-317658", br_surf="day-beach-medium-waves-splash-estoril-portugal-392647 ocean-beach-418356", us_raven="raven-call-328846", jp_train="train-coming-in-28167 zagreb-train-passing-tracks-slowly-323059", eg_water="boat-on-the-dock-55041", fire_core="fire-burning-249418 bonfire-flames-234548")
B = "https://raw.githubusercontent.com/RezAIT00/rezsfx/HEAD/packs/"
def go(k, i):
    s = I.get("field-" + i)
    if not s: return f"no {i}"
    p = os.path.join(H, "downloads", "rz", k, i + ".ogg"); os.makedirs(os.path.dirname(p), exist_ok=True)
    if not os.path.exists(p):
        for d in ("field/", "field-freesound/", "rezsfx-field/"):
            try: b = urllib.request.urlopen(urllib.request.Request(B + d + s["file"], headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read(); open(p, "wb").write(b); break
            except Exception as e: err = str(e)
        else: return f"fail {i} {err}"
    return dict(key=k, id=i, title=s["title"], author=s.get("creator"), link=s.get("sourceUrl") or s.get("url"), licence="CC0 1.0", dur=(s.get("durationMs") or 0) / 1000)
if __name__ == "__main__":
    with cf.ThreadPoolExecutor(6) as ex: r = list(ex.map(lambda x: go(*x), [(k, i) for k, v in PICK.items() for i in v.split()]))
    print([x for x in r if isinstance(x, str)]); r = [x for x in r if isinstance(x, dict)]; json.dump(r, open(os.path.join(H, "rez_candidates.json"), "w"), indent=0); print(len(r), "ok")
