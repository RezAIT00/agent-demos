import time,json,urllib.request,urllib.parse
def g(u):
    time.sleep(4)
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'refs-fetch/1.0 (generic client)'}),timeout=20).read()
for tag,q in [('waraji','straw sandals Japan waraji'),('warajiB','incategory:Waraji'),('suneate','incategory:Suneate'),('suneateB','suneate samurai armor shin'),('haidate','haidate samurai'),('gusoku','gusoku armor Metropolitan Museum')]:
    try:
        d=json.loads(g('https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url&iiurlwidth=1000&gsrsearch='+urllib.parse.quote(q)))
    except Exception as e:
        print(tag,e); break
    for k,p in enumerate(d.get('query',{}).get('pages',{}).values()):
        try:
            u=p['imageinfo'][0]['thumburl']; open(f'{tag}_{k}.jpg','wb').write(g(u)); print(tag,k,p['title'])
        except Exception as e: print(tag,k,p['title'],e)
