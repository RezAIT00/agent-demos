"""last round for the US, 22 Dec: things in us_NEAR along the climb of the film camera (f 845-895), better junipers, the ledge at 'plank' and the slope at f 785 left.
Runs on top of a finished file, not inside build.py:
  python tools/ws.py cpu --mem 12 -- blender -b countries/us/cache/us_ok_0512.blend --python countries/us/scripts/us_face.py -- <out.blend>
Everything is aimed through the film camera: aim(frame, x, y) gives the rock behind a pixel of the 1280x720 picture."""
import bpy,sys,os,json,math,time
import numpy as np
R='{{FOLDER}}';sys.path[:0]=[R+'/lib',R+'/shared',R+'/countries/us/scripts']
import wscommon as ws,wedge as wd,a2lib as A,a4mod as D4,people as pp,a4move as MV
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
T0=time.time();pi=math.pi;OUT=sys.argv[sys.argv.index('--')+1]
def log(*a): print('[face %.0fs]'%(time.time()-T0),*a,flush=True)
ws.low_priority();sc=bpy.context.scene;cN,cM=bpy.data.collections['us_NEAR'],bpy.data.collections['us_MAIN'];rg=np.random.default_rng(2212);np.random.seed(2212)
C=json.load(open(R+'/countries/us/cache/cam.json'));C=C['camera'] if isinstance(C,dict) else C
def cam(f):
    k=max(0,min(len(C)-2,sum(c['f']<=f for c in C)-1));p,q=C[k],C[k+1];t=(f-p['f'])/(q['f']-p['f']);m=lambda n:Vector(p[n]).lerp(Vector(q[n]),t);return m('pos'),m('look'),p['lens'],math.radians(p['roll']+(q['roll']-p['roll'])*t)
CAMP=np.array([cam(f)[0] for f in np.arange(751,900.1,.5)]);camd=lambda p:float(np.min(np.linalg.norm(CAMP-np.asarray(p,float)[None],axis=1)))
sc.frame_set(862);dg=bpy.context.evaluated_depsgraph_get();BV=[BVHTree.FromObject(bpy.data.objects[n],dg) for n in('us_terrain','us_walls')];log('rock ready')
def hit(o,d,far=500.):
    o,d=Vector(o),Vector(d).normalized();best=None
    for b in BV:
        l,n,i,t=b.ray_cast(o,d,far)
        if l is not None and (best is None or t<best[2]): best=(l,n,t)
    if best is None: return None
    l,n,t=best;return np.array(l),np.array(-n if n.dot(d)>0 else n),t
def ray(f,x,y):
    pos,look,lens,roll=cam(f);q=(look-pos).normalized().to_track_quat('-Z','Y');u,v=(x/1280-.5)*36/lens,(.5-y/720)*9/16*36/lens;c,s=math.cos(-roll),math.sin(-roll);return pos,q@Vector((u*c-v*s,u*s+v*c,-1.)).normalized()
def aim(f,x,y): return hit(*ray(f,x,y))
def smooth_n(f,x,y,r=26):      # mean normal and mean place round a pixel, for big things on rough rock
    L=[h for h in(aim(f,x+a,y+b) for a in(-r,0,r) for b in(-r,0,r)) if h is not None];m=np.median([l[2] for l in L]);L=[l for l in L if abs(l[2]-m)<4];n=np.mean([l[1] for l in L],0);return n/np.linalg.norm(n)
def down(x,y,z,far=14.): h=hit((x,y,z),(0,0,-1),far);return None if h is None else h[0][2]
def G(x,y):      # top of the rock
    h=hit((x,y,60),(0,0,-1),400);return h[0][2]
# ---------------- materials: few and plain
def leaf(n,a,b,tr=.35):
    g=A.mat(n);r=g.attr('rnd');q=(r+g.rand()*.35).frac();c=g.mix(a,b,q);return g.out(g.mixs(g.bsdf(c,.62,Specular_IOR_Level=.3),g.shader('BsdfTranslucent',Color=c*1.25),tr))
