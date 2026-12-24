import urllib.request, json, urllib.parse,re,sys,time
UA={'User-Agent':'ref-fetch/1.0 (generic client)'}
def g(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=25).read()
n=0;seen=set()
for q in ['kabuto','suji kabuto','suji-bachi','Japanese helmet Met DP','kabuto wakidate horns','Japanese armor odoshi','shikoro','maedate']:
    u='https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&gsrsearch='+urllib.parse.quote(q)
    try: r=json.loads(g(u))
    except Exception as e: print(q,e); continue
    for p in r.get('query',{}).get('pages',{}).values():
        i=p['imageinfo'][0]; t=re.sub(r'[^A-Za-z0-9]+','_',p['title'])[5:50]
        if t in seen or not i.get('thumburl') : continue
        seen.add(t)
        try: open(f'assets/kabuto_ref/{n:02d}_{t}.jpg','wb').write(g(i['thumburl'])); print(n,t,i['extmetadata'].get('LicenseShortName',{}).get('value')); n+=1
        except Exception as e: print(t,e)
        time.sleep(.3)
