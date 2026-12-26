"""Poly Haven (CC0) downloader: python fetch_ph.py <outdir>"""
import json, os, sys, urllib.request, time
OUT = sys.argv[1]; UA = {"User-Agent": "asset-fetch/1.0"}
MODELS = {"modular_fire_escape":"2k","exterior_aircon_unit":"1k","modular_urban_apartments_facade":"2k","covered_car":"2k","street_lamp_01":"1k","street_lamp_02":"1k",
 "fire_hydrant":"1k","metal_trash_can":"1k","trashbag":"1k","utility_box_01":"1k","utility_box_02":"1k","water_manhole_cover":"1k","modular_airduct_rectangular_01":"1k",
 "modular_industrial_pipes_01":"1k","rollershutter_door":"1k","modular_street_seating":"1k","security_camera_01":"1k","concrete_road_barrier":"1k","cardboard_box_01":"1k","power_box_01":"1k","modular_factory_facade":"2k"}
TEX = {"asphalt_02":"4k","clean_asphalt":"2k","concrete_pavers":"2k","red_brick":"2k","dark_brick_wall":"2k","painted_brick":"2k","brown_brick_02":"2k","white_bricks":"2k","concrete_wall_008":"2k","painted_concrete":"2k",
 "concrete_tile_facade":"2k","rectangular_facade_tiles":"2k","rusty_metal_02":"2k","concrete_layers":"2k","metal_plate":"2k","concrete_floor_worn_001":"2k","worn_plaster_wall":"2k","painted_metal_shutter":"2k","box_profile_metal_sheet":"2k"}
def get(u, tries=4):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
        except Exception as e: err = e; time.sleep(2+3*k)
    raise err
def save(u, p):
    if os.path.exists(p) and os.path.getsize(p) > 100: return
    os.makedirs(os.path.dirname(p), exist_ok=True); b = get(u); open(p+".part", "wb").write(b); os.replace(p+".part", p)
for n, r in TEX.items():
    try:
        j = json.loads(get("https://api.polyhaven.com/files/"+n)); got = []
        for m, tag in (("Diffuse","diff"),("nor_gl","nor"),("Rough","rough"),("Displacement","disp")):
            if m in j and r in j[m] and "jpg" in j[m][r]: save(j[m][r]["jpg"]["url"], f"{OUT}/tex/{n}/{n}_{tag}.jpg"); got.append(tag)
        print("TEX", n, got, flush=True)
    except Exception as e: print("FAIL", n, e, flush=True)
for n, r in MODELS.items():
    try:
        j = json.loads(get("https://api.polyhaven.com/files/"+n)); b = j["blend"][r]["blend"]; d = f"{OUT}/models/{n}"
        save(b["url"], f"{d}/{n}.blend")
        for p, v in b.get("include", {}).items(): save(v["url"], f"{d}/{p}")
        print("MODEL", n, len(b.get("include", {})), flush=True)
    except Exception as e: print("FAIL", n, repr(e), flush=True)
print("DONE")
