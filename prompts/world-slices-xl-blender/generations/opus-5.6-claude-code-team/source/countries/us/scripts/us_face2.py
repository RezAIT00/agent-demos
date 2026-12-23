# second half of us_face.py: the things themselves. Every section runs on its own; one that fails is reported and leaves the rest alone
import traceback
UP=np.array([0,0,1.])
def unit(v): v=np.asarray(v,float);return v/max(np.linalg.norm(v),1e-9)
def frame(n,vertical=True):
    """x along the wall, y out of it, z up (vertical) or up along the rock"""
    n=unit(n)
    if vertical: y=unit([n[0],n[1],0]);z=UP
    else: y=n;z=unit(UP-n*(UP@n))
    return np.cross(y,z),y,z
def mat4(x,y,z,p): m=np.eye(4);m[:3,0],m[:3,1],m[:3,2],m[:3,3]=x,y,z,p;return m
def section(fn):
    try: fn();log('ok',fn.__name__,'tris so far',A.tris() if hasattr(A,'tris') else '')
    except Exception: print('SECTION FAILED',fn.__name__,'\n'+''.join(traceback.format_exc().splitlines(True)[-6:]),flush=True)
def pix(f,p):
    pos,look,lens,roll=cam(f);q=(look-pos).normalized().to_track_quat('-Z','Y');v=q.inverted()@(Vector(p)-pos)
    if v.z>-.1: return None
    a,b=v.x/-v.z*lens/36,v.y/-v.z*lens/36;c,s=math.cos(roll),math.sin(roll);a,b=a*c-b*s,a*s+b*c;return round((a+.5)*1280),round((.5-b*16/9)*720),round((Vector(p)-pos).length,1)
# ---------------- climbers
def still(person,action,f=862):
    e=pp.place(person,action,(0,0,-900),0.,lod=0,coll=cN);bpy.context.view_layer.update();d_=bpy.context.evaluated_depsgraph_get();V=[];F=[];mi=[];mt=[];uv=[];n=0
    for i in d_.object_instances:
        if i.is_instance and i.parent and i.parent.original==e and i.object.type=='MESH' and len(i.object.data.polygons)>200:
            me=i.object.data;co=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',co);W_=np.array(i.matrix_world);co=co.reshape(-1,3)@W_[:3,:3].T+W_[:3,3]+[0,0,900];me=bpy.data.meshes.new_from_object(i.object,preserve_all_data_layers=True,depsgraph=d_);me.vertices.foreach_set('co',co.astype('f').ravel());V.append(me)
    bpy.data.objects.remove(e);return max(V,key=lambda m:len(m.polygons)) if V else None
