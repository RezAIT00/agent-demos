"""Poly Haven fetch (CC0). ph.py model|tex outdir res name...   models: .blend + textures; tex: diff/nor_gl/rough(/disp) jpg"""
import sys,os,json,urllib.request,concurrent.futures as cf
k,out,res=sys.argv[1:4];H={'User-Agent':'python-assets'}
def J(u): return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=60).read())
def D(u,f):
    if os.path.exists(f): return 0
    os.makedirs(os.path.dirname(f),exist_ok=True);b=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=300).read();open(f,'wb').write(b);return len(b)
def one(n):
    try:
        j=J('https://api.polyhaven.com/files/'+n);jobs=[]
        if k=='model':
            r=res if res in j['blend'] else sorted(j['blend'])[0];b=j['blend'][r]['blend'];d=f'{out}/{n}'
            jobs.append((b['url'],f'{d}/{n}.blend'));jobs+=[(v['url'],f'{d}/{p}') for p,v in b.get('include',{}).items()]
        else:
            for m,al in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp'),('arm','arm')):
                if m in j and (m!='arm'):
                    rr=res if res in j[m] else sorted(j[m])[0];jobs.append((j[m][rr]['jpg']['url'],f'{out}/{n}_{al}.jpg'))
        return n,sum(D(*x) for x in jobs)
    except Exception as e: return n,repr(e)
with cf.ThreadPoolExecutor(8) as ex:
    for n,s in ex.map(one,sys.argv[4:]): print(n,s if isinstance(s,str) else f'{s/1e6:.1f}MB')
