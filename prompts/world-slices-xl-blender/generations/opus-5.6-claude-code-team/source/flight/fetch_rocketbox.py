"""Fetch Rocketbox files (MIT) and shrink the 2K TGA textures. python -I flight/fetch_rocketbox.py [avatars|anims|all]
Textures become body 1K, head 512, opacity 512 PNG/JPG under downloads/rocketbox/<avatar>/, the TGA is dropped."""
import json, os, sys, io, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "downloads", "rocketbox")
RAW = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/"
AV = """Business_Male_02 Business_Male_03 Business_Male_06 Business_Female_01 Business_Female_03 Business_Female_04 Chef_Female_01
Male_Adult_01 Male_Adult_05 Male_Adult_06 Male_Adult_08 Male_Adult_10 Male_Adult_12 Male_Adult_14 Male_Adult_15 Male_Adult_16 Male_Adult_17 Male_Adult_19 Male_Adult_21
Female_Adult_01 Female_Adult_04 Female_Adult_05 Female_Adult_06 Female_Adult_08 Female_Adult_10 Female_Adult_11 Female_Adult_12 Female_Adult_17
Female_Child_01 Female_Child_02 Male_Child_01 Male_Child_02 Gardener_Male_01 Medical_Male_02 Medical_Female_03
Sports_Female_01 Sports_Female_02 Sports_Male_01 Sports_Male_03 Sports_Male_04 Female_Party_01 Female_Party_02 Delivery_Male_01""".split()
CL = """m_walk_neutral_01 m_walk_neutral_02 m_walk_stroll_01 m_walk_fast_01 f_walk_neutral_01 f_walk_neutral_02 f_walk_stroll_01 f_walk_fast_01
m_run_neutral_01 f_run_neutral_01 m_run_slow_01 m_idle_neutral_01 m_idle_neutral_02 m_idle_breathe_02 f_idle_neutral_01 f_idle_neutral_02 f_idle_breathe_02
m_idle_look_around_03 f_idle_look_around_03 m_wave_02 f_wave_02 m_wave_01 f_wave_01 m_cheer_01 f_cheer_01 m_sit_chair_idle_neutral_01 f_sit_chair_idle_neutral_01 m_sit_chair_breathe_01 f_sit_chair_breathe_01
m_crouch_idle f_crouch_idle m_take_picture f_take_picture m_gestic_talk_neutral_01 f_gestic_talk_neutral_01 m_work_table f_work_table m_dancing_neutral f_dancing_neutral m_cell_phone_textmessage""".split()
T = [e for e in json.load(open(os.path.join(D, "tree.json")))["tree"] if e["type"] == "blob"]
SKIP_NORMAL = False
total = [0]

def get(p):
    for k in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(RAW + urllib.parse.quote(p), headers={"User-Agent": "Mozilla/5.0"}), timeout=120).read()
            total[0] += len(b)
            return b
        except Exception as e:
            err = e
    print("FAIL", p, err); return None

def avatar(a):
    fs = [e["path"] for e in T if e["path"].startswith("Assets/Avatars/") and e["path"].split("/")[3] == a]
    out = os.path.join(D, a); os.makedirs(out, exist_ok=True)
    seen = set()
    for p in fs:
        n = os.path.basename(p)
        if n in seen: continue
        seen.add(n)
        if n == a + ".fbx":
            if not os.path.exists(os.path.join(out, n)):
                open(os.path.join(out, n), "wb").write(get(p))
        elif n.endswith(".tga") and any(k in n for k in ("body_color", "head_color", "opacity_color", "body_normal")) and "wrinkle" not in n:
            size = 1024 if "body" in n else 512
            o = os.path.join(out, n[:-4] + ".png")
            if os.path.exists(o): continue
            im = Image.open(io.BytesIO(get(p)))
            im = im.convert("RGBA" if im.mode == "RGBA" else "RGB")
            im.resize((min(size, im.size[0]), min(size * im.size[1] // im.size[0], im.size[1])), Image.LANCZOS).save(o)
    return a

def clip(c):
    os.makedirs(os.path.join(D, "anims"), exist_ok=True)
    o = os.path.join(D, "anims", c + ".fbx")
    if os.path.exists(o): return c
    p = [e["path"] for e in T if e["path"].endswith("/" + c + ".max.fbx")]
    if not p: print("no clip", c); return c
    open(o, "wb").write(get(p[0])); return c

if __name__ == "__main__":
    what = sys.argv[1:] or ["all"]
    jobs = []
    with cf.ThreadPoolExecutor(8) as ex:
        if what[0] in ("anims", "all"): jobs += [ex.submit(clip, c) for c in CL]
        if what[0] in ("avatars", "all"): jobs += [ex.submit(avatar, a) for a in AV]
        for a in what:
            if a in AV: jobs.append(ex.submit(avatar, a))
        for j in cf.as_completed(jobs): print(j.result(), round(total[0] / 1e6), "MB", flush=True)
