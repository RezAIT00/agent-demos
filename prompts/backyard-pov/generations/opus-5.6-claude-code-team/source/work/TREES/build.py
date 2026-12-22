"""Builds publish/TREES.blend (or --out path). python tools/q.py cpu -- blender -b -Y --factory-startup --python work/TREES/build.py -- [--out work/TREES/test.blend]"""
import bpy, sys, os, time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import shootlib as SL
t0=time.time(); av=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []; OUT=os.path.join(R,av[av.index("--out")+1]) if "--out" in av else os.path.join(R,"publish","TREES.blend")
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version=0; sc=bpy.context.scene; sc.render.fps=30; sc.frame_start,sc.frame_end=1,1800
TOP=bpy.data.collections.new("TREES"); sc.collection.children.link(TOP)
def add(name,me,col=TOP): o=bpy.data.objects.new(name,me); col.objects.link(o); return o
DIS=bpy.data.images.load(os.path.join(AST,"ph","tree_bark_03","tree_bark_03_Displacement_2k.png")); DIS.colorspace_settings.name="Non-Color"; dw,dh=DIS.size; dpx=np.empty(dw*dh*4,np.float32); DIS.pixels.foreach_get(dpx); dpx=dpx.reshape(dh,dw,4)[...,0]; bpy.data.images.remove(DIS); dpx=(dpx-dpx.mean())/(dpx.std()*4)
def disp(u,v): return dpx[(np.floor(v*dh).astype(int))%dh,(np.floor(u*dw).astype(int))%dw]
SUNV=np.array(wind.DIR)*0; _a,_e=math.radians(L.SUN["azimuth_deg_left_of_Y"]),math.radians(L.SUN["elevation_deg"]); SUNV=np.array([-math.sin(_a)*math.cos(_e),math.cos(_a)*math.cos(_e),math.sin(_e)])
HL=np.array(L.HERO_TREE["low_branch"])
def wood(D,name,mat,moss_side=None,trunk_tile=.72):
    P,par,r,tag,W,PH=[D[k] for k in ("P","par","r","tag","W","PH")]; N=len(P); kids=[[] for _ in range(N)]
    for i in range(1,N): kids[par[i]].append(i)
    V=[];F=[];UV=[];A={k:[] for k in ("w","ph","rad","moss","scar","bud","pull")}; PU=D["pull"]; o=0; rng=np.random.default_rng(1); nh=np.linalg.norm(P-HL,axis=1)
    def put(v,f,u,w,ph,rad,moss=None,scar=None,bud=0.,pull=None):
        nonlocal o; n=len(v); V.append(v); F.extend(map(tuple,(f+o))); UV.append(u); A["w"].append(w); A["ph"].append(ph); A["rad"].append(rad); A["moss"].append(np.zeros(n) if moss is None else moss); A["scar"].append(np.zeros(n) if scar is None else scar); A["bud"].append(np.full(n,bud)); A["pull"].append(np.zeros(n) if pull is None else pull); o+=n
    def cuv(n,k,ur,v): j=np.arange(k); q=np.repeat(np.arange(n-1),k); jj=np.tile(j,n-1); return np.stack([np.stack([jj/k*ur,v[q]],1),np.stack([(jj+1)/k*ur,v[q]],1),np.stack([(jj+1)/k*ur,v[q+1]],1),np.stack([jj/k*ur,v[q+1]],1)],1).reshape(-1,2)
    starts=[(0,None)]; cnt=0
    while starts:
        s,p=starts.pop(); ch=[s]; c=s; cnt+=1
        if cnt>200 and '--quick' in av: break
        while kids[c]:
            m=max(kids[c],key=lambda q:r[q]); starts+=[(q,c) for q in kids[c] if q!=m]; c=m; ch.append(c)
        idx=np.array(([p] if p is not None else [])+ch); Q=P[idx].copy(); rr=r[idx].copy()
        if p is not None and len(idx)>1:
            rr[0]=min(rr[1]*1.45,r[p]*.95); d=nrm(Q[1]-Q[0])       # collar: starts inside the parent, a bit thicker
            if len(idx)>2: rr[1]*=1.12
        if len(idx)<2: continue
        if p is None: trunk=(idx,Q,rr); continue
        R_=rr[1:].max(); near=nh[idx].min()<1.0
        if not near and R_<.004 and len(idx)>4: ks=np.r_[np.arange(0,len(idx)-1,2),len(idx)-1]; idx,Q,rr=idx[ks],Q[ks],rr[ks]
        k=16 if R_>.05 else 12 if R_>.025 else 8 if R_>.011 else 5 if R_>.0045 else 3
        if near: k=max(k,7)
        rr[-1]*=.55; v,f=tube(Q,rr*(1+(rng.normal(0,.05,len(rr)) if R_>.004 else 0)),k); ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; ur=max(1,round(2*math.pi*R_/trunk_tile)); w=W[idx].copy(); ph=PH[idx].copy()
        if p is not None: w[0]=W[p]; 
        # moss on top of thick limbs near the trunk
        vn=nrm(v-np.repeat(Q,k,0)); ms=np.clip(vn[:,2]*.8-.1,0,1)*np.clip((np.repeat(rr,k)-.022)/.03,0,1)*np.clip(1.4-np.repeat(ln,k),0,1)
        put(v,f,cuv(len(Q),k,ur,ln/trunk_tile),np.repeat(w,k,0),np.repeat(ph,k,0),np.repeat(rr,k),ms,pull=np.repeat(PU[idx],k))
    idx,Q,rr=trunk; g=ground.z(*Q[0][:2]); z=Q[:,2]; hero=name=="hero"; zc=2.75 if hero else 1.2
    zz=np.r_[np.arange(z[0],zc,.009 if hero else .015),]; C=np.stack([np.interp(zz,z,Q[:,0]),np.interp(zz,z,Q[:,1]),zz],1); rt=np.interp(zz,z,rr); k=120 if hero else 40; th=np.arange(k)*2*math.pi/k; TH,ZZ=np.meshgrid(th,zz); h=ZZ-g
    b=rt[:,None]*np.ones_like(TH); az=np.radians([-20,48,110,176,228,292]); am=np.array([1,.7,.9,1.1,.75,1.]) 
    b=b*(1+.20*np.exp(-np.maximum(h,0)/.20)+.03*np.sin(2*TH+h*1.3)+.022*np.sin(3*TH-h*2.1+1)+.012*np.sin(5*TH+h*3))
    for a_,m_ in zip(az,am): b+=rt[:,None]*.62*m_*np.exp(-np.maximum(h,0)/.17)*np.maximum(0,np.cos(TH-a_))**9
    ur=max(1,round(2*math.pi*rt.mean()/trunk_tile)); u_=TH/(2*math.pi)*ur; v_=(ZZ-zz[0])/trunk_tile; sc_=np.zeros_like(b)
    if hero:
        a0,z0=math.radians(-96),1.42; dx=((TH-a0+math.pi)%(2*math.pi)-math.pi)*b/.062; dz=(ZZ-z0)/.075; q=np.hypot(dx,dz)+.10*np.sin(3*np.arctan2(dz,dx)+1); b+=.020*np.exp(-((q-1.12)/.30)**2)-.016*np.clip(1.0-q,0,1)**.5*(q<1); sc_=np.clip((1.02-q)/.12,0,1)
        b+=disp(u_,v_)*.0125*(1-sc_)
    X=np.stack([C[:,0:1]+np.cos(TH)*b,C[:,1:2]+np.sin(TH)*b,ZZ],2).reshape(-1,3); n=len(zz); q=np.arange(n-1)[:,None]*k; j=np.arange(k); f=np.stack([q+j,q+(j+1)%k,q+k+(j+1)%k,q+k+j],2).reshape(-1,4)
    ms=np.clip(np.cos(TH-math.radians(-85 if hero else 100))*.62-.02+.55*np.exp(-np.maximum(h,0)/.28)-h*.17,0,1); w=np.stack([np.interp(zz,z,W[idx][:,a]) for a in range(3)],1); w[:,0]=.012*np.clip((zz-g)/6,0,1)**1.6*0; 
    put(X,f,cuv(n,k,ur,(zz-zz[0])/trunk_tile),np.repeat(w,k,0),np.zeros((n*k,3)),np.repeat(rt,k),ms.ravel(),sc_.ravel())
    m=z>zc-.12; v,f=tube(Q[m],rr[m],20); ln=(z[m]-zz[0])/trunk_tile; put(v,f,cuv(m.sum(),20,ur,ln),np.repeat(W[idx][m]*0,20,0),np.zeros((m.sum()*20,3)),np.repeat(rr[m],20))
    if hero:      # surface roots running out into the lawn
        for a_,m_ in zip(az,am):
            nn=26; s_=np.linspace(.08,.36+.40*m_,nn); wob=np.cumsum(rng.normal(0,.035,nn)); x_=Q[0,0]+np.cos(a_+wob*s_)*s_; y_=Q[0,1]+np.sin(a_+wob*s_)*s_; e=np.linspace(0,1,nn); rad=np.interp(e,[0,.4,1],[.085,.060,.030]); gz=np.array([ground.z(a,b_) for a,b_ in zip(x_,y_)]); zt=gz+np.interp(e,[0,.15,.35,.6,.85,1],[.070,.030,.006,-.010,-.022,-.04])-rad+.005*np.sin(e*13+m_*9)
            v,f=tube(np.stack([x_,y_,zt],1),rad*(1+.1*np.sin(e*23)),14); ln=np.linspace(0,1.2,nn); put(v,f,cuv(nn,14,1,ln),np.zeros((len(v),3)),np.zeros((len(v),3)),np.full(len(v),.08),np.clip(1.-np.repeat(e,14)*.5,0,1))
        # buds on the low branch: opposite pairs in the leaf axils, a big one at the tip
        for b_ in D["buds"]:
            i=int(b_[0])
            if nh[i]>1.15: continue
            d=nrm(b_[2:5]); a=nrm(np.cross(d,[0,0,1.])); L_=[(d,.0085,.0030)] if b_[1] else [(nrm(d+a*.8),.0048,.0019),(nrm(d-a*.8),.0048,.0019)]
            for dd,le,ra in L_: u=np.linspace(0,1,6); v,f=tube(P[i]+dd*(u*le+r[i]*.6)[:,None],ra*np.sin(np.clip(u*2.6+.45,0,3.12)),6); put(v,f,cuv(6,6,1,u),np.repeat(W[i][None],36,0),np.repeat(PH[i][None],36,0),np.full(36,.002),bud=1.,pull=np.full(36,PU[i]))
    me=mesh("TREES_"+name+"_wood",np.vstack(V),F,[mat],corner_uv=np.vstack(UV),attrs={k:np.concatenate(v).astype(np.float32) for k,v in A.items()}); ob=add("TREES_"+name+"_wood",me); mod(ob,wood_tree()); print(name,"wood verts",len(me.vertices),"faces",len(me.polygons),f"{time.time()-t0:.1f}s"); return ob
