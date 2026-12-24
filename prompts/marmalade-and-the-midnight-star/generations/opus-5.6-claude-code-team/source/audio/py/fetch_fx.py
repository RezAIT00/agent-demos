"""Get the effect recordings: CC0 clips of FSD50K (Fonseca et al., the Freesound team's open data set; a licence and an author per clip).   python -I fetch_fx.py <metadata folder> [--dry]

Only clips marked CC0 are taken, whatever the list below says. Licence line first, then the file. src/fsd50k/<role>/<id>.flac"""
import hashlib
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch import AUDIO, CC0, UA, get, known, licence_line, to_flac    # noqa: E402

SHA = "ccf1acaff12f3f4a4c10052dddafbb6d22152c9b"
WANT = {
    "cat_meow": "262312 262313 262314 64014 64008 64010 64015 64018 64005 64009 64013 64006 338273 338275 338272 338274 338276 66510 66512 66514 66515 138044 200344 262308 200336 415107 222749",
    "cat_purr": "429116 126151 126150 213346 364893 401825", "sneeze": "221593 130979 130977 130978 220027 142601 380807",
    "snow_steps": "379212 262699 94347 379207 382275 94345 94322 187381 231852 420552", "ice": "405632 405633 405634 263905 263925 263931 135446", "scrape": "348083 429148 391767 392055",
    "wind": "393003 407013 407014 400992 422863 422864 413854 182899 256862 135780", "train": "203175 199828 179349 9922 9923 204416 188240 407394 125841 125846 398077 234782 423357 402074",
    "fire": "423809 423810 386199 398448 434145 386385 422741 422851 418274 378633", "fireworks": "394174 422079 140721 140723 140726 349829 349814 349804 335983 349820",
    "clock": "426221 321582 337163 329047 256544", "crowd_gasp": "333412 333398 333396 333399 324895 188209 264376 324890 397317", "gasp": "65620 363586 344415",
    "crowd_cheer": "333420 139972 267247 267248 346689 403057 264377 400590", "children": "416703 184616 365632 135387 388252", "applause": "138113 241985", "crowd_murmur": "421168 340928 360702 23640 411542",
    "crowd_laugh": "346682 242240 242232", "sigh": "403936 318086 318084 318089 398944 340985", "sniff": "412537 218307 412854", "yawn": "422653 422652 202105 399634",
    "whoosh": "402238 402204 402203 402196 402197 402194 402262 402657 395368 398608", "sparkle": "424249 360835 351408 118978 399538 235460", "thump": "405705 133282 187136 346692 389999 336494",
    "cloth": "280205 208689 97167 381656", "bells": "235465 369506 261006 171037 245688", "electric": "341612 341609 370339 234882 316682", "wood": "95264 13837 427393 398919", "squeak": "154381 288941 217767 201285",
    "goose": "405500 393652 389302", "box": "396428 215473 334214", "horse": "322448 275388 397236",
}


def main():
    meta, dry = Path(sys.argv[1]), "--dry" in sys.argv
    info = {}
    for s in ("dev", "eval"):
        for k, v in json.loads((meta / f"{s}_clips_info_FSD50K.json").read_text("utf-8")).items():
            info[k] = (s, v)
    jobs = []
    for role, ids in WANT.items():
        for i in ids.split():
            s, v = info[i]
            if "publicdomain/zero" not in v["license"]:
                print("not CC0, left out:", role, i, v["license"]); continue
            jobs.append((role, i, f"clips/{s}/{i}.wav", v))
    req = urllib.request.Request(f"https://huggingface.co/api/datasets/Fhrozen/FSD50k/paths-info/{SHA}", data=json.dumps({"paths": [j[2] for j in jobs]}).encode(), headers={**UA, "Content-Type": "application/json"})
    P = {x["path"]: x for x in json.loads(urllib.request.urlopen(req, timeout=60).read())}
    size = {}
    for role, i, p, v in jobs:
        size.setdefault(role, []).append((i, P[p]["size"]))
    print(f"{len(jobs)} clips, {sum(x['size'] for x in P.values()) / 1e6:.0f} MB")
    print("; ".join(f"{r} {sum(b for _, b in q) / 1e6:.1f}" for r, q in size.items()))
    big = sorted(((b, r, i) for r, q in size.items() for i, b in q), reverse=True)[:12]; print("largest:", [(r, i, round(b / 1e6, 1)) for b, r, i in big])
    if dry:
        return
    have = known()

    def one(j):
        role, i, p, v = j; dst = Path("src/fsd50k") / role / f"{i}.flac"
        if (AUDIO / dst).exists() and dst.as_posix() in have:
            return 0
        url = f"https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/{SHA}/{p}"
        d = get(url); want = (P[p].get("lfs") or {}).get("oid")
        if want and hashlib.sha256(d).hexdigest() != want:
            raise ValueError("hash " + url)
        if dst.as_posix() not in have:
            licence_line(dst.as_posix(), url, v["uploader"] + " (freesound.org user)", "CC0-1.0", CC0, hashlib.sha1(d).hexdigest(), f"FSD50K clip {i}, original page freesound.org/s/{i}, title: {v['title']}")
        return to_flac(d, AUDIO / dst)
    with ThreadPoolExecutor(8) as ex:
        tot = sum(ex.map(one, jobs))
    print(f"on disk {tot / 1e6:.0f} MB")


if __name__ == "__main__":
    main()