def ssm(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def turn(v,w,p,ax,ang):      # rotate by ang*w about an axis through p
    ax=unit(ax);q=v-p;a=(ang*w)[:,None];return p+q*np.cos(a)+np.cross(ax,q)*np.sin(a)+ax*(q@ax)[:,None]*(1-np.cos(a))
def climbpose(me,arms,legs,seed):
    c=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',c);r0=c.reshape(-1,3);H=r0[:,2].max();k=H/1.75;v=r0.copy()
    for s,kn,hp,ab in((1,*legs[0]),(-1,*legs[1])):      # knee, hip forward, hip outwards
        w=ssm(.0,.03*k,r0[:,0]*s)*ssm(.56*k,.44*k,r0[:,2]);v=turn(v,w,np.array([s*.10*k,.02,.50*k]),(1,0,0),-kn);w=ssm(-.01,.03*k,r0[:,0]*s)*ssm(.98*k,.80*k,r0[:,2]);v=turn(v,w,np.array([s*.09*k,0,.90*k]),(1,0,0),hp);v=turn(v,w,np.array([s*.09*k,0,.90*k]),(0,1,0),-s*ab)
    for s,up,ab in((1,*arms[0]),(-1,*arms[1])):
        w=ssm(.175*k,.225*k,r0[:,0]*s)*ssm(.55*k,.62*k,r0[:,2])*ssm(1.52*k,1.44*k,r0[:,2]);p=np.array([s*.18*k,0,1.42*k]);v=turn(v,w,p,(1,0,0),up);v=turn(v,w,p,(0,1,0),s*ab)
    me.vertices.foreach_set('co',v.astype('f').ravel());me.update();return H
def helmet(B,Mx,H,col):
    q=np.linspace(0,2*pi,15);c=np.array([0,.012,H-.105]);B.grid(np.stack([np.stack([c[0]+.120*np.sin(t)*np.cos(q),c[1]+.140*np.sin(t)*np.sin(q),c[2]+.135*np.cos(t)+0*q],-1) for t in np.linspace(.02,pi*.54,8)]),CL,flip=True,M=Mx,rnd=CI[col])
def rope(B,f,P,col,off=.05,r=.020,n=26):
    P=np.array(P,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];q=np.linspace(0,t[-1],n);L=[];
    for x,y in zip(np.interp(q,t,P[:,0]),np.interp(q,t,P[:,1])):
        h=aim(f,x,y)
        if h: L.append(h[0]+h[1]*off)
    L=np.array(L);m=np.array([np.median(L[max(0,i-1):i+2],0) for i in range(len(L))]);B.tube(m,r,5,CL,rnd=CI[col]);return m
def climbers():
    f=861;B=A.Build();W=[('us_shirt',330,440,'red',((2.7,.25),(2.2,-.35)),((1.5,1.25,.75),(.5,.45,.45))),('au_green',430,560,'yellow',((2.1,.3),(2.75,-.15)),((.5,.4,.4),(1.6,1.35,.8))),('us_plaid',150,540,'white',((2.8,.1),(1.7,-.4)),((1.4,1.2,.8),(.7,.6,.5))),('au_red',228,640,'blue',((1.9,.4),(2.6,-.2)),((.6,.5,.5),(1.5,1.3,.7)))];HP=[]
    for i,(who,x,y,col,ar,lg) in enumerate(W):
        h=aim(f,x,y);n=smooth_n(f,x,y,16);X,Y,Z_=frame(n,False);me=still(who,'stand');H=climbpose(me,ar,lg,i);me.name=f'us_climber_{i}';p=h[0]+n*.42-Z_*.95;Mx=mat4(-X,-Y,Z_,p);o=bpy.data.objects.new(f'us_climber_{i}',me);cN.objects.link(o);o.matrix_world=Matrix(Mx.tolist())
        helmet(B,Mx,H,col);hp=p+Z_*.95+n*.10;HP.append(hp);q=np.linspace(0,2*pi,13);B.tube([(.175*math.cos(a),.125*math.sin(a),.98) for a in q],.030,5,CL,M=Mx,rnd=CI['black']);[B.tube([(.18*math.cos(a),.13*math.sin(a),.95),(.20*math.cos(a),.15*math.sin(a),.78)],.022,4,CL,M=Mx,rnd=CI[k]) for a,k in((-.4,'steel'),(-.9,'red'),(3.5,'steel'),(4.,'yellow'))];log('climber',who,pix(f,hp),'nearest camera %.1f'%camd(hp))
    a=rope(B,f,[(318,352),(322,400),(331,432)],'yellow');rope(B,f,[(334,455),(352,500),(420,528),(431,552)],'yellow');rope(B,f,[(434,575),(470,640),(520,690)],'yellow')
    rope(B,f,[(160,420),(152,480),(150,530)],'blue');rope(B,f,[(153,555),(190,600),(228,630)],'blue');rope(B,f,[(230,655),(236,718)],'blue');rope(B,f,[(604,372),(606,470),(610,560),(618,716)],'teal',r=.012,n=60)
    # ledge camps hanging on the slab
    for j,(x,y,fly) in enumerate(((560,520,True),(700,585,False))):
        h=aim(f,x,y);n=smooth_n(f,x,y,30);X,Y,Z_=frame(n);p=h[0];Mx=mat4(X,Y,Z_,p);Mi=np.linalg.inv(Mx)
        def rock(lx,lz):      # how far the rock stands out at a place of the wall, in the frame of the ledge
            o=p+X*lx+UP*lz+Y*5;h_=hit(o,-Y,9.);return 0. if h_ is None else float((Mi@np.r_[h_[0],1])[1])
        s0=max(rock(q,0) for q in(-1.05,-.5,0,.5,1.05))+.05;W2,D2=1.06,1.10;az=2.05;a_=np.array([.05,max(rock(.05,az),rock(.05,az+.2))+.10,az]);ge=lambda k:GI[k]
        t_=lambda P,r,m,k=None,n_=6: B.tube(P,r,n_,m,M=Mx,rnd=.5 if k is None else ge(k))
        # frame: one bent aluminium tube, a bar across, cloth stretched and laced inside it
        q=np.linspace(0,pi/2,6);cr=np.concatenate([np.c_[sx*(W2-.13)+.13*np.cos(q0+q),s0+(D2-.13 if sy>0 else .13)+.13*np.sin(q0+q)] for sx,sy,q0 in((1,1,0),(-1,1,pi/2),(-1,-1,pi),(1,-1,1.5*pi))]);cr=np.r_[cr,cr[:1]];t_(np.c_[cr,0*cr[:,0]],.021,AL,n_=8);t_([(0,s0,-.02),(0,s0+D2,-.02)],.017,AL)
        u,v=np.meshgrid(np.linspace(-1,1,31),np.linspace(-1,1,19),indexing='ij');sit=((.56,),(.52,-.42))[j];zf=-.05*(1-u**4)*(1-v**4)-.012-sum(.085*np.exp(-((u*W2-q_)/.24)**2-((v-.55)/.45)**2) for q_ in sit)+.010*wd.fbm(u*3+j*7,v*2.4,4,5);rr=1-.055*(np.abs(u*v)**5);B.grid(np.stack([u*(W2-.055)*rr,s0+D2/2+v*(D2/2-.055)*rr,zf],-1),GE,smooth=True,M=Mx,rnd=ge(('slate','olive')[j]))
        for e in np.linspace(-.88,.88,9): [t_([(e*W2,s0+D2/2+sg*(D2/2-.07),-.015),(e*W2,s0+D2/2+sg*D2/2,0)],.007,GE,'web',4) for sg in(-1,1)]
        # six straps to one hanging point, with buckles, and the sling above it
        for c_ in((-W2,s0+.10),(W2,s0+.10),(-W2,s0+D2-.10),(W2,s0+D2-.10),(0,s0),(0,s0+D2)):
            c3=np.array([*c_,0.]);k3=np.cross(unit(a_-c3),[.3,1,.1]);k3=unit(k3)*.017;P3=np.stack([c3+(a_-c3)*t for t in np.linspace(0,1,5)]);B.grid(np.stack([P3-k3,P3+k3],1),GE,smooth=False,M=Mx,rnd=ge('web'));m3=c3+(a_-c3)*.30;B.box(tuple(m3),(.05,.03,.06),AL,M=Mx)
        t_([a_,a_+[0,-.03,.22],a_+[.02,-.09,.46]],.014,GE,'charcoal');q=np.linspace(0,2*pi,11);t_(np.c_[a_[0]+.045*np.cos(q),0*q+a_[1],a_[2]+.02+.055*np.sin(q)],.010,AL)
        inn=np.array([0,s0+D2*.35])
        if fly:
            # tent cloth from the one hanging point over the frame; tight along the three seams, hollow between them. The right side is rolled up
            cn=np.array([(-W2-.07,s0-.02),(-W2-.09,s0+D2+.05),(-.02,s0+D2+.13),(W2+.08,s0+D2+.05),(W2+.07,s0-.02)]);sk=np.array([0,.27,.50,.73,1.]);ph=np.linspace(0,.545,72);t=np.linspace(0,1,46);PH,TT=np.meshgrid(ph,t,indexing='ij');fx=np.stack([np.interp(ph,sk,cn[:,i]) for i in(0,1)],1);lc=np.zeros(len(ph))
            for i in range(4): m=(ph>=sk[i])&(ph<=sk[i+1]);lc[m]=np.sin(pi*(ph[m]-sk[i])/(sk[i+1]-sk[i]))
            zb=-.24+.15*lc**1.5+.02*wd.fbm(ph*20,0*ph,3,4);bt=np.c_[fx,zb];ang=np.interp(ph,sk,[-pi/2-.3,-.8,0,.8,pi/2+.3]);tp=np.c_[a_[0]+.060*np.sin(ang),a_[1]+.02+.055*np.cos(ang),np.full(len(ph),a_[2]-.03)]
            K=tp[:,None]*(1-t)[None,:,None]+bt[:,None]*t[None,:,None];iw=np.stack([inn[0]-K[...,0],inn[1]-K[...,1]],-1);iw/=np.maximum(np.linalg.norm(iw,axis=-1,keepdims=True),.05);LC=lc[:,None]
            d=.20*LC*np.sin(pi*TT**.85)+.028*np.sin(PH*88+3*wd.fbm(PH*6,TT*2,3,3))*(1-TT)**1.6*np.minimum(1,TT*9)+.042*wd.fbm(PH*11+TT*1.8,TT*2.1-PH*3,4,8)*np.minimum(1,TT*5)
            for cp_,sg in((.27,1),(.50,-1),(.27,-1)): e_=(PH-cp_)*sg*3.2;d+=.030*np.sin(((1-TT)*1.1-e_*1.3)*21)*np.exp(-((1-TT)**2+e_**2)*5.5)*(e_>0)*np.minimum(1,e_*9)      # creases running out of the corners
            K[...,:2]+=iw*d[...,None];K[...,2]-=.05*LC*np.sin(pi*TT);B.grid(K,FY,uv=np.stack([PH,1-TT],-1).reshape(-1,2),smooth=True,M=Mx,rnd=np.repeat(np.interp(ph,[0,.265,.275,.495,.505,.66],[.2,.2,.8,.8,.45,.45])[:,None],46,1).ravel())
            ow=np.concatenate([-iw*.006,0*iw[...,:1]],-1)
            for sm_ in(.27,.50): i=int(np.argmin(np.abs(ph-sm_)));t_((K+ow)[i],.010,GE,'sand',5)
            t_((K+ow)[:,25],.006,GE,'sand',4);t_((K+ow)[:,-1],.011,GE,'web',5);i=np.arange(0,46,2);t_(K[-1][i]+[.03,0,0],.040*(1+.35*wd.fbm(i*.35,0*i,3,2))*np.interp(i,[0,6,40,45],[.5,1,1,.6]),FY,None,9);[t_([K[-1][k_]+[.03+.052*math.cos(e),.052*math.sin(e),0] for e in np.linspace(0,2*pi,9)],.008,GE,'charcoal',4) for k_ in(10,22,34)]
            for e in(.0,.27,.50,.545): i=int(np.argmin(np.abs(ph-e)));q0=K[i,-1];t_([q0,q0*[.93,.93,1]+[0,0,-.02],(np.clip(q0[0],-W2,W2),min(q0[1],s0+D2),0)],.006,GE,'web',4)
            for sg in(-1,1): lz=-1.35;t_([(sg*W2,s0+D2,-.02),(sg*.55,rock(sg*.55,lz)+.02,lz)],.006,GE,'web',4)
        else:      # fly packed in a roll under the anchor, a sleeping bag on the cloth
            z_=np.linspace(0,1,15);t_(np.c_[a_[0]+.16+.03*np.sin(z_*5),a_[1]+.10+.25*z_,a_[2]-.12-.95*z_],.075*np.interp(z_,[0,.06,.5,.94,1],[.25,.9,1.1,.95,.2])*(1+.22*wd.fbm(z_*9,0*z_,3,6)),FY,None,10);[t_([(a_[0]+.16+.085*math.cos(e),a_[1]+.10+.25*k_+.085*math.sin(e),a_[2]-.12-.95*k_) for e in np.linspace(0,2*pi,9)],.008,GE,'charcoal',4) for k_ in(.22,.55,.85)]
            z_=np.linspace(0,1,19);t_(np.c_[-.95+.95*z_,s0+.24+.05*np.sin(z_*6),.05+.02*np.sin(z_*9)],np.interp(z_,[0,.05,.3,.9,1],[.03,.11,.14,.10,.03])*(1+.18*wd.fbm(z_*8,0*z_,3,3)),GE,'burgundy',10)
        # haul bags: soft sacks that lean on the rock, rolled tops, webbing, different heights
        def bag(lx,ly,top,L,r_,col,sd,lean=0.):
            rq=np.random.default_rng(sd);zt=np.linspace(0,1,17);prf=np.interp(zt,[0,.04,.12,.30,.75,.92,.98,1.],[.16,.42,.86,1.,1.04,.90,.55,.05])*r_;th=np.linspace(0,2*pi,25);y0=max(ly,max(rock(lx,top-L*e) for e in(.15,.5,.95))+r_+.015);sh=(np.abs(np.cos(th))**4+np.abs(np.sin(th))**4)**(-.17);Q=[]
            for z1,r1 in zip(zt,prf): rr=r1*sh*(1+.13*wd.fbm(np.cos(th)*1.4+sd,np.sin(th)*1.4+z1*3.2,4,sd)+.05*wd.fbm(np.cos(th)*4,np.sin(th)*4+z1*9,3,sd+3));Q.append(np.stack([lx+lean*z1*L+rr*np.cos(th),y0+rr*np.sin(th)*.86,top-L*z1+0*th],-1))
            Q=np.stack(Q);Q[:,-1]=Q[:,0];B.grid(Q[::-1],GE,smooth=True,M=Mx,rnd=ge(col));c0=np.array([lx,y0,top]);t_([c0+[-r_*.72,0,.035],c0+[0,.012,.050],c0+[r_*.72,0,.032]],[.034,.042,.034],GE,col,9)      # rolled top
            for k_ in(3,9,15,21): t_(Q[1:15,k_]+(Q[1:15,k_]-[lx,y0,0])*[.035,.035,0],.010,GE,'web',4)
            for z1 in(5,11): t_(Q[z1]+(Q[z1]-[lx,y0,0])*[.03,.03,0],.009,GE,'charcoal',4)
            t_([c0+[-r_*.6,0,.04],c0+[0,-.01,.17],c0+[r_*.6,0,.04]],.009,GE,'web',4);return c0+[0,-.01,.17]
        for k_,(lx,dy,top,L,r_,col,le) in enumerate(((-.70,.42,-.42,.62,.135,'charcoal',.03),(.20,.50,-.78,.70,.150,'sand',-.02),(.47,.40,-.98,.55,.125,'burgundy',.06),(.98,.62,-.30,.30,.075,'olive',0.)) if fly else ((.62,.45,-.46,.66,.145,'slate',.02),(.36,.42,-.84,.58,.130,'rust',-.05),(-.93,.65,-.28,.32,.080,'charcoal',0.))):
            c0=bag(lx,s0+dy,top,L,r_,col,11+j*10+k_,le);t_([c0,(lx*.92,s0+min(dy,D2-.1),-.02)],.009,GE,'web',4)
        for k_ in range(7): e=np.linspace(0,2*pi,19);cx_=(-.32,-.55)[j];t_(np.c_[cx_+(.085+.010*k_)*np.sin(e),s0+D2-.02+.012*k_-.03+.012*np.sin(e*3+k_),-.27-.012*k_+(.23+.012*k_)*np.cos(e)],.0085,GE,('teal','rust')[j],4)      # coiled rope
        b=math.degrees(math.atan2(Y[0],Y[1]))
        for k_,(sx,hd) in enumerate(zip(sit,((12,),(8,-14))[j])): q=Mx@[sx,s0+D2-.20,-.50,1];pp.place(['au_red','us_polo','au_green'][k_+j],'sit',tuple(map(float,q[:3])),b+hd,lod=0,coll=cN,name=f'us_ledge_sitter{j}{k_}')
        USED.append((p,2.6));log('portaledge',pix(f,p),'nearest camera %.1f'%camd(p),'rock at the bed %.2f'%s0,'anchor',a_.round(2))
    put(B,'us_climb_gear')
section(climbers)
# ---------------- a film on the rock: its own faces, lifted by a centimetre or two
def skin(name,p0,X,Z_,n,ra,rb,dep,mat,off=.014,uv=None,fade=None,_c={}):
    k=0
    for nm in('us_walls','us_terrain'):
        if nm not in _c:
            o=bpy.data.objects[nm];me=o.evaluated_get(dg).data;me.calc_loop_triangles();co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);tr=np.empty(len(me.loop_triangles)*3,'i');me.loop_triangles.foreach_get('vertices',tr);W_=np.array(o.matrix_world);_c[nm]=(co.reshape(-1,3).astype(float)@W_[:3,:3].T+W_[:3,3],tr.reshape(-1,3))
        co,tr=_c[nm];d=co-p0;a,b,c=d@X,d@Z_,d@n;ok=(np.abs(a)<ra)&(np.abs(b)<rb)&(np.abs(c)<dep);T_=tr[ok[tr].all(1)]
        if not len(T_): continue
        ix,iv=np.unique(T_,return_inverse=True);T_=iv.reshape(-1,3);P=co[ix];N=np.cross(P[T_[:,1]]-P[T_[:,0]],P[T_[:,2]]-P[T_[:,0]]);N*=np.where(N@n<0,-1,1)[:,None];vn=np.zeros_like(P);[np.add.at(vn,T_[:,i],N) for i in range(3)];vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9);P=P+vn*off;ab=np.c_[a[ix],b[ix]];ab=ab if uv is None else uv(ab)
        A.mesh(f'{name}_{k}',P,tris=T_,uv=ab,mats=[M[mat]],coll=cN,attrs=dict(fade=np.ones(len(P)) if fade is None else fade(np.c_[a[ix],b[ix]])));k+=1;log(name,nm,'faces',len(T_),'edge %.2f m'%np.median(np.linalg.norm(P[T_[:,0]]-P[T_[:,1]],axis=1)))
