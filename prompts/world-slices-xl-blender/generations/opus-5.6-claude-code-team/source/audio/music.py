"""Music shortlist: Scott Buckley, CC BY 4.0, fetched from archive.org and Wikimedia Commons (open APIs)."""
import json,os,re,time,urllib.request,urllib.parse
UA={"User-Agent":"Mozilla/5.0"}
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"downloads","music")
IA={"Scott_Buckley-juggernaut":"Juggernaut.mp3","Scott_Buckley-into-the-unknown":"IntoTheUnknown.mp3","age-of-wonder":"AgeOfWonder.mp3","last-and-first-light":"LastAndFirstLight.mp3"}
CM=["Catalyst","Born Of The Sky","Helios","Machina","Precipice","Pathfinder","The Restoration (Monomyth 12)","The Distant Sun (Monomyth 1)","Incredulity","Crusader","Where Stars Fall","Penumbra"]
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=90)
rows=[]
def save(u,fn):
    p=os.path.join(OUT,fn)
    if not os.path.exists(p) or os.path.getsize(p)<10000:
        b=get(u).read(); open(p,"wb").write(b); time.sleep(1.5)
    return p
for i,f in IA.items():
    try:
        m=json.load(get("https://archive.org/metadata/"+i))["metadata"]
        p=save(f"https://archive.org/download/{i}/{f}",f)
        rows.append(dict(file=p,title=m.get("title"),author=m.get("creator"),licence=m.get("licenseurl"),link="https://archive.org/details/"+i))
    except Exception as e: print("ERR",i,e)
for t in CM:
    try:
        q={"action":"query","format":"json","titles":f"File:Scott Buckley - {t}.oga","prop":"imageinfo","iiprop":"url|size|extmetadata"}
        pg=next(iter(json.load(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(q)))["query"]["pages"].values()))
        ii=pg["imageinfo"][0]; md=ii["extmetadata"]
        p=save(ii["url"],re.sub(r"[^A-Za-z0-9]+","",t)+".oga")
        rows.append(dict(file=p,title=t,author="Scott Buckley",licence=md.get("LicenseUrl",{}).get("value") or md["LicenseShortName"]["value"],link=ii["descriptionurl"]))
    except Exception as e: print("ERR",t,e)
json.dump(rows,open(os.path.join(OUT,"..","..","music_candidates.json"),"w"),indent=1)
for r in rows: print(os.path.basename(r["file"]),os.path.getsize(r["file"])//1000,"kB",r["licence"])
