import urllib.request,urllib.parse,json,os,sys
UA={'User-Agent':'Mozilla/5.0 ref-fetch'}
out='assets/wet_ref'
qs=['water drops car paint','raindrops on car black','water droplets steel macro','raindrops car hood','water beads metal surface','rain drops lacquer']
seen=set();n=0
for q in qs:
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=6,prop='imageinfo',iiprop='url',iiurlwidth=1000))
    try:
        d=json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=20))
        for p in d.get('query',{}).get('pages',{}).values():
            t=p['title']
            if t in seen: continue
            seen.add(t); b=urllib.request.urlopen(urllib.request.Request(p['imageinfo'][0]['thumburl'],headers=UA),timeout=20).read()
            open(f'{out}/{n:02d}.jpg','wb').write(b); print(n,t); n+=1
    except Exception as e: print(q,e)
from PIL import Image
import glob
fs=sorted(glob.glob(out+'/[0-9]*.jpg'))
W=6; S=Image.new('RGB',(W*330,((len(fs)+W-1)//W)*250))
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB'); im.thumbnail((325,245)); S.paste(im,((i%W)*330,(i//W)*250))
S.save(out+'/sheet.png')