def quat(M):
    from mathutils import Matrix; return np.array([tuple(Matrix(m).to_quaternion()) for m in M.tolist()])
def leafpoints(D,name,sel,coll,offs=0.,flutter=1.):
    i=D["L_node"][sel]; Mx=np.array(D["L_M"][sel],float)
    if name=="hero_near":       # every fourth leaf round the held one hangs edge-on to him
        for n_,j_ in enumerate(np.flatnonzero(np.linalg.norm(D["L_pos"][sel]-HL,axis=1)<.55)[1::4]): t_=math.radians((62,-70,54,-58)[n_%4]); Mx[j_]=Mx[j_]@np.array([[math.cos(t_),0,math.sin(t_)],[0,1,0],[-math.sin(t_),0,math.cos(t_)]])
        print("edge-on leaves",n_+1)
    me=bpy.data.meshes.new("TREES_"+name); me.from_pydata(D["L_pos"][sel].tolist(),[],[]); A=lambda n,v,t=None:put_attr(me,n,v,t)
    A("w",D["W"][i].astype(np.float32)); A("ph",D["PH"][i].astype(np.float32)); A("size",D["L_size"][sel].astype(np.float32)); A("proto",D["L_proto"][sel].astype(np.int32)); A("pull",D["pull"][i].astype(np.float32)); A("tint",D["L_tint"][sel]); A("age",D["L_age"][sel]); A("lph",D["L_phase"][sel]); A("lfreq",D["L_freq"][sel])
    a=me.attributes.new("rot","QUATERNION","POINT"); a.data.foreach_set("value",quat(Mx).astype(np.float32).ravel()); ob=add("TREES_"+name,me); mod(ob,leaf_tree("TREES_LEAVES_"+name,coll,flutter)); print(name,int(np.sum(sel)),"leaves"); return ob
