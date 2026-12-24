"""check.py -- POSE : one run = hit list for both fighters + 6 workbench views (saves queue places)"""
import sys; sys.path.insert(0,'core'); sys.argv=sys.argv[:]
src=open('work/POSE/hit.py').read().split("pair=args()")[0]; exec(src)
P_=args()[0]; reset(); ob={}
for w in 'AB': ob[w]=list(samurai.load(w,P_).all_objects)
dg=bpy.context.evaluated_depsgraph_get()
for w in 'AB':
    sel=[o for o in ob[w] if o.type=='MESH' and not o.hide_render and o.get('part') not in ('CLOTH',None,'HANDS') and any(re.search(p,grp(o)) for p in A+B)]; tr={o:bvh(o,dg) for o in sel if len(o.data.polygons)<400000}; out=[]
    for i,a in enumerate(sel):
        for b in sel[i+1:]:
            if a in tr and b in tr and tr[a][0] and tr[b][0] and a.get('part')!=b.get('part'):
                n=len(tr[a][0].overlap(tr[b][0]))
                if n>100: out.append((n,grp(a),grp(b)))
    print('HIT',w,P_); [print('HIT  ',*x) for x in sorted(out,reverse=True)[:9]]