COL=[('red',(.62,.03,.025)),('orange',(.80,.20,.012)),('yellow',(.78,.52,.03)),('teal',(.02,.34,.33)),('blue',(.03,.12,.50)),('pink',(.62,.06,.26)),('white',(.72,.70,.66)),('black',(.02,.02,.022)),('steel',(.34,.35,.37)),('skin',(.46,.25,.16))];CI={k:(i+.5)/len(COL) for i,(k,_) in enumerate(COL)}
g=A.mat('usl_cloth');M_cl=g.out(g.bsdf(g.ramp(g.attr('rnd'),[(i/len(COL),c) for i,(_,c) in enumerate(COL)],'CONSTANT'),.62))
g=A.mat('usl_glyph');p_=g.obj();pk=g.noise(p_,34.,3,.6)*.55+g.noise(p_,7.,5,.65)*.45+(g.attr('rnd')-.75)*.55;M_gl=g.out(g.mixs(g.shader('BsdfTransparent',Color=(1,1,1)),g.bsdf(g.mix((.325,.240,.155),(.212,.146,.090),g.noise(p_,2.1,5,.6).ss(.38,.62)),.95,Specular_IOR_Level=.1),pk.ss(.40,.56)*.88))
g=A.mat('usl_varnish');p_=g.obj();uv=g.uv();a_,b_=uv.x+(g.noise(p_,.45,4)-.5)*1.1,uv.y;sf=g.noise(g.xyz(a_*2.6,b_*.16,7.),1.,6,.68);sl=g.noise(g.xyz(a_*.85,.4,1.3),1.,4,.6);up_=(3.1-b_+(g.noise(g.xyz(uv.x*.55,0.,4.),1.,3)-.5)*3.+(g.noise(p_,1.7,6)-.5)*1.3).ss(0.,.7);lo_=(b_+(sl-.32)*15.+(sf-.5)*5.).ss(-1.6,1.9);sd_=(6.2-uv.x.abs()+(sf-.5)*7.).ss(-.6,1.9);m_=up_*lo_*sd_*sf.ln(.32,.62,.30,1.)*g.noise(p_,2.6,7,.7).ln(.3,.7,.62,1.);M_va=g.out(g.mixs(g.shader('BsdfTransparent',Color=g.mix((1.,1.,1.),(.44,.355,.315),m_)),g.shader('BsdfGlossy',Color=(.55,.50,.48),Roughness=.42),m_*.055))
g=A.mat('usl_wet');p_=g.obj();uv=g.uv();st=g.noise(g.xyz(uv.x*3.4,uv.y*.22,2.),1.,6,.66);hw=g.noise(g.xyz(.3,uv.y*.33,5.),1.,3)*1.7+.05;m_=(hw-uv.x.abs()+(st-.5)*1.9+(g.noise(p_,2.2,6,.65)-.5)*.8).ss(-.15,.55)*g.attr('fade');M_we=g.out(g.mixs(g.shader('BsdfTransparent',Color=g.mix((1.,1.,1.),(.44,.385,.345),m_)),g.shader('BsdfGlossy',Color=(.80,.76,.70),Roughness=.16),m_*.045))
g=A.mat('usl_seep');M_se=g.out(g.mixs(g.shader('BsdfTransparent',Color=(.80,.78,.75)),g.shader('BsdfGlossy',Color=(1.,1.,1.),Roughness=.08),.30))
GP=[('slate',(.105,.130,.155)),('olive',(.125,.130,.070)),('charcoal',(.040,.040,.043)),('sand',(.33,.265,.175)),('burgundy',(.150,.050,.045)),('rust',(.30,.125,.060)),('teal',(.070,.150,.145)),('web',(.200,.185,.160))];GI={k:(i+.5)/len(GP) for i,(k,_) in enumerate(GP)}
g=A.mat('usl_gear');p_=g.obj();dn=g.noise(p_,3.2,7,.7);c_=g.ramp(g.attr('rnd'),[(i/len(GP),c) for i,(_,c) in enumerate(GP)],'CONSTANT');c_=g.mix(c_*g.noise(p_,1.1,4).ln(.3,.7,.78,1.18),(.36,.215,.135),dn.ss(.46,.74)*.50);c_=g.adds(g.bsdf(c_,.92,g.bump(g.noise(p_,17.,5,.6),.35,.012),Specular_IOR_Level=.18),g.shader('BsdfTranslucent',Color=c_*.18));M_ge=g.out(c_)
g=A.mat('usl_fly');p_=g.obj();c_=g.mix((.54,.355,.110),(.60,.460,.235),g.noise(p_,.9,5,.6).ss(.34,.66));c_=g.mix(c_,(.36,.235,.145),(g.noise(p_,2.4,7,.72)+(1.-g.uv().y)*.10).ss(.55,.78)*.55)*g.attr('rnd').ln(0.,1.,.86,1.06);bn=g.bump(g.noise(p_,7.,6,.62)*.7+g.noise(p_,30.,3)*.12,.30,.03);M_fy=g.out(g.mixs(g.bsdf(c_,.78,bn,Specular_IOR_Level=.22),g.shader('BsdfTranslucent',Color=c_*1.15),.36))
g=A.mat('usl_alu');M_al=g.out(g.bsdf((.50,.51,.52),.38,Metallic=.85))
g=A.mat('usl_path');p_=g.obj();M_pa=g.out(g.bsdf(g.mix((.52,.255,.140),(.36,.165,.090),g.noise(p_,.8,7,.7).ss(.35,.68)),.95,Specular_IOR_Level=.15))
MB=lambda n:bpy.data.materials[n]
M=[M_cl,leaf('usl_juniper',(.105,.135,.070),(.215,.235,.125),.30),MB('usf_bark'),leaf('usl_agave',(.20,.30,.24),(.34,.44,.33),.15),leaf('usl_yucca',(.24,.30,.10),(.46,.47,.20),.25),leaf('usl_fern',(.045,.120,.026),(.125,.235,.052),.42),MB('us_stone'),MB('usf_adobe'),MB('usf_plank'),M_gl,M_va,MB('usf_black'),MB('usf_tan'),MB('usf_horn'),MB('us_wall'),MB('usf_bunch'),leaf('usl_flower',(.85,.55,.02),(.90,.68,.05),.3),leaf('usl_redbloom',(.70,.02,.03),(.85,.10,.05),.3),leaf('usl_cream',(.74,.69,.55),(.80,.77,.66),.35),M_pa,M_we,M_se,M_ge,M_fy,M_al]
CL,JU,BK,AG,YU,FE,ST,AD,WO,GY,VA,BL,TN,HO,RO,BU,FL,RF,CM,PA,WE,SE,GE,FY,AL=range(25)
def put(B,n,c=None): o=B.out(n,M,c or cN);return o
# ---------------- plants
def juniper(h,seed):
    """Utah juniper: twisted split trunk, dense rounded sage green crown, a few dead limbs"""
    r=np.random.default_rng(seed);B=A.Build();R_=h*.42;C_=[]
    for k in range(3):
        a=k*2.1+r.uniform(-.4,.4);t=np.linspace(0,1,7);P=np.c_[.16*h*t*np.cos(a)+.05*h*np.sin(t*5+k),.16*h*t*np.sin(a)+.05*h*np.cos(t*4+k),h*.62*t-.35];B.tube(P,np.linspace(.055*h,.018*h,7),7,BK)
        for j in range(4): b=P[3+j%4];q=a+r.uniform(-1.2,1.2);B.tube([b,b+[R_*.45*math.cos(q),R_*.45*math.sin(q),h*r.uniform(.04,.16)]],[.018*h,.006*h],4,BK)
    for k in range(13): a=r.uniform(0,2*pi);u=r.uniform(0,1);e=R_*(.30+.62*math.sin(u*pi*.85))*r.uniform(.6,1.);C_.append((e*math.cos(a),e*math.sin(a),h*(.30+.60*u),h*r.uniform(.13,.21)))
    for x,y,z,s in C_:
        n=int(95*min(1.4,s/.6)**.5);q=r.normal(size=(n,3));q/=np.linalg.norm(q,axis=1,keepdims=True);D4.leaves(B,np.array([x,y,z])+q*[s,s,s*.82]*r.uniform(.62,1.,(n,1)),9,h*.030+.03,JU,r,2.6,.35,.75)
    return B
