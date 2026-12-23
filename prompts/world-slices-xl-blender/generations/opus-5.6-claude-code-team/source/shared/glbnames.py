"""python -I shared/glbnames.py folder...   names inside GLBs (nodes, meshes, materials, textures, asset info): spot re-uploaded commercial or game models"""
import sys,os,json,struct,glob
for d in sys.argv[1:]:
    cr={}
    p=os.path.join(d,'credits.json')
    if os.path.exists(p): cr=json.load(open(p,encoding='utf8'))
    for f in sorted(glob.glob(os.path.join(d,'*.glb'))):
        with open(f,'rb') as h:
            h.read(12);n,t=struct.unpack('<II',h.read(8));j=json.loads(h.read(n))
        k=os.path.basename(f)[:-4];c=cr.get(k,{});u=lambda key:sorted({str(x.get('name','')) for x in j.get(key,[])})
        print('\n##',os.path.basename(f),'|',c.get('asset'),'|',c.get('author'),'|',c.get('license'));a=j.get('asset',{});print('  asset',{q:a[q] for q in a if q!='version'}if a else '')
        for key,m in(('nodes',26),('materials',30),('images',14),('textures',6),('animations',6)):
            s=[x for x in u(key) if x and not x.startswith('Object_')]
            if s: print('  %s(%d):'%(key,len(s)),', '.join(s)[:620])
