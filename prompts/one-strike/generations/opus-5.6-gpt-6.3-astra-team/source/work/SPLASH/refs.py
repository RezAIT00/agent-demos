import requests,sys,time
H={'User-Agent':'reference-image-fetcher/1.0 (python-requests)'}
out='assets/splash_ref';n=0
def get(u,**k):
    for t in range(4):
        r=requests.get(u,headers=H,timeout=30,**k)
        if r.status_code!=429: return r
        time.sleep(int(r.headers.get('retry-after') or 10)+2)
    return r
for q in sys.argv[1:]:
    r=get('https://commons.wikimedia.org/w/api.php',params=dict(action='query',generator='search',gsrsearch=q,gsrnamespace=6,gsrlimit=6,prop='imageinfo',iiprop='url|mime',iiurlwidth=960,format='json',maxlag=5))
    if r.status_code!=200: print(q,r.status_code); break
    for p in r.json().get('query',{}).get('pages',{}).values():
        i=p['imageinfo'][0]
        if i['mime'] not in('image/jpeg','image/png'): continue
        d=get(i['thumburl'])
        if d.status_code==200 and len(d.content)>5000:
            open(f'{out}/{n:02d}.jpg','wb').write(d.content);print(n,p['title'],flush=True);n+=1
        time.sleep(1.5)
    time.sleep(5)