def agave(s,seed,stalk):
    r=np.random.default_rng(seed);B=A.Build();n=34
    for i in range(n):
        a=i*2.39996;e=1.25-1.0*i/n+r.normal(0,.05);L=s*(1.-.35*i/n);d=np.array([math.cos(a)*math.sin(e),math.sin(a)*math.sin(e),math.cos(e)]);sd=np.array([-math.sin(a),math.cos(a),0]);up=np.cross(d,sd);up=up if up[2]>0 else -up;t=np.array([0,.3,.65,1.]);w=s*.085*np.array([.75,1.,.72,.02]);c=np.outer(t*L,d)+np.outer(.10*L*t**2,up)+[0,0,.05*s]
        B.grid(np.stack([c-w[:,None]*sd+up*w[:,None]*.45,c-up*w[:,None]*.10,c+w[:,None]*sd+up*w[:,None]*.45],1),AG,rnd=float(r.random()))
    if stalk:
        h=s*r.uniform(3.4,4.6);B.tube([(0,0,0),(.03*h,0,h*.5),(.05*h,.02*h,h)],[.05*s,.04*s,.02*s],6,YU)
        for i in range(11): z=h*(.52+.045*i);a=i*2.4;l=h*.13*(1-.055*i);q=np.array([.04*h+l*math.cos(a),l*math.sin(a),z+l*.35]);B.tube([(.04*h,0,z),q],[.018*s,.012*s],4,YU);D4.leaves(B,[q],22,.10*s,FL,r,1.4,.5,.8)
    return B