def protos(cname,make): c=bpy.data.collections.new(cname); [c.objects.link(bpy.data.objects.new(f"{cname}_{i:02d}",make(i))) for i in range(24)]; return c
# ---------- the leaf he takes
def hero_leaf(H,mat,pmat,bark):
    from mathutils import Matrix, Quaternion
    S=.095; C0=HL.copy(); y=nrm(np.array([-.16,.37,-.92])); z=np.array([-.35,.85,.40]); z=nrm(z-y*(z@y)); x=np.cross(y,z); q0=Matrix(np.stack([x,y,z],1).tolist()).to_quaternion()
    V,F,uv,d=blade(LEAVES["L010_1"],np.random.default_rng(4),hi=True,spacing=.032,holes=2,bites=1,curl=.55,fold=.13); cen=np.array([0,.45,0]); near=np.argmin(np.hypot(V[:,0],V[:,1]-.45)); cen[2]=V[near,2]; joint=(np.zeros(3)-cen)*S; V=(V-cen)*S
    me=mesh("TREES_hero_leaf",V,F,[mat],uv=uv,attrs=dict(dmg=d.astype(np.float32))); ob=add("TREES_hero_leaf",me); ob.rotation_mode="QUATERNION"
    grab=np.array([.001,.0209,0]); k0=ob.shape_key_add(name="Basis"); k1=ob.shape_key_add(name="pinch"); g_=np.exp(-((V[:,0]-grab[0])**2+(V[:,1]-grab[1])**2)/.013**2); Vp=V.copy(); Vp[:,2]=V[:,2]*(1-g_)+g_*0-.5*np.maximum(0,np.abs(V[:,0])-.012)*0+.10*(V[:,0]**2+(V[:,1]-grab[1])**2)/.05*(1-g_); k1.data.foreach_set("co",Vp.astype(np.float32).ravel())
    J=json.load(open(os.path.join(R,"core","leaf.json"))); f0,touch,last=J["first_frame"],J["touch"],J["last_held"]; FREE=bool(J.get("no_touch"));      # no_touch: nobody holds it, it only moves in the wind like its neighbours
    data=np.array(J["data"]); tip=int(H["low"][-1]); PT=H["P"][tip]; W,PH=H["W"][tip],H["PH"][tip]; ok=np.linalg.norm(data[0,:3]-C0)<.004 and abs(Quaternion(data[0,3:7]).dot(q0))>.999; print("leaf.json rest matches mine:",ok)
    json.dump(dict(blade_centre=C0.round(4).tolist(),normal=z.round(4).tolist(),tip=(C0+np.stack([x,y,z],1)@V[np.argmax(V[:,1])]).round(4).tolist(),petiole_blade=(C0+np.stack([x,y,z],1)@joint).round(4).tolist(),length=S,width=round(float(np.ptp(V[:,0])),4),object="TREES_hero_leaf in publish/TREES.blend",note="metres, world, at rest. local axes: +X across, +Y to the tip, +Z upper face, origin = blade centre. he sees the UNDERSIDE (-Z side)",centre=C0.round(4).tolist(),quat_wxyz=[round(a,5) for a in q0],petiole_joint=(C0+np.stack([x,y,z],1)@joint).round(4).tolist(),petiole_joint_local=joint.round(4).tolist(),twig_tip=PT.round(4).tolist(),tip_of_blade=(C0+np.stack([x,y,z],1)@V[np.argmax(V[:,1])]).round(4).tolist(),normal_upper=z.round(4).tolist(),blade_length=S,blade_width=round(float(np.ptp(V[:,0])),4),thickness=.0003,lowest_edge="the tip (local +Y)",outline_local=[[round(float(a),4) for a in r_] for r_ in V[:len(LEAVES["L010_1"]["hi"]):3]]),open(os.path.join(R,"work","TREES","hero_leaf.json"),"w"),indent=1)
    q=Quaternion; Fr=np.r_[np.arange(1,640,6),np.arange(640,1301),np.arange(1306,1801,6)]; r0=np.array(C0); rec=dict(loc=[],rot=[],pin=[],pull=[],hold=[],P0=[],T0=[],P1=[],T1=[]); T0r=nrm(PT-H["P"][H["par"][tip]]); jr=C0+np.stack([x,y,z],1)@joint; ss=lambda u:(lambda v:v*v*(3-2*v))(min(1,max(0,u)))
    for f in Fr:
        T=f/30; hold=0. if FREE else ss((f-968)/28) if f<=last else 1-ss((f-last-14)/50); sw=sway_np(T,PT,W,PH); s=wind.at(T-1/30,*PT[:2]); fl=(1-hold)*s*(.55 if FREE else 1.); e=(.30*fl*math.sin(T*19.1+1)+.35*fl**1.6*1.2,.36*fl*math.sin(T*23.7+2.2),.2*fl*math.sin(T*9.7)); qf=q((1,0,0),e[0])@q((0,1,0),e[1])@q((0,0,1),e[2])
        i=int(np.clip(f-f0,0,len(data)-1)); i=min(i,last-f0); tgt=data[i] if (ok and f>=touch and not FREE) else np.r_[C0,list(q0)]; dl=tgt[:3]-C0; dq=q(tgt[3:7]).normalized()@q0.inverted()
        if f>last and not FREE: u=(f-last)/30; am=math.exp(-u/.30)*math.cos(2*math.pi*2.2*u); dl=dl*am; ax,an=dq.to_axis_angle(); an=(an+math.pi)%(2*math.pi)-math.pi; dq=q(ax,an*am)
        rot=(dq@q0)@qf; j0=np.array(rot@Vector(joint.tolist())); base=C0+dl+(np.array((dq@q0)@Vector(joint.tolist())))+sw*(1-.999*hold); loc=base-j0 if fl>0 else C0+dl
        lo_,hi_=.35,1.; Lm=np.linalg.norm(jr-PT)*1.015; ln_=lambda k:np.linalg.norm(loc+j0-PT-sw*(1-.999*hold)-dl*k)
        if ln_(lo_)>Lm:          # the stalk does not stretch: the twig follows exactly as far as it must
            for _ in range(22): md=(lo_+hi_)/2; lo_,hi_=(md,hi_) if ln_(md)>Lm else (lo_,md)
        pull=dl*0. if FREE else dl*(hi_ if ln_(.35)>Lm else .35); off=sw*(1-.999*hold)+pull
        rec["loc"].append(loc); rec["rot"].append(list(rot)); rec["pin"].append(0. if FREE else ss((f-touch+4)/6) if f<=last else 1-ss((f-last)/5)); rec["pull"].append(pull); rec["hold"].append(hold*.999); rec["P0"].append(PT+off); rec["P1"].append(loc+j0); L_=np.linalg.norm(jr-PT); rec["T0"].append(T0r*L_*.9); rec["T1"].append(np.array(rot@Vector((0,1,-.25)))*L_*.8)
    R4=np.array(rec["rot"]); 
    for i in range(1,len(R4)):
        if R4[i]@R4[i-1]<0: R4[i]*=-1
    key(None,ob,"location",Fr,np.array(rec["loc"]).tolist()); key(None,ob,"rotation_quaternion",Fr,R4.tolist()); key(None,k1,"value",Fr,rec["pin"])
    n,k=16,8; u=np.linspace(0,1,n); rad=.0009*(1+.75*np.exp(-u*11)+.35*np.exp(-(1-u)*14)); th=np.arange(k)*2*math.pi/k; _,pf=tube(np.stack([u,u*0,u*0],1),1.,k); at=dict(u=np.repeat(u,k),ra=(rad[:,None]*np.cos(th)).ravel(),rb=(rad[:,None]*np.sin(th)).ravel()); pm=mesh("TREES_hero_petiole",np.repeat(PT[None],n*k,0)+np.random.default_rng(0).normal(0,1e-4,(n*k,3)),pf,[pmat],attrs={a:b.astype(np.float32) for a,b in at.items()}); po=add("TREES_hero_petiole",pm); m=mod(po,petiole_tree())
    for a in ("P0","T0","P1","T1"): key(None,minput(m,a),"value",Fr,np.array(rec[a]).tolist())
    for o in [o for o in TOP.objects if o.name in("TREES_hero_wood","TREES_hero_near","TREES_hero_leaves")]:
        m=o.modifiers[0]; sel=(Fr>=940)&(Fr<=1200); key(None,minput(m,"Pull"),"value",Fr[sel],np.array(rec["pull"])[sel].tolist()); key(None,minput(m,"Hold"),"value",Fr[sel],np.array(rec["hold"])[sel].tolist())
    dl=np.linalg.norm(np.diff(np.array(rec["loc"])[(Fr>=900)&(Fr<=1200)],axis=0),axis=1)*30; st=np.linalg.norm(np.array(rec["P1"])-np.array(rec["P0"]),axis=1); am_=np.degrees(2*np.arccos(np.clip(np.abs(R4@np.array(q0)),0,1))); lo=np.array(rec["loc"])-C0; w9=(Fr>=900)&(Fr<=1200); print("no_touch",FREE,"| 900-1200: max offset",np.linalg.norm(lo[w9],axis=1).max().round(4),"m, mean offset",np.linalg.norm(lo[w9],axis=1).mean().round(4),"max turn",am_[w9].max().round(1),"deg, max step per frame",(np.linalg.norm(np.diff(lo[w9],axis=0),axis=1).max()*1000).round(2),"mm | pinch",max(rec["pin"]),"pull",np.abs(np.array(rec["pull"])).max(),"hold",max(rec["hold"])); print("hero leaf: max speed 900-1200",round(dl.max(),3),"m/s at frame",int(Fr[(Fr>=900)&(Fr<=1200)][int(dl.argmax())]),"; stalk length rest",round(np.linalg.norm(jr-PT),4),"range",st.min().round(4),st.max().round(4)); return ob
