"""Loose and growing things: moss and weeds in the joints, grit, fallen leaves on slab / roof / gutter, cobwebs. All instanced meshes."""
from kit import *; from house import *
A=np.array; r=np.random.default_rng(33)
def load(path,names):
    with bpy.data.libraries.load(path,link=False) as (s,d): d.objects=[n for n in s.objects if n in names]
    out=[]
    for o in d.objects:
        me=o.data; 
        if not me.name.startswith('EXTERIOR_'): me.name='EXTERIOR_'+me.name
        for m in me.materials:
            if m and not m.name.startswith('EXTERIOR_'): m.name='EXTERIOR_'+m.name
        me.transform(Matrix.Diagonal((*o.scale,1.)) if tuple(o.scale)!=(1,1,1) else Matrix()); out.append(me)
    for o in list(d.objects): bpy.data.objects.remove(o)
    return sorted(out,key=lambda m:m.name)
def put(c,me,loc,rot=(0,0,0),s=1.,name=None):
    o=bpy.data.objects.new((name or me.name)[:50],me); o.location=loc; o.rotation_euler=rot; o.scale=(s,)*3 if np.isscalar(s) else s; c.objects.link(o); return o
def merge(name,items):
    """one mesh out of [(mesh, Matrix)] keeping uvs and materials"""
    b=bmesh.new(); mats=[]
    for me,M in items:
        t=me.copy(); t.transform(M); base=len(mats)
        for m in t.materials:
            if m not in mats: mats.append(m)
        ix=[mats.index(m) for m in t.materials]; n0=len(b.faces); b.from_mesh(t); b.faces.ensure_lookup_table()
        for f in b.faces[n0:]: f.material_index=ix[f.material_index] if f.material_index<len(ix) else 0
        bpy.data.meshes.remove(t)
    me=bpy.data.meshes.new('EXTERIOR_'+name); b.to_mesh(me); b.free()
    for m in mats: me.materials.append(m)
    return me
def rest(me,rx,ry,rz,s=1.):
    """lowest point of the rotated mesh, so it can lie on the ground"""
    co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); M=np.array((Matrix.Rotation(rz,3,'Z')@Matrix.Rotation(ry,3,'Y')@Matrix.Rotation(rx,3,'X'))); return float((co.reshape(-1,3)@M.T)[:,2].min()*s)
