"""publish/TREES_leaves.blend, collection TREES_leaves: loose + fallen leaves and twigs for LIFE, LAWN, PLANTS. Real size in metres, no instancer attributes needed."""
import bpy, sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version=0; C=bpy.data.collections.new("TREES_leaves"); bpy.context.scene.collection.children.link(C); T=os.path.join(AST,"trees"); MEAN=(.182,.344,.019,1)
j=lambda n:os.path.join(T,n)
def lm(n,tint,age): return leaf_mat("TREES_loose_"+n,j("maple_2k.jpg"),j("maple_trans_2k.jpg"),MEAN,(.038,.082,.020),(.088,.132,.058),(.112,.205,.0095),fixed=dict(tint=tint,age=age))
def dry(name,tex,gain,sat,rough,tr,ink=None):
    m,g=new_mat(name); t=g.n("ShaderNodeTexImage"); t.image=img(tex); uv=g.n("ShaderNodeUVMap",uv_map="UVMap"); g.K.new(uv.outputs[0],t.inputs[0]); r=E(g,g.n("ShaderNodeObjectInfo").outputs["Random"]); h=g.n("ShaderNodeHueSaturation",{"Saturation":g.m("ADD",r*.25,sat),"Value":1.,"Color":t.outputs[0]}); d=E(g,g.n("ShaderNodeAttribute",attribute_name="dmg").outputs["Fac"])
    c=g.vm("MULTIPLY",h.outputs[0],gain)
    if ink: R_,G_,_=g.sep(t.outputs[0]); c=g.mix(.86,c,g.vm("SCALE",ink,scale=(R_*.3+G_*.6)/.31*.8+.2))       # dead leaves: the scan gives light and dark, the pigment is brown
    c=g.vm("SCALE",c,scale=r*.5+.75); c=g.mix(d,c,(.07,.035,.015,1)); back=E(g,g.n("ShaderNodeNewGeometry").outputs["Backfacing"]); c=g.mix(back*.4,c,(.30,.24,.14,1)); p=g.n("ShaderNodeBsdfPrincipled",{"Base Color":g.vm("SCALE",c,scale=1./(1-tr)),"Roughness":rough,"Specular IOR Level":.35}); tl=g.n("ShaderNodeBsdfTranslucent",{0:g.vm("MULTIPLY",c,(1.3,.95,.45))}); mx=g.n("ShaderNodeMixShader",{0:tr}); g.K.new(p.outputs[0],mx.inputs[1]); g.K.new(tl.outputs[0],mx.inputs[2]); g.K.new(mx.outputs[0],g.n("ShaderNodeOutputMaterial").inputs[0]); return m
pet=plain("TREES_fallen_petiole",(.13,.075,.035),.6); green=plain("TREES_loose_petiole",(.24,.11,.05),.5); twig=plain("TREES_fallen_twig",(.13,.105,.08),.75); mats=[dry("TREES_fallen_yellow",j("maple_autumn_2k.jpg"),(.62,.60,.7),.62,.55,.30),dry("TREES_fallen_tan",j("maple_autumn_2k.jpg"),(.50,.36,.30),.60,.65,.22,ink=(.30,.170,.078)),dry("TREES_fallen_brown",j("maple_autumn_2k.jpg"),(.26,.18,.20),.60,.7,.15,ink=(.150,.080,.040))]; bi=dry("TREES_fallen_birch",j("birch_1k.jpg"),(1.75,.85,.35),.75,.6,.28)
def put(name,V,F,ms,uv=None,mid=None,att=None): me=mesh(name,V,F,ms,uv=uv,matid=mid,attrs=att); o=bpy.data.objects.new(name,me); C.objects.link(o); return o
def rest(V,off=.0008):   # settle: lowest point on the ground, centred
    V=V.copy(); V[:,:2]-=V[:,:2].mean(0); V[:,2]-=np.percentile(V[:,2],3)-off; return V