# ---------------- petroglyphs on a dark varnished panel
def glyphs():
    f,cx,cy=853,1015,520;n=smooth_n(f,cx,cy,60);X,Y,Z_=frame(n,False);p0=aim(f,cx,cy)[0]
    def on(a,b,off):
        h=hit(p0+X*a+Z_*b+n*3.,-n,7.);return p0+X*a+Z_*b if h is None else h[0]+n*off
    log('panel',pix(f,p0),'nearest camera %.1f'%camd(p0),'normal',n.round(2))
    skin('us_glyph_varnish',p0+X*.3,X,Z_,n,10.5,8.,3.5,VA)
    B=A.Build();r=np.random.default_rng(5);WR=[.8]
    def line(L,w=.085):      # pecked by hand: thin, ragged on both sides, never quite straight
        w=w*.56;L=np.array(L,float)*.74+[.35,.1];t=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))];q=np.linspace(0,t[-1],max(4,int(t[-1]/.042)));c=np.stack([np.interp(q,t,L[:,i]) for i in(0,1)],1)+.016*np.stack([wd.fbm(q*3+r.uniform(0,99),0*q,3,i) for i in(1,2)],1);d=np.gradient(c,axis=0);d/=np.maximum(np.hypot(*d.T),1e-6)[:,None];m=np.c_[-d[:,1],d[:,0]];wa,wb=[w*(.5+.30*r.normal(size=len(q)).clip(-1.2,1.4)) for _ in(0,1)];K=np.stack([np.array([on(*(c_-m_*w_),.034) for c_,m_,w_ in zip(c,m,wa)]),np.array([on(*(c_+m_*w_),.034) for c_,m_,w_ in zip(c,m,wb)])],1);B.grid(K,GY,flip=False,rnd=np.repeat(np.clip(WR[0]+.13*wd.fbm(q*1.3+r.uniform(0,99),0*q,3,4)+r.normal(0,.05),0,1),2))
    def worn(w,fn,*a_): WR[0]=w;fn(*a_)
    def ring(x,y,s,w=.08): line([(x+s*math.cos(q),y+s*math.sin(q)) for q in np.linspace(0,2*pi,25)],w)
    def sheep(x,y,s,d=1):
        for k in range(5): line([(x-.42*s*d,y+(k-2)*.055*s+.06*s),(x,y+(k-2)*.075*s),(x+.42*s*d,y+(k-2)*.055*s+.08*s)],.085*s)
        for q in(-.36,-.22,.24,.38): line([(x+q*s*d,y-.05*s),(x+(q+.03)*s*d,y-.52*s)],.07*s)
        line([(x+.42*s*d,y+.10*s),(x+.60*s*d,y+.34*s),(x+.76*s*d,y+.28*s)],.11*s);[line([(x+.60*s*d+s*d*(.02-R_*math.sin(q)),y+.36*s+R_*s*(1-math.cos(q))*.9) for q in np.linspace(0,3.6,10)],.055*s) for R_ in(.20,.28)];line([(x-.44*s*d,y+.08*s),(x-.56*s*d,y+.18*s)],.05*s)
    def man(x,y,s,arms=1):
        for k in range(7): q=(k-3)/3;line([(x+q*.26*s,y+.42*s),(x+q*.12*s,y-.18*s)],.095*s)
        ring(x,y+.62*s,.10*s,.12*s);[line([(x+i*.27*s,y+.40*s),(x+i*.50*s,y+.34*s),(x+i*.52*s,y+(.72 if arms else .02)*s)],.065*s) for i in(-1,1)];[line([(x+i*.08*s,y-.16*s),(x+i*.12*s,y-.66*s),(x+i*.24*s,y-.68*s)],.07*s) for i in(-1,1)];[line([(x+i*.07*s,y+.72*s),(x+i*.20*s,y+.92*s)],.04*s) for i in(-1,1)]
    def spiral(x,y,s): line([(x+s*q/14*math.cos(q),y+s*q/14*math.sin(q)) for q in np.linspace(.6,14,70)],.075)
    def sun(x,y,s): ring(x,y,.5*s);ring(x,y,.22*s);[line([(x+.58*s*math.cos(q),y+.58*s*math.sin(q)),(x+.88*s*math.cos(q),y+.88*s*math.sin(q))],.07) for q in np.arange(0,6.2,.57)]
    for w,fn,*a_ in((.86,spiral,-3.6,1.1,.72),(.80,sheep,-2.0,1.35,1.0),(.62,sheep,-.55,1.62,.86),(.88,sheep,.75,1.30,1.0),(.70,sun,2.4,1.35,.80),(.40,man,3.75,.95,1.1),(.84,man,-3.9,-.85,1.2),(.52,man,-2.75,-.95,1.0,0),(.78,sheep,-1.3,-.35,1.08,-1),(.44,sheep,.15,-.22,.76,-1),(.90,man,1.35,-.85,1.25),(.66,spiral,2.65,-.70,.58),(.34,sheep,3.95,-1.05,1.0,-1),(.36,sheep,-.35,-1.55,.7),(.58,man,-5.0,.35,.8)): worn(w,fn,*a_)
    WR[0]=.60;line([(x_,-1.95+.13*((i%2)*2-1)+.04*r.normal()) for i,x_ in enumerate(np.linspace(-3.5,-1.5,12))],.075)
    for i in range(7): WR[0]=r.uniform(.4,.85);ring(-1.0+i*.33+.04*r.normal(),.56+.04*r.normal(),.05,.07)
    put(B,'us_glyphs');USED.append((p0,5.6))
