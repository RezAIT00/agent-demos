"""Fetch objaverse metadata for LVIS categories, keep only CC0/CC-BY, write ov_index.json. usage: ov_meta.py outdir cat1 cat2..."""
import sys,gzip,json,os,urllib.request,concurrent.futures as cf
out=sys.argv[1]; cats=sys.argv[2:]
l=json.load(gzip.open(out+'/lvis.json.gz'));p=json.load(gzip.open(out+'/paths.json.gz'))
need={}
for c in cats:
    for u in l[c]: need.setdefault(p[u].split('/')[1],{})[u]=c
print('shards',len(need),'uids',sum(map(len,need.values())))
idxf=out+'/ov_index.json'
idx=json.load(open(idxf)) if os.path.exists(idxf) else {}
def get(s):
    want={u:c for u,c in need[s].items() if u not in idx}
    if not want: return {}
    b=f'https://huggingface.co/datasets/allenai/objaverse/resolve/main/metadata/{s}.json.gz'
    for k in range(3):
        try:
            d=json.loads(gzip.decompress(urllib.request.urlopen(urllib.request.Request(b,headers={'User-Agent':'python'}),timeout=120).read())); break
        except Exception as e: err=e
    else: print('fail',s,err); return {}
    r={}
    for u,c in want.items():
        a=d.get(u)
        if a: r[u]=dict(cat=c,name=a['name'],lic=a.get('license'),by=a['user']['username'],url=a['viewerUrl'],faces=a.get('faceCount'),verts=a.get('vertexCount'),likes=a.get('likeCount'),views=a.get('viewCount'),anim=a.get('animationCount'),desc=(a.get('description') or '')[:400],tags=[t['name'] for t in a.get('tags',[])],size=(a.get('archives',{}).get('glb') or {}).get('size'),tex=(a.get('archives',{}).get('glb') or {}).get('textureMaxResolution'),thumb=(sorted(a['thumbnails']['images'],key=lambda i:abs(i['width']-256)) or [{}])[0].get('url'),path=p[u])
    return r
with cf.ThreadPoolExecutor(12) as ex:
    for r in ex.map(get,sorted(need)): idx.update(r)
json.dump(idx,open(idxf,'w'))
print('indexed',len(idx))
