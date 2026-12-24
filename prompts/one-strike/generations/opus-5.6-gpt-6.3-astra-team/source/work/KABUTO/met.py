import urllib.request, json, os, sys, concurrent.futures as cf, urllib.parse
UA={'User-Agent':'Mozilla/5.0'}
def g(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=25).read()
B='https://collectionapi.metmuseum.org/public/collection/v1/'
seen=set()
for q in ['suji-bachi helmet kabuto','Japanese helmet suji-kabuto','kabuto buffalo horns','Armor gusoku']:
    r=json.loads(g(B+'search?hasImages=true&q='+urllib.parse.quote(q)))
    ids=(r['objectIDs'] or [])[:14]
    for i in ids:
        if i in seen: continue
        seen.add(i)
        try: o=json.loads(g(B+f'objects/{i}'))
        except Exception as e: print(i,e); continue
        if not o.get('primaryImageSmall') or 'Japan' not in o['culture']: continue
        t=o['title']; print(i,t[:60],o['objectDate'],len(o['additionalImages']),o['isPublicDomain'])
        try: open(f'assets/kabuto_ref/{i}.jpg','wb').write(g(o['primaryImageSmall']))
        except Exception as e: print(e)