SL=-.150
lane=lambda x,y:abs(x+.05+.09*y)<.33
def build(coll,roofP,gutz):
    ph=lambda n:os.path.join(PH,n,n+'_1k.blend')
    # ---- moss: strands merged into small cushions, then laid along joints and the bigger cracks
    st=load(ph('moss_01'),[f'moss_01_{k}_LOD1' for k in 'abcdefg']); cl=[]
    for k in range(7):
        it=[]; L_=r.uniform(.012,.030)
        for _ in range(70): 
            u,v=r.normal(0,L_*.5),r.normal(0,.0035); s=r.uniform(.16,.34)*math.exp(-(u/L_)**2*.8); it.append((st[r.integers(len(st))],Matrix.Translation((u,v,-.002))@Matrix.Rotation(r.random()*6.28,4,'Z')@Matrix.Rotation(r.normal(0,.35),4,'X')@Matrix.Scale(s,4)))
        cl.append(merge(f'moss{k}',it))
    P=[]; 
    for x in (-2.667,-1.333,0,1.333,2.667): P+=[(x,y,math.pi/2,1.) for y in np.arange(.52 if x<-1.35 else .03,3.6,.024)]
    for y in (1.2,2.4): P+=[(x,y,0.,1.) for x in np.arange(-4,4,.024)]
    P+=[(x,.004,0.,1.5) for x in np.arange(-1.3,4,.03) if abs(x)>.62]
    CR=np.load(os.path.join(ROOT,'work/EXTERIOR/prev/cracks.npy'),allow_pickle=True)
    for c in CR:
        c=np.array(c,float); 
        if c[0,2]>1.2: P+=[(c[i,0],c[i,1],math.atan2(c[i+1,1]-c[i,1],c[i+1,0]-c[i,0]),.55) for i in range(0,len(c)-1,3)]
    g=np.random.default_rng(7); ph1=g.random(4)*6.28; n=0
    for x,y,a,k in P:
        d=math.sin(x*2.3+ph1[0])*math.sin(y*2.9+ph1[1])+.6*math.sin(x*7.1+ph1[2]+y*5.3)+.45*math.sin(y*13+x*11+ph1[3]); e=1.1*math.exp(-(3.6-y)/.5)+.9*math.exp(-y/.35)+.6*math.exp(-(4-abs(x))/.5); q=.10+.30*max(0,d-.35)+.38*e*max(0,d+.35)-(.35 if lane(x,y) else 0)
        if r.random()<q*.62: put(coll,cl[r.integers(7)],(x+r.normal(0,.0015),y+r.normal(0,.0015),SL-.0055*(k>=1)+(.001 if k<1 else 0)),(0,0,a+r.normal(0,.15)+(math.pi if r.random()<.5 else 0)),k*r.uniform(.6,1.15),'EXTERIOR_moss'); n+=1
    # ---- weeds
    W=load(ph('weed_plant_02'),[f'weed_plant_02_{k}_LOD1' for k in 'bcde'])+load(ph('dandelion_01'),[f'dandelion_01_{k}_LOD1' for k in 'cde']); T=load(ph('grass_bermuda_01'),['grass_bermuda_01_'+k for k in ('small_a','small_b','small_c','small_d','small_e','small_f','medium_c','medium_e','seedling_c','dead_a','dead_b')]); tf=[]
    for k in range(5): tf.append(merge(f'tuft{k}',[(T[r.integers(len(T))],Matrix.Translation((r.normal(0,.009),r.normal(0,.006),-.004))@Matrix.Rotation(r.random()*6.28,4,'Z')@Matrix.Scale(r.uniform(.45,.95),4)) for _ in range(int(r.integers(6,15)))]))
    spots=[(1.02,.012,.55),(1.72,.010,.75),(2.35,.012,.5),(3.25,.010,.8),(3.92,.02,.9),(-1.30,.52,.55),(.715,.02,.38),(-.70,.016,.42),(-1.333,1.62,.45),(-1.333,3.45,.75),(-2.667,2.95,.6),(-2.667,1.28,.4),(1.333,3.30,.7),(1.333,2.05,.38),(2.667,3.5,.8),(2.667,1.05,.5),(.37,3.0,.42),(.50,3.52,.7),(-3.6,2.4,.55),(-2.1,2.4,.38),(3.4,2.4,.5),(3.62,3.12,.55),(.72,2.4,.33),(-3.3,1.2,.42),(3.75,1.2,.5),(0.0,3.38,.40)]
    for i,(x,y,s) in enumerate([q for q in spots if not blocked(q[0],q[1],.05)]): put(coll,W[r.integers(len(W))],(x,y,SL-.003),(r.normal(0,.08),r.normal(0,.08),r.random()*6.28),s*r.uniform(.8,1.1),'EXTERIOR_weed')
    for _ in range(90):
        if r.random()<.35: x,y=r.uniform(-1.3,4),.006
        elif r.random()<.5: x,y=r.choice([-2.667,-1.333,0,1.333,2.667]),3.6-abs(r.normal(0,.9))
        else: x,y=r.uniform(-4,4),r.choice([1.2,2.4])
        if (y<.55 and x<-1.35) or lane(x,y) or (abs(x)<.66 and y<.1) or y<0 or blocked(x,y,.02): continue
        put(coll,tf[r.integers(5)],(x,y,SL-.004),(0,0,r.random()*6.28),r.uniform(.35,.85),'EXTERIOR_tuft')
    # ---- grit: patches of 45 crumbs each
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=1,radius=1); ico=np.array([v.co for v in b.verts]); fi=[tuple(v.index for v in f.verts) for f in b.faces]; b.free(); G_=[]
    pal=A([(.30,.27,.23),(.20,.17,.14),(.42,.39,.34),(.12,.09,.065),(.26,.20,.14),(.50,.47,.42)])
    for k in range(10):
        for _ in range(55):
            s=min(.0042,.0007+r.gamma(1.4,.00055)); V=ico*r.uniform(.65,1.25,(12,1))*s*A([r.uniform(.8,1.5),r.uniform(.7,1.1),r.uniform(.45,.8)]); a=r.random()*6.28; V=V@A([[math.cos(a),math.sin(a),0],[-math.sin(a),math.cos(a),0],[0,0,1]]); add('g',V+A([r.normal(0,.07),r.normal(0,.05),s*.35]),fi,col=pal[r.integers(6)]*r.uniform(.7,1.2))
        o=finish(coll,f'grit{k}','g',GM[0] if GM else GM.append(gritmat()) or GM[0],60); G_.append(o.data); coll.objects.unlink(o); bpy.data.objects.remove(o)
    for _ in range(520):
        c=r.random(); 
        if c<.30: x,y=r.uniform(-1.3,3.95),abs(r.normal(0,.10))+.03
        elif c<.55: x,y=r.choice([-2.667,-1.333,0,1.333,2.667])+r.normal(0,.05),r.uniform(.1,3.5)
        elif c<.72: x,y=r.uniform(-3.9,3.9),3.52-abs(r.normal(0,.12))
        elif c<.82: x,y=r.normal(0,.5),abs(r.normal(.18,.10))
        else: x,y=r.uniform(-3.9,3.9),r.uniform(.6,3.5)
        if (x<-1.25 and y<.62) or y<.16 and abs(x)<.72 or abs(x)>3.85 or blocked(x,y,.04): continue
        put(coll,G_[r.integers(10)],(x,y,SL+.0006),(0,0,r.random()*6.28),(r.uniform(.6,1.5),r.uniform(.6,1.3),1.),'EXTERIOR_grit')
    # ---- fallen leaves (TREES' own meshes, so they match the tree)
    lib=os.path.join(ROOT,'publish','TREES_leaves.blend'); LV=load(lib,[f'TREES_fallen_{i:02d}' for i in range(14)]); BL=load(lib,[f'TREES_fallen_birch_{i:02d}' for i in range(6)]); TW=load(lib,[f'TREES_fallen_twig_{i:02d}' for i in range(6)])
    YE=[LV[i] for i in range(14) if i%7 in (0,4)]; DR=[LV[i] for i in range(14) if i%7 not in (0,4)]      # TREES' order: yellow / tan + brown
    def mp(): return YE if r.random()<.14 else DR
    def lay(ms,x,y,z,tilt=.10,s=1.,flip=.35,n='leaf',N=None):
        me=ms[r.integers(len(ms))]; a=(r.normal(0,tilt)+(math.pi if r.random()<flip else 0),r.normal(0,tilt),r.random()*6.28); put(coll,me,(x,y,z-rest(me,*a,s)+.0008),a,s,'EXTERIOR_'+n)
    P=[(-.78,.13),(-.69,.20),(-.86,.30),(.74,.10),(.80,.17),(.70,.24),(.92,.09),(1.62,.10),(1.75,.15),(2.02,.08),(2.2,.13),(3.05,.10),(3.2,.2),(3.88,.35),(3.8,1.1),(-1.12,.78),(-1.2,.92),(-1.9,.58),(-2.6,.56),(-3.4,.6),(-3.85,1.7),(-3.6,2.9),(-3.1,3.35),(-2.2,3.42),(-1.6,3.2),(-.95,3.38),(-.9,2.1),(-1.75,1.5),(.72,1.35),(.95,2.7),(1.25,3.1),(1.9,3.4),(2.9,3.3),(3.6,2.75),(.48,3.35),(-.72,1.0),(-2.4,2.0),(3.3,1.5)]
    for x,y in P:
        x,y=x+r.normal(0,.03),y+abs(r.normal(0,.02))
        if r.random()<.42 and not blocked(x,y,.07): lay(mp(),x,y,SL,s=r.uniform(.55,.95))
    for _ in range(20): 
        x,y=r.uniform(-3.9,3.9),3.55*r.beta(.8,.9)+.03
        if not((x<-1.3 and y<.55) or (abs(x)<.7 and y<.14) or blocked(x,y,.03)): lay(BL,x,y,SL,.2,r.uniform(.7,1.1),.5)
    for _ in range(15): 
        x,y=r.uniform(-3.8,3.8),3.5*r.random()+.08
        if not((x<-1.25 and y<.65) or lane(x,y) or (abs(x)<.8 and y<.2) or blocked(x,y,.09)): lay(TW,x,y,SL,.05,r.uniform(.5,1.),.0,'twig')
    # gutter: tips over the lip, a clump by the right downspout, seedlings
    for _ in range(64):
        x=r.uniform(RX0+.1,RX1-.1) if r.random()<.6 else r.choice([-5.0,-1.6,2.2,4.0])+r.normal(0,.22); q_=mp(); put(coll,q_[r.integers(len(q_))],(float(np.clip(x,RX0+.1,RX1-.1)),r.uniform(.565,.625),2.850+float(gutz(x))+r.uniform(-.012,.012)),(r.normal(.2,.6),r.normal(0,.6),r.random()*6.28),r.uniform(.5,.85),'EXTERIOR_leaf')
    for x in (-5.1,-1.55,2.25,4.05): 
        for _ in range(3): put(coll,tf[r.integers(5)],(x+r.normal(0,.05),.59,2.835+float(gutz(x))),(0,0,r.random()*6.28),r.uniform(.9,1.6),'EXTERIOR_tuft')
    for _ in range(12): x=r.uniform(-5,6.5); put(coll,TW[r.integers(6)],(x,.60,2.868+float(gutz(x))),(r.normal(0,.3),r.normal(0,.3),r.random()*6.28),r.uniform(.6,1.),'EXTERIOR_twig')
    ang=-math.asin((RIDGE_Z-EAVE_Z)/RL)
    for _ in range(46):
        if r.random()<.25: (vx,f)=VENTS[r.integers(2)]; x,s=vx+r.normal(0,.14),f*RL+.22+abs(r.normal(0,.05))
        else: x,s=r.uniform(RX0+.1,RX1-.1),RL*r.beta(1.,2.2)*.95+.03
        p=roofP(x,s,.020); ms=mp() if r.random()<.5 else (TW if r.random()<.6 else BL); put(coll,ms[r.integers(len(ms))],tuple(p),(ang+r.normal(0,.12),r.normal(0,.12),r.random()*.8-.4),r.uniform(.55,.95),'EXTERIOR_leaf')
    # ---- cobwebs: slack dusty threads
    def web(c,ax,ay,n,seed,rad=.00022):
        q=np.random.default_rng(seed); c=A(c,float); ax,ay=A(ax,float),A(ay,float); E=[]
        for _ in range(n):
            a,b=q.random()*1.,q.random()*1.; p0=c+ax*a; p1=c+ay*b; m=(p0+p1)/2-A((0,0,.10*np.linalg.norm(p1-p0)*q.random())); E.append(spline([p0,m,p1],5)); tube('web',E[-1],rad*q.uniform(.7,2.),4,cap=False)
        for _ in range(n):
            a,b=E[q.integers(n)],E[q.integers(n)]; tube('web',[a[q.integers(len(a))],b[q.integers(len(b))]],rad*.8,3,cap=False)
    x,z=LIGHTX,LIGHTZ; web((x-.05,.018,z-.03),(0,.075,.02),(-.03,0,-.12),12,1); web((x+.05,.018,z+.03),(-.0,.06,-.02),(.05,.0,.09),10,2); web((x-.03,.10,z-.14),(.05,0,.03),(-.02,-.09,-.07),7,3)
    for i,(xx,s) in enumerate(((X0+.10,1),(X1-.10,-1),(-3.24,-1),(-1.36,1),(2.36,-1),(3.74,1),(-.56,-1),(.56,1))): zt=2.62 if i<2 or i>5 else 2.13; web((xx,.022,zt),(s*.14,0,.0),(0,.08 if i<2 or i>5 else .02,-.06),14,10+i,.00028); 
    finish(coll,'web','web',webmat(),180); print('  scatter: moss',n,'objects total',len(coll.objects))
GM=[]
def gritmat(): m=Mat('grit'); return m.done(m.attr('tone').outputs['Color'],.85)
def webmat(): m=Mat('web'); return m.done((.55,.54,.51),.8)