section(glyphs)
# ---------------- thin spring in the cleft, ferns on both sides
def spring():
    f=859;L=[]
    for x,y in zip(np.interp(np.linspace(0,1,64),[0,.45,1],[962,976,992]),np.linspace(372,712,64)):
        h=aim(f,x,y);L.append(h[0] if h else L[-1])
    L=np.array(L);n=smooth_n(f,976,540,40);X,Y,_=frame(n);s=(L-L[0])@Y;s=np.array([np.median(s[max(0,i-3):i+4]) for i in range(len(s))]);u=(L-L[0])@X;k=np.ones(7)/7;pad=lambda q:np.convolve(np.pad(q,3,mode='edge'),k,'valid');z=np.minimum.accumulate(L[:,2]);P=L[0]+np.outer(pad(u),X)+np.outer(pad(s)+.16,Y);P[:,2]=pad(z);H=P[0,2]-P[-1,2];arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];U=np.linspace(-1,1,13);log('spring',pix(f,P[0]),pix(f,P[-1]),'%.1f m high'%H,'nearest camera %.1f'%min(camd(p) for p in P))
    mz=(P[0,2]+P[-1,2])/2;pc=np.array([*P[len(P)//2][:2],mz]);uz=lambda z_:np.interp(-z_,-P[:,2],(P-pc)@X);hh=H/2+1.2
    skin('us_seep_wet',pc,X,UP,Y,5.5,hh,6.,WE,.016,uv=lambda ab:np.c_[ab[:,0]-uz(ab[:,1]+mz),ab[:,1]],fade=lambda ab:ssm(hh,hh-1.4,ab[:,1])*ssm(-hh,-hh+1.,ab[:,1]))
    # drips: drops that hang and slide on the wet rock (a flowing thread looked like a cord, so there is none)
    B=A.Build();rd=np.random.default_rng(21)
    for i in range(150):
        z=rd.uniform(P[-1,2],P[0,2]);h=hit(pc+X*(uz(z)+rd.normal(0,.34))+UP*(z-mz)+Y*7,-Y,16.)
        if not h: continue
        q=h[0]+h[1]*.006;s=rd.uniform(.005,.010);d_=unit(-UP+h[1]*float(UP@h[1]));B.tube(np.stack([q-d_*s*5,q-d_*s*2,q,q+d_*s*1.1]),[s*.15,s*.5,s,s*.35],6,SE)
    put(B,'us_seep_drips')
    r=np.random.default_rng(8);V=[]
    for i in range(560):
        k_=int(r.integers(0,len(P)));sd=r.choice([-1,1]);q=P[k_]+X*sd*(.30+r.gamma(1.5,.34))+UP*r.uniform(-.4,.4)+Y*2.5;h=hit(q,-Y,6.)
        if h: V.append((*(h[0]+h[1]*.02),*h[1],r.uniform(.20,.46)*(1.25 if h[1][2]>.4 else 1.)))
    V=np.array(V);nn=V[:,3:6]*.75+[0,0,.55];eul=np.array([Vector(q).to_track_quat('Z','Y').to_euler() for q in nn]);A.scatter('us_seep_ferns',S_F,V[:,:3],eul,V[:,6],rg.integers(0,3,len(V)),cN)
    B=A.Build();D4.leaves(B,V[::2,:3]+V[::2,3:6]*.04,26,.10,FE,r,1.1,.1,2.6);put(B,'us_seep_moss');USED.extend((p,1.2) for p in P[::6])
section(spring)
# ---------------- cliff houses in the recess under the white rim, with ladders
def dwelling():
    f=871;cx,cy=470,555;n=smooth_n(f,cx,cy,70);X,Y,Z_=frame(n);p0=aim(f,cx,cy)[0];log('recess',pix(f,p0),'normal',n.round(2),p0.round(1));zz=np.arange(-11,9.01,.4);B=A.Build();r=np.random.default_rng(4);u=-9.4;k=0;FR=[]
    def prof(u): return np.array([(lambda h:-9. if h is None else (h[0]-p0)@Y)(hit(p0+X*u+UP*z+Y*16,-Y,40.)) for z in zz])
    PR=[prof(q) for q in np.arange(-10,10.1,1.)];S=np.array(PR);med=np.median(S,0);log('profile out of the wall by height',list(zip(zz[::3].round(1),med[::3].round(1))))
    TI=[(-1.9,2.3,(-9.2,5.8)),(-4.6,2.5,(-7.0,6.2)),(-7.2,2.4,(-3.4,3.0))]
    for ti,(zf0,ht0,(u0,u1)) in enumerate(TI):
        u=u0
        while u<u1:
            w=r.uniform(2.2,3.3);k+=1;j=int(np.clip(round(u+w/2+10),1,19));s=np.median(S[j-1:j+2],0);zf=zf0+r.uniform(-.25,.25);sf=float(np.interp(zf,zz,s))+r.uniform(.9,1.5)
            if ti==0: sf=min(sf,float(s[(zz>-1.)&(zz<1.6)].max())-.05)
            zb=zf
            while zb>zf-4. and np.interp(zb,zz,s)<sf: zb-=.2
            ht=ht0*r.uniform(.85,1.1)+(2.2 if (ti==1 and k%5==0) else 0);tw=ti==1 and k%5==3
            if ti and r.random()<.12: u+=w;continue
            if tw:
                ht=4.7;c0=mat4(X,Y,UP,p0+X*(u+w/2)+Y*(sf-.75));D4.lathe(B,[(1.55,zb-.5),(1.45,zf+1.),(1.30,zf+ht),(1.42,zf+ht),(1.42,zf+ht+.3),(0,zf+ht+.3)],AD,18,M=c0);[B.box((1.40*math.sin(q),1.40*math.cos(q),zf+h_),(.50,.24,.62),BL,rz=-q,M=c0) for q,h_ in((-.2,1.1),(.5,3.3),(-.7,3.4))]
            else:
                mt=mat4(X,Y,UP,p0+X*(u+w/2)+Y*sf);dd=3.4;B.box((0,-dd/2,(zb-.5+zf+ht)/2),(w-.10,dd,zf+ht-zb+.5),AD if r.random()<.35 else ST,M=mt,bev=.07);B.box((0,-dd/2,zf+ht+.09),(w,dd+.08,.20),ST,M=mt)
                for fl in range(int(max(1,ht//2.1))):
                    for q in np.linspace(-w/2+.72,w/2-.72,2):
                        if r.random()<.85: ww,hh=(.72,1.30) if (r.random()<.45 and fl==0) else (.50,.56);B.box((q,.0,zf+fl*2.2+(hh/2+(.15 if hh>1 else .95))),(ww,.10,hh),BL,M=mt);B.box((q,.05,zf+fl*2.2+(hh+(.22 if hh>1 else 1.02))),(ww+.35,.10,.12),WO,M=mt)
                    for q in np.arange(-w/2+.35,w/2-.1,.62): B.cyl((q,-.1,zf+1.98+fl*2.2),(q,.42,zf+1.98+fl*2.2),.070,None,6,WO,M=mt)
            FR.append((u+w/2,sf,zf,zb,ht));u+=w
    def ladder(uu,s0,z0,s1,z1):
        a_=np.array([p0+X*uu+Y*s0+UP*z0,p0+X*uu+Y*s1+UP*z1]);[B.tube([a_[0]+X*sd,a_[1]+X*sd+UP*.5],.055,6,WO) for sd in(-.30,.30)]
        for q in np.linspace(.03,.97,int(np.linalg.norm(a_[1]-a_[0])/.40)): c=a_[0]+(a_[1]-a_[0])*q;B.tube([c-X*.42,c+X*.42],.038,5,WO)
        log('ladder',pix(f,a_[0]),pix(f,a_[1]))
    near=lambda ti,uu:min((q for q in FR if abs(q[2]-TI[ti][0])<.5),key=lambda q:abs(q[0]-uu))
    for ti,uu in((1,-5.),(1,4.2),(2,-1.2),(2,2.)): lo,hi=near(ti,uu),near(ti-1,uu);ladder(uu,lo[1]-.35,lo[2]+lo[4]+.15,hi[1]+.12,max(lo[2]+lo[4]+1.6,hi[2]+1.5))
    for uu,h1 in((FR[-1][0]+2.6,5.5),(FR[-3][0]-1.6,5.5),(FR[0][0]+1.5,7.5)):      # long ladders up the red slab
        j=int(np.clip(round(uu+10),0,20));s=S[j];t=min(FR,key=lambda q:abs(q[0]-uu));z1=t[2]+1.3;z0=t[2]-h1;e1=t[1]+.25;zs=np.linspace(z0,z1,24);ss=np.interp(zs,zz,s);e0=float(np.interp(z0,zz,s))+.15;ln=e0+(e1-e0)*np.linspace(0,1,24);ln=ln+max(0.,float((ss-ln)[:20].max())+.12);a=np.array([p0+X*uu+Y*l+UP*q for l,q in zip((ln[0],ln[-1]),(z0,z1))])
        for sd in(-.34,.34): B.tube([a[0]+X*sd,a[1]+X*sd+UP*.5],.060,6,WO)
        nr=int(np.linalg.norm(a[1]-a[0])/.42)
        for q in np.linspace(.03,.97,nr): c=a[0]+(a[1]-a[0])*q;B.tube([c-X*.46,c+X*.46],.042,5,WO)
        log('ladder',pix(f,a[0]),pix(f,a[1]))
    put(B,'us_cliff_houses');log('houses',len(FR),[tuple(np.round(q,1)) for q in FR]);USED.extend((p0+X*q,3.4) for q in range(-9,10,3))
section(dwelling)
# ---------------- path on the white ledge, hikers with bright packs
def hikers():
    a,b=np.array([243.,757.]),np.array([213.,717.]);d=unit(b-a);m=np.array([d[1],-d[0]]);t=np.arange(0,np.linalg.norm(b-a),.8);O=np.arange(-8,8.01,.5);zt=-10.5;H=np.full((len(t),len(O)),-99.)
    for i,q in enumerate(t):
        for j,o in enumerate(O): h=down(*(a+d*q+m*o),zt+3.2);H[i,j]=-99. if h is None else h
    c=np.abs(H-zt)+1.5*np.abs(np.gradient(H,axis=1));c[H<-90]=60;D=c.copy();bk=np.zeros(D.shape,int)
    for i in range(1,len(t)):
        q=D[i-1][None]+3.*(O[:,None]-O[None])**2+.6*np.abs(H[i][:,None]-H[i-1][None]);bk[i]=q.argmin(1);D[i]=c[i]+q.min(1)
    j=int(D[-1].argmin());J=[j]
    for i in range(len(t)-1,0,-1): j=bk[i][j];J.append(j)
    J=np.array(J[::-1]);k=np.hanning(9)[1:-1];k/=k.sum();sm=lambda q:np.convolve(np.pad(q,3,mode='edge'),k,'valid');P=a+np.outer(t,d)+np.outer(sm(O[J]),m);T=unit_rows(np.gradient(P,axis=0));N=np.c_[T[:,1],-T[:,0]];cp=np.array(cam(873)[0])[:2]
    if np.mean(((cp-P)*N).sum(1))<0: N=-N
    z=np.array([max(down(*(p+n_*e),zt+3.4) or -99 for e in(-.7,0,.7)) for p,n_ in zip(P,N)]);z=np.where(z<-90,zt,z);z=np.maximum(sm(z),sm(sm(z)))+.12;log('path height',z.round(1)[::5],'offset',O[J][::5]);v=[(-2.3,.35),(-1.0,.06),(0,0),(.95,.02),(1.12,.16),(1.30,.10),(1.42,-.9),(1.75,-2.4),(2.3,-5.)]
    ft=np.array([[down(*(p+n_*e),h+.2,9.) for e in(1.4,1.8,2.3)] for p,n_,h in zip(P,N,z)],dtype=object);ft=np.array([min([h-6. if q is None else min(q-.5,h-.3) for q in r_]) for r_,h in zip(ft,z)],float);ft=np.array([ft[max(0,i-2):i+3].min() for i in range(len(ft))])
    K=np.stack([np.c_[P+N*e,z+h+.05*rg.normal(size=len(z))] for e,h in v[:6]],1);B=A.Build();B.grid(K[:,:4],PA,smooth=True);B.grid(K[:,3:],ST,smooth=False);q_=np.linspace(0,1,12);s_=np.arange(len(P))*.8
    W_=np.stack([np.c_[P+N*(1.26+.25*k_+(.42*wd.fbm(s_/2.6,0*s_+k_*(z-ft)/1.5,4,9)+.30*wd.fbm(0*s_+7,(z-(z-ft)*k_)/.9,3,2))*min(1,k_*5))[:,None],z+.12-(z+.12-ft)*k_] for k_ in q_],1);A.mesh('us_ledge_rock',W_.reshape(-1,3),quads=wd._quads(len(P),12,False),mats=[M[RO]],coll=cN,attrs=dict(depth=np.full(len(P)*12,20.)))
    for i in range(0,len(P),1): q=P[i]+N[i]*1.18;D4.rock(B,q[0],q[1],z[i]+.08,rg.uniform(.16,.34),rg,ST)
    w0=[];SP=np.linspace(4,len(P)-5,9).astype(int);cols_=['orange','blue','pink','yellow','red','teal','orange','yellow','blue'];who=['us_hiker','us_plaid','au_red','us_shirt','au_green','us_hiker','us_polo','us_plaid','au_jean'];act=['stand','stand','photo','stand','wave','stand','talk','stand','stand']
    K_=json.load(open(R+'/shared/people.json'))['people']
    for i,(s_,c_,w_,ac) in enumerate(zip(SP,cols_,who,act)):
        q=P[s_]+N[s_]*rg.uniform(-.2,.55);hd=math.degrees(math.atan2(*(T[s_]*(1 if i%3 else -1))))+rg.normal(0,20);ac=ac if ac in K_[w_]['actions'] else 'stand';pp.place(w_,ac,(float(q[0]),float(q[1]),float(z[s_]+.02)),hd,lod=0,coll=cN,name=f'us_packer_{i}');Mx=A.rotz(-math.radians(hd),(q[0],q[1],z[s_]+.02));r_=CI[c_];B.box((0,-.25,1.22),(.34,.24,.60),CL,M=Mx,bev=.09,rnd=r_);B.box((0,-.38,1.10),(.24,.10,.30),CL,M=Mx,bev=.04,rnd=CI['black']);B.cyl((-.24,-.25,1.60),(.24,-.25,1.60),.085,None,10,CL,M=Mx,rnd=CI['yellow' if c_!='yellow' else 'blue']);[B.tube([(sx,-.14,1.45),(sx,.0,1.50),(sx,.135,1.38),(sx*.9,.13,1.15),(sx,-.13,1.0)],.022,4,CL,M=Mx,rnd=CI['black']) for sx in(-.12,.12)];w0.append(pix(873,(*q,z[s_]+1)))
    put(B,'us_ledge_path');log('packers at f873',w0,'nearest camera %.1f'%min(camd((*p,h+1)) for p,h in zip(P,z)));
    st=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]      # walkers: the step loop of people.blend on an empty that moves at the speed of the step, pack on the back
    for i,(w_,c_,s0,di) in enumerate((('us_plaid','red',9.,1),('us_hiker','teal',17.,1),('au_green','orange',26.,-1),('us_shirt','yellow',35.,-1))):
        sp=K_[w_]['actions']['walk']['speed']
        def pose(f,s0=s0,di=di,sp=sp): q=float(np.clip(s0+di*sp*(f-873)/30,.5,st[-1]-.5));j_=min(int(np.searchsorted(st,q)),len(P)-1);x,y,h,tx,ty=[float(np.interp(q,st,v_)) for v_ in(P[:,0]-N[:,0]*.45,P[:,1]-N[:,1]*.45,z,T[:,0]*di,T[:,1]*di)];return Matrix.Translation((x,y,h+.02))@Matrix.Rotation(math.atan2(-tx,ty),4,'Z')
        e=MV.mover(f'us_ledge_walk{i}',cN,pose,873,[*range(840,905,4)]);w2=pp.place(w_,'walk',(0,0,0),0.,lod=0,coll=cN,name=f'us_ledge_walker{i}');w2.parent=e;B=A.Build();B.box((0,-.25,1.22),(.36,.25,.62),CL,bev=.09,rnd=CI[c_]);B.cyl((-.25,-.25,1.62),(.25,-.25,1.62),.09,None,10,CL,rnd=CI['blue' if i%2 else 'yellow']);o=put(B,f'us_ledge_pack{i}');o.parent=e
    USED.extend((np.r_[p,h],1.8) for p,h in zip(P[::2],z[::2]))
def unit_rows(v): return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)
section(hikers)
# ---------------- bighorn family, agaves and junipers on the skyline of the slab
g=A.mat('usl_sheep');p_=g.obj();M_sh=g.out(g.bsdf(g.mix(g.mix((.27,.165,.095),(.19,.110,.062),g.noise(p_,3.,6,.65).ss(.35,.65)),(.66,.58,.46),g.attr('pale').ss(.35,.65)),.9,g.bump(g.noise(p_,38.,4,.7),.4,.01),Specular_IOR_Level=.2))
def bighorn(name,ram=True,graze=0.,turn_=0.,step=0.):
    """one skin over lofted limbs: joined, remeshed and smoothed; pale rump, belly and muzzle; ringed horns"""
    B=A.Build();q=np.linspace(0,2*pi,17);bulk=1. if ram else .88
    def loft(L):      # rows of centre, half width, half height, square to the line of centres
        L=[(np.array(c,float),a,b) for c,a,b in L];T_=np.gradient(np.array([l[0] for l in L]),axis=0);G_=[]
        for (c,a,b),t in zip(L,T_): t=unit(t);x=unit(np.cross(t,[0,0,1.])) if abs(t[2])<.96 else np.array([1.,0,0]);u=np.cross(x,t);G_.append(c+np.outer(np.cos(q)*a,x)+np.outer(np.sin(q)*b,u))
        c0,c1=G_[0].mean(0),G_[-1].mean(0);B.grid(np.stack([0*G_[0]+c0]+G_+[0*G_[0]+c1]),0)
    b_=bulk;loft([((0,y,z),a*b_,c*b_) for y,z,a,c in((-.66,.82,.07,.08),(-.58,.81,.16,.19),(-.42,.79,.215,.245),(-.15,.75,.225,.245),(.12,.74,.235,.265),(.34,.77,.215,.275),(.50,.82,.165,.23),(.60,.86,.09,.13))])
    n0=np.array([0,.44,.90]);n1=n0+np.array([.10*turn_,.34,.32*(1-graze)-.62*graze]);hd=unit([.75*turn_,.86,-.42-.45*graze]);h1=n1+hd*.36;loft([(n0,.15*b_,.21*b_),((n0+n1)/2+[0,0,.03],.115*b_,.165*b_),(n1,.092,.125),(n1+hd*.03,.085,.10)]);loft([(n1-hd*.10,.05,.06),(n1-hd*.05,.092,.105),(n1+hd*.06,.096,.112),(n1+hd*.18,.070,.082),(n1+hd*.29,.050,.058),(h1,.040,.042)])
    sx_=unit(np.cross(hd,[0,0,1.]))
    for s_ in(-1,1):
        e=n1+sx_*s_*.085+[0,0,.05];loft([(e,.022,.030),(e+sx_*s_*.07-hd*.03+[0,0,.02],.030,.016),(e+sx_*s_*.15-hd*.06+[0,0,.02],.008,.006)])
        d=step*s_;loft([((s_*.115,.36,.80),.085,.13),((s_*.12,.38+d*.3,.55),.062,.082),((s_*.115,.39+d*.5,.41),.043,.050),((s_*.11,.39+d*.8,.22),.030,.034),((s_*.11,.40+d*.95,.08),.033,.038),((s_*.11,.42+d,.02),.040,.050)]);d=-d
        loft([((s_*.115,-.42,.84),.10,.19),((s_*.13,-.42+d*.3,.62),.085,.145),((s_*.125,-.47+d*.5,.45),.050,.070),((s_*.12,-.52+d*.7,.37),.038,.046),((s_*.115,-.49+d*.8,.20),.030,.034),((s_*.115,-.47+d*.95,.07),.034,.038),((s_*.115,-.45+d,.02),.041,.050)])
    loft([((0,-.62,.90),.035,.03),((0,-.69,.84),.03,.025),((0,-.71,.76),.012,.012)]);o=B.out(name+'_raw',[M_sh],cN);m=o.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.020;m.use_smooth_shade=True;m=o.modifiers.new('s','SMOOTH');m.factor=.5;m.iterations=5;bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o)
    co=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);pale=np.maximum.reduce([ssm(-.50,-.60,co[:,1])*ssm(.58,.68,co[:,2])*ssm(.165,.12,np.abs(co[:,0])),ssm(.60,.52,co[:,2])*ssm(.45,.50,co[:,2])*ssm(.42,.30,np.abs(co[:,1])),ssm(.24,.31,(co-n1)@hd)*(co[:,1]>.5),ssm(.40,.2,co[:,2])*ssm(.0,-.02,co[:,1]-np.where(co[:,1]>0,.385,-.49))*.9]);a=me.attributes.new('pale','FLOAT','POINT');a.data.foreach_set('value',pale.astype('f'));nf=len(me.polygons);tr=np.empty(nf,int);F_=[tuple(p.vertices) for p in me.polygons]
    H=A.Build();t=np.linspace(0,1,34);up=unit(np.cross(sx_,hd));up=up if up[2]>0 else -up
    for s_ in(-1,1):
        e=n1+sx_*s_*.045+up*.085
        if ram: an=-.35+5.35*t;c=e-hd*.155+up*.0+np.outer(.165*(1-.10*t)*np.cos(an),hd)+np.outer(.165*(1-.10*t)*np.sin(an+0.)*1.,-up*-1.)*1.+np.outer(.03+.17*t**1.2,sx_*s_);c=e+(c-c[0]);r_=.058*(1-t)**.6*(1+.07*np.sin(t*95))+.006
        else: c=e+np.outer(-.20*t,hd)+np.outer(.17*t-.10*t**2,up)+np.outer(.05*t,sx_*s_);r_=.021*(1-t)+.004
        H.tube(c,r_,9,0)
        for x,y in((s_*.11,.43+step*s_),(s_*.115,-.44-step*s_)): H.box((x,y,.022),(.075,.095,.05),1,bev=.018)
        H.box(tuple(n1+hd*.09+sx_*s_*.088+up*.035),(.022,.030,.026),1,bev=.009)
    h=H.out(name+'_horn',[MB('usf_horn'),MB('usf_black')],None);log(name,'faces',nf,len(h.data.polygons));return me,h.data
def sky(f,x,maxd=45.):
    for y in range(4,716,4):
        h=aim(f,x,y)
        if h and h[2]<maxd: return h,y
    return None,None
def edgept(f,x,back):      # a place on top of the slab, a little behind its visible edge
    h,y=sky(f,x)
    if h is None: return None
    pos=np.array(cam(f)[0]);d=unit([*(h[0]-pos)[:2],0]);q=h[0]+d*back;z=down(q[0],q[1],q[2]+2.5,7.);return None if z is None else np.array([q[0],q[1],z]) if z>h[0][2]-.35 else h[0]
def skyline():
    f=862;E=[];cp_=np.array(cam(864)[0]);KD={'ram':bighorn('us_bighorn_ram',True,0.,.35,.05),'ewe':bighorn('us_bighorn_ewe',False,0.,-.5,-.04),'graze':bighorn('us_bighorn_graze',False,1.,0.,.06)}
    for i,(x,kd,sc_,off) in enumerate((('272','graze',1.05,.5),('318','ewe',1.08,-.5),('352','ewe',.62,.9),('392','ram',1.28,.2),('440','graze',.66,2.7))):
        x=float(x);p=edgept(f,x,.45)
        if p is None: continue
        d=cp_-p;q=edgept(f,x+22,.45);e_=q-p if q is not None else np.array([.1,.4,0]);h=math.atan2(-e_[0],e_[1])+off;E.append(pix(f,p));USED.append((p,1.2))
        for me,nm in zip(KD[kd],('body','horn')): o=bpy.data.objects.new(f'us_bighorn_{i}_{nm}',me);cN.objects.link(o);o.location=p-[0,0,.03];o.rotation_euler[2]=h;o.scale=(sc_,)*3
    log('bighorns at f862',E,'at f864',[pix(864,(*p_[:3],)) for p_ in []]);PT=[];PJ=[]
    for x,kind,s,b in((40,'J',1.,.8),(120,'A',1.1,.3),(182,'Y',1.2,.3),(470,'A',1.3,.3),(520,'Y',1.1,.3),(585,'J',.9,.9),(640,'A',1.1,.3),(690,'Y',1.1,.3),(760,'J',.8,.5)):
        p=edgept(f,x,b)
        if p is None: continue
        (PJ if kind=='J' else PT).append((*p,s,kind));USED.append((p,1.3))
    log('skyline plants',[(k[4],pix(f,k[:3])) for k in PJ+PT]);return PJ,PT
SKY=([],[])
def skyline_(): global SKY;SKY=skyline()
section(skyline_)
# ---------------- plants on ledges and in cracks along the whole climb
def plants():
    s=SCN[rg.permutation(len(SCN))];J,Ag,Yu,Tu=[list(q[:4]) for q in SKY[0]],[list(q[:4]) for q in SKY[1] if q[4]=='A'],[list(q[:4]) for q in SKY[1] if q[4]=='Y'],[];n=0
    for q in s:
        p,up,dist=q[:3],q[5],q[6]
        if camd(p+[0,0,1.])<6.5 or q[7]>=880: continue
        if up>.52:
            r_=rg.random();big=dist>16 and up>.62
            if not free(p,.9 if not big else 1.5): continue
            if big and r_<.24: J.append((*p,rg.uniform(.55,1.05)));USED.append((p,1.6))
            elif r_<.30 and up>.6: Ag.append((*p,rg.uniform(.8,1.25)));USED.append((p,1.0))
            elif r_<.50: Yu.append((*p,rg.uniform(.62,1.02)));USED.append((p,.9))
            else: Tu.append((*p,rg.uniform(.7,1.4)));USED.append((p,.7))
            n+=1
        if n>520: break
    m=0
    for q in s:      # cracks in steep rock: a point that lies deeper than its surroundings
        p,nn,dist,f=q[:3],q[3:6],q[6],q[7]
        if nn[2]>.35 or dist>60 or camd(p)<7 or not free(p,1.6): continue
        pos=np.array(cam(f)[0]);d=unit(p-pos);sd=unit(np.cross(d,UP));w=[hit(pos,p+sd*e+UP*g_-pos) for e,g_ in((-.9,0),(.9,0),(0,-.9),(0,.9))];w=[h[2] for h in w if h]
        if len(w)<4 or dist-np.mean(w)<.28: continue
        b=p-unit([*nn[:2],0])*.10;(J if rg.random()<.30 and dist>14 else Tu).append((*b,rg.uniform(.45,.75) if dist>14 else rg.uniform(.6,1.)));USED.append((p,1.7));m+=1
        if m>70: break
    for nm,S_,L,dz in(('us_face_junipers',S_J,J,.10),('us_face_agaves',S_A,Ag,.03),('us_face_yuccas',S_Y,Yu,.05),('us_face_tufts',S_T,Tu,.04)):
        L=np.array([l[:4] for l in L],float)
        if len(L): ix=np.where(np.arange(len(L))<len([q for q in SKY[1] if q[4]=='A']),0,rg.choice([1,3,1,3,1,3,2],len(L))) if S_ is S_A else rg.choice([0,1,1,2,1],len(L)) if S_ is S_Y else None;A.scatter(nm,S_,L[:,:3]-[0,0,dz],None,L[:,3],ix,cN)
        log(nm,len(L))
    log('in cracks',m)
section(plants)
# ---------------- two condors gliding close past
def condors():
    PC=A.linkcol('shared/birds.blend',['pose_condor'])['pose_condor'];gl=sorted(PC.objects,key=lambda o:o.name)[-1];K=bpy.data.collections.new('us_condor_glide');K.objects.link(gl);log('glide pose',gl.name,tuple(round(v,2) for v in gl.dimensions))
    for i,(f0,x,y,D,dr,sp,bank) in enumerate(((860.5,330,150,19.,(.30,.20),.40,.34),(873.,900,190,17.,(-.70,.45),.45,-.34))):
        pos,q=ray(f0,x,y);c=np.array(pos)+np.array(q)*D;lk=unit([*(np.array(cam(f0)[1])-np.array(pos))[:2],0]);rt=np.array([lk[1],-lk[0],0]);v=unit(rt*dr[0]+lk*dr[1])*sp
        def pose(f,c=c,v=v,f0=f0,bank=bank): u=f-f0;w=.0045*(1 if bank<0 else -1);a=w*u;d=np.array([v[0]*math.cos(a)-v[1]*math.sin(a),v[0]*math.sin(a)+v[1]*math.cos(a),0]);p=c+d*u+UP*(.02*u);return Matrix.Translation(p.tolist())@Matrix.Rotation(math.atan2(-d[0],d[1]),4,'Z')@Matrix.Rotation(bank,4,'Y')@Matrix.Rotation(.05,4,'X')@Matrix.Scale(3.1,4)
        e=MV.mover(f'us_condor_{i}',cN,pose,862,[*range(740,911,5)]);e.instance_type='COLLECTION';e.instance_collection=K
        dd=[(f,round((pose(f).translation-cam(f)[0]).length,1),pix(f,pose(f).translation)) for f in np.arange(f0-10,f0+12,2)];log('condor',i,'nearest %.1f m'%min((pose(f).translation-cam(f)[0]).length for f in np.arange(840,899,.5)),dd)
        hh=[hit(pose(f).translation,(0,0,-1),200) for f in(f0-8,f0,f0+8)];log('   above rock',[h and round(h[2],1) for h in hh])
section(condors)
# ---------------- the ledge at 'plank' and the slope at f 785 left: boulders, brush, trails
M.append(MB('usf_block_red'));RB=len(M)-1;SM=bpy.data.collections['us_src_scrubmini']
def paim(x,y):
    o,l=Vector((-118.3,700.25,-57.3)),Vector((-.3,640.6,-97.9));q=(l-o).normalized().to_track_quat('-Z','Y');return hit(o,q@Vector(((x/1280-.5)*36/95,(.5-y/720)*9/16*36/95,-1.)))
def footpath(B,L,w):
    L=np.array(L);t=np.r_[0,np.cumsum(np.hypot(*np.diff(L[:,:2],axis=0).T))];q=np.arange(0,t[-1],.8);P=np.stack([np.interp(q,t,L[:,i]) for i in(0,1)],1);k=np.hanning(9)[1:-1];k/=k.sum();P=np.stack([np.convolve(np.pad(P[:,i],3,mode='edge'),k,'valid') for i in(0,1)],1);z0=np.interp(q,t,L[:,2]);T=unit_rows(np.gradient(P,axis=0));N=np.c_[T[:,1],-T[:,0]];v=np.linspace(-w/2,w/2,7);Z=np.array([[(down(*(p+n*e),z+2.5) if down(*(p+n*e),z+2.5) is not None else z) for e in v] for p,n,z in zip(P,N,z0)]);zc=np.convolve(np.pad(Z.mean(1),3,mode='edge'),k,'valid');Z=np.maximum(Z,zc[:,None]-.2)+.07-.16*(np.abs(v)>w/2-.01);B.grid(np.concatenate([P[:,None]+N[:,None]*v[None,:,None],Z[...,None]],-1),PA,smooth=True)
    for i in range(0,len(P)):
        for sd in(-1,1):
            if rg.random()<.55: p=P[i]+N[i]*sd*(w/2+rg.uniform(.05,.3));D4.rock(B,p[0],p[1],zc[i]+.05,rg.uniform(.14,.36),rg,ST)
    return P
def dress(name,H,nb,np_,path,sz=(.5,2.2)):
    """H: hits on the ground. boulders, brush, small plants, all kept off the path"""
    B=A.Build();P=footpath(B,path,1.45) if len(path)>3 else np.zeros((1,2));H=[h for h in H if h[1][2]>.55 and camd(h[0])>9 and np.min(np.hypot(*(P-h[0][:2]).T))>1.8];rg.shuffle(H);Q=[];k=0
    for h in H[:nb]:
        s=float(np.clip(rg.lognormal(-.35,.6),*sz));D4.rock(B,h[0][0],h[0][1],h[0][2]-.18*s,s,rg,RB)
        for j in range(rg.integers(1,4)): a=rg.uniform(0,6.28);e=s*rg.uniform(1.,1.9);x,y=h[0][0]+e*math.cos(a),h[0][1]+e*math.sin(a);z=down(x,y,h[0][2]+1.5,5.);z is not None and D4.rock(B,x,y,z-.05,s*rg.uniform(.18,.45),rg,RB)
    put(B,name)
    if len(H)>nb: L=np.array([h[0] for h in H[nb:nb+np_]]);A.scatter(name+'_brush',SM,L-[0,0,.14],None,rg.uniform(.55,1.05,len(L)),None,cN);L=np.array([h[0] for h in H[nb+np_:nb+int(np_*1.9)]]);len(L) and A.scatter(name+'_tufts',S_T,L-[0,0,.04],None,rg.uniform(.8,1.5,len(L)),None,cN)
    log(name,'flat places',len(H))
def plank():
    H=[h for h in(paim(rg.uniform(300,1180),rg.uniform(400,700)) for _ in range(1500)) if h and h[2]<165];pa=[paim(x,y) for x,y in((430,478),(520,492),(610,520),(690,552),(780,585),(870,622),(960,655))];pa=[h[0] for h in pa if h and h[1][2]>.3];dress('us_plank_ledge',H,34,42,pa)
section(plank)
def left785():
    H=[h for h in(aim(785,rg.uniform(0,720),rg.uniform(0,420)) for _ in range(3500)) if h and 40<h[2]<125];log('flat at f785 left',sum(h[1][2]>.55 for h in H));pa=[]
    pa=[h[0] for h in(aim(785,x,y) for x,y in((14,282),(60,268),(120,258),(180,256),(250,256),(320,262),(385,260),(440,246),(485,228),(530,216))) if h and h[1][2]>.35 and h[2]<90]
    log('trail points',[tuple(p.round(0)) for p in pa]);ok=[pa[0]] if pa else []
    for p in pa[1:]:
        if np.linalg.norm(p-ok[-1])<14: ok.append(p)
    dress('us_left785',H,46,60,ok)
section(left785)
