"""open the saved scene, change ONLY SPARKS_Filaments attributes 'frame' and 'glow'.alpha of the listed sparks (+ KATANA tip fix in S08), save. args: SHOT test|save"""
import sys, os, time; sys.path.insert(0,'core'); from common import *
import numpy as np
sh, mode = args()[:2]; GONE=[209]; GROUPS=[2456,2860,1191,1703,2972,1374,947,1599,853,2879,1406]

assert sh=='S08', 'S09 is done'
bpy.ops.wm.open_mainfile(filepath=P('render','scenes',sh+'.blend')); s=bpy.context.scene      # in place, so every relative path stays right
def ext():
    d={}
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type=='MESH_CACHE': d[f'mc|{o.name}|{m.name}']=m.filepath
    for n in ('images','volumes','cache_files','libraries','sounds','fonts','movieclips'):
        for x in getattr(bpy.data,n):
            if x.filepath and x.filepath!='<builtin>' and not getattr(x,'packed_file',None) and getattr(x,'source','FILE')!='GENERATED': d[f'{n}|{x.name}']=x.filepath
    return d
E0=ext()
Z=np.load(P('work','SPARKS',f'idn_{sh}.npz')); K,FR=Z['K'],Z['FR'].astype(int); birth,death,NP,pos=Z['birth'],Z['death'],int(Z['NP']),Z['pos']; dt=Z['grid'][1]
o=next(o for o in s.objects if o.name.startswith('SPARKS_Filaments')); me=o.data; n=len(me.vertices); co=np.zeros(n*3,np.float32); me.vertices.foreach_get('co',co); assert n==9*len(K) and np.array_equal(co,Z['co'].ravel()), 'mesh is not the known one'
fr=np.zeros(n,np.float32); me.attributes['frame'].data.foreach_get('value',fr); gl=np.zeros(n*4,np.float32); me.attributes['glow'].data.foreach_get('color',gl); gl=gl.reshape(-1,4); fr0,gl0=fr.copy(),gl.copy()
def poly(m): return np.repeat(m,9)
off=np.zeros(len(K),bool); drop=[]
for p in GROUPS+GONE:
    kids=np.nonzero(np.abs(birth[NP:]-death[p])<1e-12)[0]+NP; assert len(kids)>=3, p
    if p not in GONE:                                      # keep the one branch that flies on straight: the clean single streak
        i=int(death[p]/dt)+1; q=min(i+12,pos.shape[1]-1); v=pos[p,i-1]-pos[p,i-8]; v/=np.linalg.norm(v); w=pos[kids,q]-pos[kids,i+1]; c=(w@v)/np.linalg.norm(w,axis=1); k=kids[np.argmax(c)]; print('group',p,'keep',k,'cos %.3f'%c.max()); kids=kids[kids!=k]
    off|=np.isin(K,kids)
if sh=='S08':
    fr[poly(off)]=-999.; m=(K==209); a=np.clip((52-FR)/6.,0,1); gl[poly(m),3]*=np.repeat(a,9)[poly(m)]; fr[poly(m&(FR>=52))]=-999.      # the brow spark dies before it reaches the face
else:
    u=np.clip((FR-9)/16.,0,1); u=u*u*(3-2*u); m=off&(FR<25); gl[poly(m),3]*=np.repeat(u,9)[poly(m)]; fr[poly(off&(FR<=9))]=-999.
ch=np.unique(np.concatenate([fr0[fr!=fr0],fr0[(gl!=gl0).any(1)]])).astype(int); print('CHANGED FRAMES',sh,ch.tolist(),'polylines',int(((fr!=fr0)|(gl!=gl0).any(1)).sum()//9))
me.attributes['frame'].data.foreach_set('value',fr); me.attributes['glow'].data.foreach_set('color',gl.ravel()); me.update()
if sh=='S08':
    sys.path.insert(0,P('work','KATANA')); import tip_fix; tip_fix.fix()
for o in bpy.data.objects:
    for m in o.modifiers:
        if m.type=='MESH_CACHE': m.filepath='//..\\cache\\'+os.path.basename(m.filepath.replace('\\','/'))
def chk(tag):
    e=ext(); miss=[(k,v) for k,v in e.items() if not os.path.exists(bpy.path.abspath(v))]; print('PATHS',tag,'n',len(e),'cache',sum(k[:3]=='mc|' for k in e),'changed',[(k,E0.get(k),v) for k,v in e.items() if E0.get(k)!=v][:4],'missing',len(miss),miss[:4]); return not miss
ok=chk('before save')
if mode=='test':
    gpu(s); r=s.render; r.resolution_percentage=50; s.cycles.samples=24; r.use_border=r.use_crop_to_border=True; im=r.image_settings
    im.media_type='IMAGE'; im.file_format='PNG'; im.color_mode='RGB'
    for f,b in ({'S08':[(48,(.3,.2,1,.8)),(56,(.3,.2,1,.8)),(64,(.3,.2,1,.8)),(4,(.35,.45,.95,1))],'S09':[(3,(0,.3,1,.85)),(18,(0,.3,1,.85))]}[sh]):
        r.border_min_x,r.border_min_y,r.border_max_x,r.border_max_y=b; s.frame_set(f); t=time.time(); r.filepath=P('stills','SPARKS',f'{sh}_fix_{f:04d}.png'); bpy.ops.render.render(write_still=True); print('STILL',r.filepath,round(time.time()-t))
else:
    out=P('render','scenes',sh+'.blend'); tmp=out[:-6]+f'_tmp{os.getpid()}.blend'; bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True,copy=True,relative_remap=False); bpy.ops.wm.open_mainfile(filepath=tmp); chk('reopened'); os.replace(tmp,out); print('SAVED',out,os.path.getsize(out)>>20,'MB')
