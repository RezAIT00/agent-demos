"""Download public Freesound CC0 preview recordings and Salamander Yamaha C5 samples."""
from pathlib import Path
import requests,json,sys,re,time
from concurrent.futures import ThreadPoolExecutor
here=Path(__file__).resolve().parent/'sources'
choices=json.loads((here/'choices.json').read_text())
items={'drip':'75345','wings':'467294','wings_b':'240469','straw':'542690','leaves':'405140','wind':'606960','grove':'753418','chirp':'812030','switch':'690300','creak':'506665','wings_c':'655322','trill':'854986','flap':'240476','call':'812035'}
tones='C2 Ds2 Fs2 A2 C3 Ds3 Fs3 A3 C4 Ds4 Fs4 A4 C5 Ds5 Fs5'.split()
def one(name):
    if name in items:
        fields=choices[items[name]]
        assert fields['licence']=='Creative Commons 0'
        urls=[fields['ogg'].replace('-lq.', '-hq.'),fields['mp3'].replace('-lq.', '-hq.'),fields['ogg'],fields['mp3']]
        meta=dict(id=fields['id'],title=fields['title'],artist=fields['username'],licence='CC0 1.0',page='https://freesound.org/people/%s/sounds/%s/'%(fields['username'],fields['id']),description=fields['description'])
    else:
        urls=['https://tonejs.github.io/audio/salamander/'+name+'.mp3']
        meta=dict(title='Salamander Grand Piano '+name,artist='Alexander Holm',licence='CC BY 3.0',page='https://github.com/Tonejs/audio/blob/master/salamander/README')
    for url in urls:
        path=here/(name+'.'+url.split('.')[-1])
        try:
            if not path.exists():
                resp=requests.get(url,timeout=16)
                if resp.status_code!=200 or len(resp.content)<600 or resp.content.startswith(b'<'): continue
                path.write_bytes(resp.content)
            meta.update(file=path.name,media=url)
            (here/(name+'.json')).write_text(json.dumps(meta,indent=1))
            print(name,path.stat().st_size,url,flush=True)
            return
        except Exception as e:print(name,str(e)[:160],flush=True)
    print('FAILED',name,flush=True)
with ThreadPoolExecutor(max_workers=3) as ex:
    list(ex.map(one,sys.argv[1:] or [*items,*tones]))
