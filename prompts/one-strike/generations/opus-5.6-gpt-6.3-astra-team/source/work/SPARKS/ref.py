import urllib.request,urllib.parse,json,re,os
D='assets/sparks_ref'
n=0
for q in ['grinding sparks','sparks steel angle grinder','flint and steel spark','ferrocerium sparks macro','welding sparks long exposure']:
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=4,prop='imageinfo',iiprop='url',iiurlwidth=1000,format='json'))
    r=urllib.request.Request(u,headers={'User-Agent':'generic-ref-client/1.0'})
    try: p=json.load(urllib.request.urlopen(r,timeout=20)).get('query',{}).get('pages',{})
    except Exception as e: print(q,e); continue
    for x in p.values():
        t=x['imageinfo'][0].get('thumburl')
        try:
            b=urllib.request.urlopen(urllib.request.Request(t,headers={'User-Agent':'generic-ref-client/1.0'}),timeout=20).read()
            open(f"{D}/{n:02d}_{re.sub('[^A-Za-z0-9]+','_',x['title'][5:45])}.jpg",'wb').write(b); print(n,x['title']); n+=1
        except Exception as e: print(t,e)
