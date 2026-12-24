import json,urllib.request as u,urllib.parse as p,time
k=0;seen=set()
for q in ["Metropolitan Museum gusoku armor","tosei gusoku do cuirass","kusazuri","dō maru armour lacing kebiki odoshi","agemaki armour back","okegawa do"]:
    r=u.urlopen(u.Request("https://commons.wikimedia.org/w/api.php?"+p.urlencode(dict(action="query",format="json",generator="search",gsrsearch=q,gsrnamespace=6,gsrlimit=8,prop="imageinfo",iiprop="url|mime",iiurlwidth=800)),headers={"User-Agent":"refviewer/1.0"}),timeout=20)
    for pg in json.load(r).get("query",{}).get("pages",{}).values():
        i=pg["imageinfo"][0]
        if i["mime"]!="image/jpeg" or pg["title"] in seen or k>=24: continue
        seen.add(pg["title"])
        try: d=u.urlopen(u.Request(i["thumburl"],headers={"User-Agent":"refviewer/1.0"}),timeout=20).read()
        except Exception as e: print(e); time.sleep(1); continue
        open(f"assets/ref_cuirass/{k:02d}.jpg","wb").write(d);print(k,pg["title"].encode('ascii','replace'),flush=True);k+=1