def shootpoints(D,name,sp,coll):
    S={k[2:]:v for k,v in D.items() if k.startswith("S_")}
    if sp=="birch": z_=S["pos"][:,2]; S["age"]=np.where((z_<np.percentile(z_,38))&(np.random.default_rng(5).random(len(z_))<.07),.66,S["age"])     # late August: a few yellow ones low down
    ix,Rm=SL.pick(sp,S); i=S["node"]; me=bpy.data.meshes.new("TREES_"+name); me.from_pydata(S["pos"].tolist(),[],[]); A=lambda n,v:put_attr(me,n,v)
    for n,v in (("w",D["W"][i]),("ph",D["PH"][i]),("size",S["size"]),("pull",np.zeros(len(i))),("tint",S["tint"]),("age",S["age"]),("lph",S["phase"]),("lfreq",S["freq"]*.33)): A(n,v.astype(np.float32))
    A("proto",ix.astype(np.int32)); a=me.attributes.new("rot","QUATERNION","POINT"); a.data.foreach_set("value",quat(Rm).astype(np.float32).ravel()); ob=add("TREES_"+name,me); mod(ob,leaf_tree("TREES_SHOOTS_"+name,coll,.45,.6)); print(name,len(i),"shoots"); return ob
def shootprotos(cname,sp,singles,mats,zones):
    ls=[data(o.data) for o in singles]; c=bpy.data.collections.new(cname); tr=[flutter_tree(sp+str(z),p) for z,p in enumerate(zones)]
    for v in range(24): o=bpy.data.objects.new(f"{cname}_{v:02d}",shoot_mesh(f"{cname}_{v:02d}",SL.proto(sp,v),ls,mats)); c.objects.link(o); mod(o,tr[(v%8)//4])
    return c
ML=["L010_0","L010_1","L010_2","L010_3"]; MEAN=(.182,.344,.019,1); TOPC,BOTC,TRC=(.038,.082,.020),(.088,.132,.058),(.112,.205,.0095); BOTN,TRN=(.066,.100,.040),(.076,.145,.0062)     # N = leaves he looks at from half a metre, matched to maple_backlit_sky.jpg
if __name__=="__main__":
    lm=leaf_mat("TREES_leaf_maple",os.path.join(AST,"trees","maple_2k.jpg"),os.path.join(AST,"trees","maple_trans_2k.jpg"),MEAN,TOPC,BOTC,TRC); ln=leaf_mat("TREES_leaf_maple_near",os.path.join(AST,"trees","maple_4k.jpg"),os.path.join(AST,"trees","maple_trans_4k.jpg"),MEAN,TOPC,BOTN,TRN,vein=1.9,nor=os.path.join(AST,"trees","maple_nor_4k.jpg"))
    lb=leaf_mat("TREES_leaf_birch",os.path.join(AST,"trees","birch_1k.jpg"),os.path.join(AST,"trees","birch_trans_1k.jpg"),(.178,.306,.062,1),(.036,.067,.025),(.066,.096,.052),(.064,.118,.017)); pt=plain("TREES_petiole",(.20,.17,.045),.5); pr=plain("TREES_petiole_red",(.190,.080,.042),.5); bk=bark_mat(); bb=birch_mat()
    def mk(hi,m):
        def f(i):
            r_=np.random.default_rng(100+i+(500 if hi else 0)); return leaf_mesh(f"TREES_{'near' if hi else 'maple'}_{i:02d}",LEAVES[ML[i%4]],r_,[m,pr if i%3==0 else pt],i//8,hi=hi,mirror=i//4%2==1,spacing=.05 if hi else .19,holes=int(r_.integers(0,4)) if hi or i%3==1 else 0,bites=int(r_.integers(0,3)) if i%2 else 0,curl=r_.uniform(.6,1.5),**(dict(petr=.0095) if hi else {}))
        return f
    c1=protos("TREES_P_maple",mk(False,lm)); s1=shootprotos("TREES_P_mshoot","maple",c1.objects,[lm,pt,bk],((-6.4,11.4,4.5),(-2.2,9.7,4.5))); c2=protos("TREES_P_near",mk(True,ln))
    def mb(i): r_=np.random.default_rng(300+i); return leaf_mesh(f"TREES_birch_{i:02d}",LEAVES[f"L024_{i%9}"],r_,[lb,pt],i//8,mirror=i%2==1,spacing=.26,birch=True,petr=.017,curl=r_.uniform(.4,1.2),fold=.25)
    c3=protos("TREES_P_birch",mb); s3=shootprotos("TREES_P_bshoot","birch",c3.objects,[lb,pt,bb],((1.9,14.9,2.7),(3.3,14.5,2.7))); print("prototypes",f"{time.time()-t0:.1f}s",[len(c.objects[0].data.polygons) for c in (c1,c2,c3)])
    QUICK="--quick" in av
    H=dict(np.load(os.path.join(R,"work","TREES","data","hero.npz"))); B=dict(np.load(os.path.join(R,"work","TREES","data","birch.npz"))); wood(H,"hero",bk); wood(B,"birch",bb,trunk_tile=.4); nr=H["L_near"]>0
    leafpoints(H,"hero_leaves",~nr,c1); leafpoints(H,"hero_near",nr,c2,flutter=.8); shootpoints(H,"hero_shoots","maple",s1); shootpoints(B,"birch_shoots","birch",s3)
    hero_leaf(H,leaf_mat("TREES_leaf_hero",os.path.join(AST,"trees","maple_4k.jpg"),os.path.join(AST,"trees","maple_trans_4k.jpg"),MEAN,TOPC,BOTN,TRN,vein=2.4,nor=os.path.join(AST,"trees","maple_nor_4k.jpg"),fixed=dict(tint=.62,age=.10)),pr,bk)
    bpy.data.orphans_purge(do_recursive=True); tmp=OUT+".tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True); os.replace(tmp,OUT); print("SAVED",OUT,os.path.getsize(OUT)//1000,"kB",f"{time.time()-t0:.1f}s")