def leaf(name,l,size,rng,m,pm,curlup,lp,lie=True,spacing=.075,birch=False,holes=0,bites=0):
    V,F,uv,d=blade(LEAVES[l],rng,hi=True,spacing=spacing,holes=holes,bites=bites,curl=rng.uniform(.5,1.1),birch=birch,mirror=rng.random()<.5); rr=np.hypot(V[:,0],V[:,1]-.45)
    if curlup: a=rng.uniform(0,3.14); q=(V[:,0]*math.cos(a)+(V[:,1]-.45)*math.sin(a)); V[:,2]+=curlup*(np.abs(q)**1.9*1.1+rr**2*.35); V[:,:2]=V[:,:2]*(1-.28*curlup*np.clip(np.abs(q),0,1)[:,None])+[0,.45*.28*curlup*.3]
    u=np.linspace(0,1,8); a=rng.uniform(-.6,.6); P=np.stack([np.sin(a*u)*u*lp,-u*lp,.02*np.sin(u*3)-.03*u],1); tv,tf=tube(P,.013*(1+.5*np.exp(-(1-u)*9)),5); W=np.vstack([V,tv])*size; W=rest(W) if lie else W-[0,.45*size,0]
    return put(name,W,[tuple(f) for f in F]+[tuple(f+len(V)) for f in tf],[m,pm],np.vstack([uv,np.zeros((len(tv),2))]),[0]*len(F)+[1]*len(tf),dict(dmg=np.r_[d,np.zeros(len(tv))].astype(np.float32)))
G4=["L010_0","L010_1","L010_2","L010_3"]
for i,(t,a) in enumerate([(.5,.42),(.75,.62),(.4,.25),(.6,.8)]): r=np.random.default_rng(700+i); leaf(f"TREES_loose_{i:02d}",G4[i],.100,r,lm(f"{i:02d}",t,a),green,.12,.7,lie=False,holes=i%2)
for i in range(14): r=np.random.default_rng(800+i); leaf(f"TREES_fallen_{i:02d}",f"L027_{(5,6,1,7,2,8,0,3)[i%8]}",r.uniform(.070,.108),r,mats[(0,1,2,1,0,2,1)[i%7]],pet,(.10,.35,.75,.5,.2,.95,.6)[i%7],r.uniform(.5,1.),holes=int(r.integers(0,3)),bites=int(r.integers(0,3)))
for i in range(6): r=np.random.default_rng(900+i); leaf(f"TREES_fallen_birch_{i:02d}",f"L024_{(0,2,3,6,7,8)[i]}",r.uniform(.034,.05),r,bi,pet,(.1,.4,.8)[i%3],.3,spacing=.2,birch=True)
for i in range(6):
    r=np.random.default_rng(950+i); n=10; ln=r.uniform(.09,.30); d=np.cumsum(r.normal(0,.12,n)); P=np.cumsum(np.stack([np.cos(d),np.sin(d),r.normal(0,.05,n)],1)*ln/n,0); rad=np.linspace(1,.5,n)*r.uniform(.0015,.0034); v,f=tube(P,rad,6); Vs=[v]; Fs=[f]; o=len(v)
    for q in range(r.integers(1,4)): k=r.integers(2,n-2); a=d[k]+r.choice([-1,1])*r.uniform(.6,1.1); m=5; s=np.linspace(0,1,m)[:,None]*ln*r.uniform(.12,.4); v,f=tube(P[k]+s*np.array([math.cos(a),math.sin(a),r.uniform(0,.35)]),rad[k]*np.linspace(.75,.4,m),5); Vs.append(v); Fs.append(f+o); o+=len(v)
    V=np.vstack(Vs); V-=np.r_[V[:,:2].mean(0),V[:,2].min()]; put(f"TREES_fallen_twig_{i:02d}",V,[tuple(q) for f in Fs for q in f],[twig],np.zeros((len(V),2)))
for o in C.objects: print(o.name,len(o.data.polygons),[round(x,3) for x in o.dimensions])
OUT=os.path.join(R,"publish","TREES_leaves.blend"); tmp=OUT+".tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True); os.replace(tmp,OUT); print("SAVED",os.path.getsize(OUT)//1000,"kB")
