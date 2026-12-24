import json,urllib.request,urllib.parse,sys,os
def g(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=20).read()
B='https://collectionapi.metmuseum.org/public/collection/v1/'
seen=set()
for q in ['suneate','haidate','shin guards Japanese armor','waraji','tabi','straw sandals Japan','Armor (Gusoku)']:
    try: ids=json.loads(g(B+'search?hasImages=true&q='+urllib.parse.quote(q)))['objectIDs'] or []
    except Exception as e: print(q,e); continue
    n=0
    for i in ids[:14]:
        if i in seen: continue
        seen.add(i)
        try:o=json.loads(g(B+f'objects/{i}'))
        except Exception as e: continue
        if not o.get('isPublicDomain') or 'Japan' not in o.get('culture','')+o.get('country',''): continue
        print(q,'|',i,o['title'][:60],o['objectDate'],len(o['additionalImages']))
        us=[o['primaryImageSmall']]+[a.replace('/original/','/web-large/') for a in o['additionalImages'][:5]]
        for k,u in enumerate(us):
            try: open(f'{i}_{k}.jpg','wb').write(g(u))
            except Exception as e: pass
        n+=1
        if n>=4: break
