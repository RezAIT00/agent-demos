import json, pathlib, requests, hashlib, shutil, concurrent.futures
P=pathlib.Path
d=P("downloads/sound")
w=P("../world slices xl/audio")
lib=json.loads((w/"downloads/rezsfx/field.json").read_text(encoding="utf8"))["sounds"]
src=json.loads((w/"credits.json").read_text(encoding="utf8"))
def fetch(pair):
 k,i=pair
 s=next(a for a in lib if a["id"].endswith("-"+str(i)))
 p=d/(k+".ogg")
 if not p.exists():
  r=requests.get("https://raw.githubusercontent.com/RezAIT00/rezsfx/v1.3.0/packs/field/"+s["file"],timeout=25)
  assert r.ok,(r.status_code,i)
  assert hashlib.sha256(r.content).hexdigest()==s["sha256"]
  p.write_bytes(r.content)
 return k,[s["title"],s["creator"],s["sourceUrl"]]
a={'whale':['Humpback whale moo','Glacier Bay National Park and Preserve, US National Park Service','https://commons.wikimedia.org/wiki/File:Humpback_whale_moo.ogg'],'box':['Sankyo music box, isolated tine only','andreauomogatto','https://freesound.org/s/564586/']}
shutil.copy('{{EARLIER_FILM_2}}/audio/downloads/564586.mp3',d/'box.mp3')
for k,i in dict(canvas=57280,oar=588307,splash=442773,bubble=634225,sea=520239,fall=690223,ice=271008,bird=524526,frog=342191,sand=825860,fire='Fires Burns',hit='BODY FALL',rock=438681,air=422513,thunder=840628).items():
 s=next(x for x in src if str(i) in x["file"] or str(i) in x["title"])
 assert s['licence'].startswith('CC0')
 shutil.copy(w/s["file"],d/(k+".mp3"))
 a[k]=[s["title"],s["author"],s["link"]]
with concurrent.futures.ThreadPoolExecutor(4) as pool:
 for f in concurrent.futures.as_completed([pool.submit(fetch,x) for x in dict(drop=273331,rain=236292,cello=257996,string=141524,glass=396423,bell=426216,gear=147589,creak=159729,clock=418896).items()]):
  try:k,s=f.result();a[k]=s
  except Exception as e:print(e)
(d/"sources.json").write_text(json.dumps(a,indent=2))