def yucca(s,seed,stalk):
    r=np.random.default_rng(seed);B=A.Build();n=70;h0=.35*s
    B.tube([(0,0,-.2),(0,0,h0)],[.12*s,.10*s],6,BK)
    for i in range(n):
        a=i*2.39996;e=r.uniform(.12,1.65);L=s*r.uniform(.75,1.05);d=np.array([math.cos(a)*math.sin(e),math.sin(a)*math.sin(e),math.cos(e)]);sd=np.array([-math.sin(a),math.cos(a),0]);w=.022*s;b=np.array([0,0,h0]);B.add([b-sd*w,b+sd*w,b+d*L],tris=[(0,1,2)],mat=YU,rnd=float(r.random()))
    if stalk: h=2.3*s;B.tube([(0,0,h0),(.03*s,0,h)],[.03*s,.015*s],5,YU);D4.leaves(B,np.c_[rg.normal(0,.07*s,(26,2)),np.linspace(h*.52,h,26)],8,.085*s,CM,r,1.1,.0,.7)
    return B
def tuft(s,seed,bloom):
    r=np.random.default_rng(seed);B=A.Build();n=9;P=np.c_[r.normal(0,.35*s,(n,2)),np.zeros(n)];D4.leaves(B,P+[0,0,.12*s],16,.42*s,BU,r,6.,.95,.16)
    if bloom: q=r.normal(size=(60,3));q/=np.linalg.norm(q,axis=1,keepdims=True);q[:,2]=abs(q[:,2]);D4.leaves(B,q*[.5*s,.5*s,.42*s]*r.uniform(.6,1,(60,1)),5,.11*s,JU,r,1.2,.3,.6);q=q[:42];D4.leaves(B,q*[.56*s,.56*s,.50*s]+[0,0,.04],5,.075*s,FL if bloom==1 else RF,r,1.,.3,.5)
    return B
def fern(s,seed):
    r=np.random.default_rng(seed);B=A.Build()
    for i in range(15):
        a=i*2.4;L=s*r.uniform(.7,1.1);t=np.linspace(0,1,6);c=np.c_[L*t*np.cos(a),L*t*np.sin(a),L*(.55*t-.75*t**2)];sd=np.array([-math.sin(a),math.cos(a),0]);w=L*.17*np.sin(np.clip(t*1.05+.06,0,1)*pi)**.8;B.grid(np.stack([c-w[:,None]*sd-[0,0,.02],c+[0,0,.03],c+w[:,None]*sd-[0,0,.02]],1),FE,rnd=float(r.random()))
    return B
def src(name,L): return A.group(name,[b.out(f'{name}_{i}',M,None) for i,b in enumerate(L)])
S_J=src('us_src_face_jun',[juniper(h,s) for h,s in((3.6,1),(2.8,2),(4.4,3),(2.2,4))]);S_A=src('us_src_face_agave',[agave(1.,11,1),agave(.8,12,0),agave(1.15,13,1),agave(.95,14,0)]);S_Y=src('us_src_face_yucca',[yucca(1.1,21,1),yucca(.9,22,0),yucca(1.3,23,1)]);S_T=src('us_src_face_tuft',[tuft(1.,31,0),tuft(.9,32,1),tuft(1.,33,1),tuft(.8,34,2),tuft(1.2,35,0)]);S_F=src('us_src_face_fern',[fern(.7,41),fern(.9,42),fern(.55,43)])
log('plants',{k.name:[len(o.data.polygons) for o in k.objects] for k in(S_J,S_A,S_Y,S_T,S_F)})
# the black two-sided cypress needles of juniper_c: every place that used it gets the new juniper
nj=0
for o in bpy.data.collections['us_src_jun'].objects:
    if 'juniper_c' in o.name or (o.instance_collection and o.instance_collection.name.startswith('juniper_c')):
        k=bpy.data.collections.new('us_juniper_own');b=juniper(4.6,77).out('us_juniper_own_0',M,None);k.objects.link(b);o.instance_type='COLLECTION';o.instance_collection=k;nj+=1
log('black junipers replaced in the source group:',nj,[(o.name,o.instance_collection and o.instance_collection.name) for o in bpy.data.collections['us_src_jun'].objects])
# ---------------- ledges seen by the film camera: every place where the rock is flat enough to grow something
USED=[]
def free(p,r): return all(np.linalg.norm(np.asarray(p)-q)>r+s for q,s in USED)
def scan(fr,step=20,up=.50,near=7.,far=95.):
    L=[]
    for f in fr:
        for y in range(10,720,step):
            for x in range(10,1280,step):
                h=aim(f,x+rg.uniform(-8,8),y+rg.uniform(-8,8))
                if h and near<h[2]<far: L.append((*h[0],*h[1],h[2],f))
    return np.array(L)
SCN=scan(range(847,881,3));log('ledge scan',len(SCN),'flat',int((SCN[:,5]>.5).sum()))
exec(compile(open(R+'/countries/us/scripts/us_face2.py',encoding='utf8').read(),'us_face2.py','exec'))
bpy.context.view_layer.update();bpy.ops.outliner.orphans_purge(do_recursive=True);ws.save(OUT);log('saved',OUT)
