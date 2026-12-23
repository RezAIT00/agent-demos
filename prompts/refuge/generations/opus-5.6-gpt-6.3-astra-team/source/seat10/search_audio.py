from pathlib import Path
import re,json,requests,html,time,sys
from concurrent.futures import ThreadPoolExecutor
here=Path(__file__).resolve().parent/'sources'
here.mkdir(exist_ok=True)
def search(q):
    out=[]
    try:
        r=requests.get('https://freesound.org/search/',params={'q':q,'f':'license:"Creative Commons 0"'},timeout=15)
        for part in r.text.split('data-sound-id=')[1:]:
            fields={k:html.unescape(v) for k,v in re.findall(r'data-([a-z\d\-]+)="([^"]*)"',part)}
            text=html.unescape(' '.join(re.sub('<[^>]+>',' ',part.split('tabindex="0">',1)[-1]).split()))
            license=re.search(r'title="License: ([^"]+)"',part)
            if not license or license[1]!='Creative Commons 0' or re.search(r'ai.generated|generated.by.ai|synthesized|synthesised|elevenlabs|generative|generated using',text,re.I): continue
            fields.update(id=part.split('"')[1],description=text[:720],licence=license[1],query=q)
            if 'mp3' in fields:out.append(fields)
    except Exception as e: print(str(e))
    return out
db=here/'choices.json'
saved=json.loads(db.read_text()) if db.exists() else {}
with ThreadPoolExecutor(max_workers=3) as ex:
    for items in ex.map(search,sys.argv[1:]):
        for f in items: saved[f['id']]=f
db.write_text(json.dumps(saved,indent=1))
print('total',len(saved))
