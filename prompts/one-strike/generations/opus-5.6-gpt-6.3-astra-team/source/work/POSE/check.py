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
s=bpy.context.scene; s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=720; s.render.resolution_y=600; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.show_shadows=False; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); s.display.render_aa='8'
cols=dict(CUIRASS=(.55,.6,.75,1),LEGS=(.75,.6,.45,1),SLEEVES=(.5,.7,.5,1),CLOTH=(.35,.3,.4,1),KABUTO=(.6,.6,.6,1),MASK=(.8,.35,.3,1),HANDS=(.8,.75,.5,1),KATANA=(.9,.9,.95,1),HAIR=(.8,.8,.75,1))
for w in 'AB':
    for o in ob[w]: o.color=cols.get(o.get('part'),(.9,.1,.9,1))
A_=json.load(open('core/anchors.json')); V=[]
if P_=='CLASH': V=[(0,0,1.05,3.1,az) for az in (-12,40,-60,150)]+[(-.6,0,.95,2.2,20),(.6,0,.95,2.2,-20)]
else: V=[(A_[w+'_'+P_]['pelvis'][0],0,.9,3.3,az) for w in 'AB' for az in (0,65,-65)]
for i,(cx,cy,cz,d,az) in enumerate(V): t=math.radians(az); camera((cx+d*math.sin(t),cy-d*math.cos(t),cz+.12),(cx,cy,cz),50); render(f'work/POSE/v/ck_{P_}_{i}.png')
