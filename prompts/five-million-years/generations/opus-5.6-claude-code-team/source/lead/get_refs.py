"""Reference photographs from Wikimedia Commons (looked at only, never used in the film)."""
import urllib.request, urllib.parse, json, os, re, time
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','refs')
UA={'User-Agent':'reference-image-fetcher/1.0 (personal study)'}
Q={'borabora':'Bora Bora aerial lagoon','moorea':'Moorea aerial','tetiaroa':'Tetiaroa atoll aerial','tupai':'Tupai atoll aerial','surtsey':'Surtsey eruption 1963',
'napali':'Na Pali coast aerial helicopter','anak':'Anak Krakatau eruption','reefsurf':'reef surf aerial breaking waves atoll','kilauea':'Kilauea ocean entry lava aerial','hunga':'Hunga Tonga eruption surtseyan','ocean':'aerial ocean surface waves helicopter whitecaps','teahupoo':'Teahupoo aerial'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
src=[]
for k,q in Q.items():
    try:
        u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=7,prop='imageinfo',iiprop='url|extmetadata|size',iiurlwidth=1280))
        r=json.loads(get(u))
        for i,p in enumerate(r.get('query',{}).get('pages',{}).values()):
            ii=p['imageinfo'][0]
            f=f'{k}_{i}.jpg'
            open(os.path.join(OUT,f),'wb').write(get(ii.get('thumburl',ii['url'])))
            src.append(f"{f} | {p['title']} | {ii['descriptionurl']} | {ii['extmetadata'].get('LicenseShortName',{}).get('value')}")
            time.sleep(1.0)
    except Exception as e: print(k,e)
open(os.path.join(OUT,'SOURCES_lead.txt'),'w',encoding='utf8').write('\n'.join(src))
print(len(src))
