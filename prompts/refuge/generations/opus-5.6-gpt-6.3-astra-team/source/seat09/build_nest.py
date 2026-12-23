import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *


R=random.Random(43772)
u=R.uniform;pick=R.choice
def unit(a):return V((cos(a),sin(a),0))
def atm(r,a,z):return unit(a)*r+Z*z
def living_mat(name,rough,amount):
    mat=material(name,'865B42',rough,sheen=amount)
    nt=mat.node_tree;nodes=nt.nodes;links=nt.links;bs=nodes.get('Principled BSDF')
    pigment=nodes.new('ShaderNodeVertexColor');pigment.layer_name='pigment';pigment.location=(-710,240)
    noise=nodes.new('ShaderNodeTexNoise');noise.location=(-740,-140)
    coords=nodes.new('ShaderNodeTexCoord');coords.location=(-940,-160)
    links.new(coords.outputs['Object'],noise.inputs['Vector'])
    noise.inputs['Scale'].default_value=770;noise.inputs['Detail'].default_value=2.3
    mul=nodes.new('ShaderNodeMixRGB');mul.location=(-325,250);mul.blend_type='MULTIPLY';mul.inputs[0].default_value=.55
    links.new(pigment.outputs[0],mul.inputs[1]);links.new(noise.outputs['Fac'],mul.inputs[2]);links.new(mul.outputs[0],bs.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump');bump.location=(-340,-110)
    bump.inputs['Strength'].default_value=.23;bump.inputs['Distance'].default_value=.00022
    links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs[0],bs.inputs['Normal'])
    return mat
class Loom(Mesh):
    def __init__(self):
        super().__init__();self.index=[];self.phase=[];self.count=0
    def strand(self,pts,r,c,n=4,aspect=1,roll=0,twist=0,taper=.42,st=.1,dur=.38):
        """Elliptical reed section, parallel transport around the spine."""
        N=len(pts)-1;first=len(self.v);dark=u(.48,.79);bright=u(1,1.25)
        c=color(c);D=(pts[1]-pts[0]).normalized()
        base=D.cross(Z if abs(D.z)<.985 else X).normalized();seed=u(0,tau)
        self.count+=1
        for i,P in enumerate(pts):
            v=i/N;d=(pts[min(N,i+1)]-pts[max(0,i-1)]).normalized()
            y=d.cross(base).normalized();base=y.cross(d).normalized()
            a=roll+twist*(v-.5);ac=cos(a);asi=sin(a)
            xax=(base*ac+y*asi)*aspect;yax=y*ac-base*asi
            wid=r[i] if isinstance(r,list) else r*(1-taper*abs(2*v-1)**5)*(.98+.038*sin(seed+v*19))
            row=[]
            for j in range(n):
                angle=tau*(j+.125)/n
                q=P+(xax*cos(angle)+yax*sin(angle))*wid
                tint=c*mix(dark,bright,.5+.35*sin(seed+v*7)+.15*cos(angle))
                row.append(self.vert(q,c=tint))
                self.index.append((first+j,n,i));self.phase.append((st,N/dur,N))
            if i:self.link(prev,row,True)
            prev=row
    def animate(self,ob):
        for name,values in [('loom_index',self.index),('loom_phase',self.phase)]:
            attr=ob.data.attributes.new(name,'FLOAT_VECTOR','POINT')
            attr.data.foreach_set('vector',np.array(values,dtype=np.float32).ravel())
        # Each ring samples its original position or the advancing tip. Works on bark, moss and tapered twigs.
        group=bpy.data.node_groups.new('S9_Weave the cup','GeometryNodeTree')
        g=group.interface;g.new_socket(name='Geometry',in_out='INPUT',socket_type='NodeSocketGeometry')
        value=group.nodes.new('ShaderNodeValue');value.location=(-1480,705);value.label='Shared nest_build'
        rc.drive(value.outputs[0],'default_value','nest_build')
        g.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
        def node(t,x,y):
            a=group.nodes.new(t);a.location=(x,y);return a
        def feed(s,x):
            if isinstance(x,(int,float)):s.default_value=float(x)
            else:group.links.new(x,s)
        def mathn(op,x,y,a,b=0):
            q=node('ShaderNodeMath',x,y);q.operation=op;feed(q.inputs[0],a);feed(q.inputs[1],b);return q.outputs[0]
        def field(name,x,y):
            n=node('GeometryNodeInputNamedAttribute',x,y);n.data_type='FLOAT_VECTOR';n.inputs[0].default_value=name
            sep=node('ShaderNodeSeparateXYZ',x+210,y);feed(sep.inputs[0],n.outputs['Attribute']);return list(sep.outputs)
        inp=node('NodeGroupInput',-1480,500);output=node('NodeGroupOutput',1540,480);geo=inp.outputs['Geometry']
        first,stride,row=field('loom_index',-1490,-140)
        start,rate,last=field('loom_phase',-1490,260)
        offset=mathn('SUBTRACT',-1080,430,value.outputs[0],start)
        length=mathn('MULTIPLY',-900,390,offset,rate)
        t=mathn('MAXIMUM',-535,330,mathn('MINIMUM',-700,330,length,row),0)
        lo=mathn('FLOOR',-320,315,t);hi=mathn('CEIL',-320,125,t)
        pos=node('GeometryNodeInputPosition',-110,-250)
        def read(r,y):
            d=mathn('MULTIPLY',-105,y,r,stride);idx=mathn('ADD',65,y,d,first)
            sample=node('GeometryNodeSampleIndex',255,y);sample.data_type='FLOAT_VECTOR';sample.domain='POINT'
            feed(sample.inputs['Geometry'],geo);feed(sample.inputs['Value'],pos.outputs[0]);feed(sample.inputs['Index'],idx)
            return sample.outputs['Value']
        mixnode=node('ShaderNodeMix',500,250);mixnode.data_type='VECTOR'
        feed(mixnode.inputs[0],mathn('FRACT',-320,-70,t));feed(mixnode.inputs[4],read(lo,300));feed(mixnode.inputs[5],read(hi,15))
        move=node('GeometryNodeSetPosition',710,475);feed(move.inputs['Geometry'],geo);feed(move.inputs['Position'],mixnode.outputs[1])
        cutoff=mathn('CEIL',510,-185,length)
        ahead=mathn('GREATER_THAN',732,-170,row,cutoff)
        unstarted=mathn('LESS_THAN',730,-345,length,.0001)
        delete=node('GeometryNodeDeleteGeometry',1110,470);delete.domain='POINT'
        feed(delete.inputs['Geometry'],move.outputs['Geometry']);feed(delete.inputs['Selection'],mathn('MAXIMUM',926,-138,ahead,unstarted))
        feed(output.inputs['Geometry'],delete.outputs['Geometry'])
        mod=ob.modifiers.new('Weave | CTRL nest_build','NODES');mod.node_group=group

twig=['493026','755039','684331','816449','946542','4D382D','644133']
grass=['D4AC63','BF8F48','AA803E','DAB579','A07341','9B6F3B','AB946B','C49A63','9B7858']
pale=['EDDBB2','D7B683','E4C89B','E7D6A7']
moss=['718037','758534','929742','4C672C','354517','536C2D','495622','879334']
inside=['62432D','73472F','815735','765C42','573B27','946638']


def bowl():
    ob=bpy.data.objects.new('NEST_ctrl',None);col=rc.collection('NEST');col.objects.link(ob)
    ob.location=rc.NEST_BASE;ob['rest_loc']=tuple(rc.NEST_BASE);ob.empty_display_size=.025
    rc.drive(ob,'location','nest_dip',f'{rc.NEST_BASE.z:.6f}-.012*v',2)
    m=Loom()
    def budget(layer):print(layer,'strands',m.count,'tris',len(m.f)*2)
    def shell(t,a,bias=0):
        h=clamp(t)*pi/2
        r=(94.5+bias)*sin(h)
        z=2+(81-2)*(1-cos(h))
        r+=(2.6*sin(3*a+1.2)+1.6*sin(7*a-t*2)+1.2*cos(11*a+t))*t
        z+=t*(1.2*sin(4*a+2)+1.1*cos(7*a+.7))
        return r,z
    # Dark split leaves under the exposed shell.
    for k in range(105):
        v=.06+.89*k/104;a0=u(0,tau);span=u(2.8,4.6);f=u(0,tau)
        pts=[]
        for j in range(23):
            q=j/22;a=a0+span*q
            r,z=shell(v+.046*sin(a*2+f),a,-6)
            pts.append(atm(r+1.7*sin(a*5+f),a,max(1.7,z+1.8*cos(a*3+f))))
        m.strand(pts,u(.93,1.45),pick(inside+twig),4,u(2.6,4.3),pi*.5*v,u(-1,1),st=v*.34,dur=u(.25,.42))
    budget('backing')
    for k in range(79):
        a0=u(0,tau);span=u(.22,1.04)*pick([-1,1]);f=u(0,tau)
        start=u(.035,.56);end=u(.82,1.008)
        pts=[]
        for j in range(22):
            t=j/21;a=a0+t*span+.035*sin(f+t*8)
            r,z=shell(mix(start,end,t),a,-1)
            pts.append(atm(r+2.6*sin(f+t*17)+u(-.75,.75),a,z+u(-.68,.68)))
        m.strand(pts,u(.6,1.46),pick(twig+grass[:3]),5,u(1,1.6),f,u(-2,2),.6,u(.05,.23),u(.44,.61))
    budget('runners')
    for k in range(355):
        v=u(.15,.98) if k<259 else u(.73,1)
        a0=u(0,tau);span=pick([-1,1])*u(.72,3.6);slant=u(-.25,.25);seed=u(0,tau)
        heavy=k%4==2;loose=k%5==1;highlight=k%21==17
        r0=u(-3.8,2.1);ext=u(4,18) if loose else 0;dz=u(-16,18) if loose else 0
        twist=u(-1.1,1.1)
        N=max(9,int(abs(span)*8.5+.5));pts=[]
        for j in range(N+1):
            q=j/N;a=a0+span*q
            run=max(.04,min(1.,v+slant*(q-.5)+.032*sin(3.8*a+seed)+.011*sin(11*a+seed)))
            r,z=shell(run,a,r0)
            r+=2.65*sin(a*5.7-seed)+.67*cos(a*13.7+seed)+u(-.55,.55)
            z+=.8*cos(a*9+seed)+u(-.63,.63)
            pts.append(atm(max(r,3)+ext*q**7,a,max(1.2,z+dz*q**7)))
        c=pick(pale) if highlight else pick(twig if heavy else grass)
        radius=u(.75,1.45) if heavy else u(.29,.81)
        m.strand(pts,radius,c,5 if heavy else 4,u(.87,1.28) if heavy else u(1.3,3.4),seed,twist*3,u(.28,.88),.18*v+u(.01,.44),u(.25,.368))
    budget('weft')
    # Fine lining, spiralling from a 30 mm floor to the lip.
    for k in range(166):
        v=R.random()**.77;f=u(0,tau);q=u(0,tau);span=u(1.55,4.2)*pick([-1,1])
        pts=[]
        for j in range(20):
            t=j/19; a=q+span*t
            h=pi*.5*clamp(v+.046*sin(a*2+f)+.066*(t-.5))
            r=72.5*sin(h)+1.8*sin(5*a-f)+u(-.52,.52)
            z=29+51*(1-cos(h))+1.2*cos(6*a+f)+u(-.55,.55)
            pts.append(atm(r,a,z))
        m.strand(pts,u(.33,.79),pick(inside+grass[:2]),4,u(1.4,3.4),pi/2*v,u(-2,2),st=u(.12,.59),dur=u(.23,.38))
    budget('lining')
    for k in range(94):
        a0=u(0,tau);span=u(.93,3.24)*pick([-1,1]);f=u(0,tau);r0=u(73,94);nz=u(0,6)
        pts=[]
        for j in range(23):
            q=j/22;a=a0+span*q
            r=r0+1.7*sin(4*a+f)+1.4*cos(7*a-f)+u(-.6,.6)
            z=83.4-((r0-84)/6.2)**2+1.3*sin(4.3*a+f)+1.5*sin(7*a-f)+.85*cos(9*a+f)-nz
            pts.append(atm(r,a,z))
        m.strand(pts,u(.48,1.26),pick(twig+grass+pale[:2]),4,u(1,2.25),f,u(-2,2),.65,u(.4,.67),u(.19,.3))
    # Plant the four supporting forks exactly under the IK targets.
    for feet,fw in ((rc.BIRD_A_FEET,rc.BIRD_A_DIR),(rc.BIRD_B_FEET,rc.BIRD_B_DIR),(V((-.056,-.067,.702)),unit(radians(8)))):
        for s in [-1,1]:
            p=(feet-rc.NEST_BASE)*1000+Z.cross(fw.normalized())*(11*s)
            a0=atan2(p.y,p.x);r0=V((p.x,p.y,0)).length
            for k in range(3):
                pts=[]
                for j in range(21):
                    t=(j-10)*.062;z=85.-t*t*21+sin(t*11)*1.1-k*.94
                    r=mix(r0,84,t*t*2)+[0,2.6,-2.6][k]+1.4*sin(t*13)
                    pts.append(atm(r,a0+t,z))
                m.strand(pts,[1.62,1.27,1.15][k],pick(['B98649','855533','AD7B52']),n=6,st=.51,dur=.34)
    budget('rim')
    for k in range(154):
        a=u(0,tau);r,z=shell(u(.53,1),a,1)
        p=atm(r,a,z);sign=pick([-1,1]);length=u(18,55)*sign
        dz=u(-33,18);sag=u(-8,8);seed=u(0,tau)
        pts=[]
        for j in range(11):
            t=j/10
            q=p+unit(a+pi*.5)*(length*t)+unit(a)*(t*3+1.3*sin(7*t+seed))+Z*(dz*t*t+sag*sin(pi*t)+1.1*cos(6*t+seed))
            pts.append(q)
        m.strand(pts,u(.17,.5),pick(grass+pale+twig[:3]),3,u(1,2.2),seed,u(-1.6,1.6),.87,u(.3,.71),u(.14,.262))
    budget('wisps')
    special(m);budget('features')
    # Uncombed light fibres folded over the rim and a few raised knots of green moss.
    for k in range(126):
        a=u(0,tau);v=u(.76,1.04);r,z=shell(v,a,2)
        if k<76:r,z=u(77,93),u(77,83)
        span=u(.28,1.15)*pick([-1,1]);f=u(0,tau);curl=u(-6,8)
        pts=[]
        for j in range(13):
            t=j/12;at=a+span*t
            height=z+sin(pi*t)*curl+2*cos(f+t*8)+.38*sin(t*21+f)
            pts.append(atm(r+1.8*cos(f+11*t)+3*sin(4*t),at,height))
        m.strand(pts,u(.11,.32),pick(pale+grass),3,u(1.05,1.92),f,curl,.78,u(.49,.72),u(.14,.25))
    for k,a in enumerate((-2.2,-1.68,-.91,-.76,-.36,.16,1.21,2.13)):
        p=atm(90 if k%2 else 85,a,84 if k%2 else 81)
        for j in range(15):
            start=p+unit(a+pi/2)*u(-5,5)+unit(a)*u(-3,3)-Z*u(1,4)
            d=(unit(u(0,tau))*.62+Z).normalized()
            top=start+d*u(3,7);tstart=u(.6,.78)
            m.strand([start,start+d*2,top],[.34,.5,.12],pick(moss),3,st=tstart,dur=.108)
            for i in range(3):
                d2=(unit(2.4*i+j)+Z*.56).normalized()
                q=top-d*(i*.82)
                m.strand([q,q+d2,q+d2*2.1],[.18,.51,.06],pick(moss[:4]),3,1.5,i,st=tstart+.08,dur=.061)
    budget('finishing')
    mesh=m.build('NEST',col,[living_mat('Grass | roots and reeds',.71,.13),living_mat('Hose | frayed tracer',.39,.03)])
    mesh.parent=ob;mesh['individual_strands']=m.count
    m.animate(mesh)
    return col


def special(m):
    # Long, torn piece of orange hose reinforcement, unravelling into orange and ochre filaments.
    def conduit(t):
        a=-2.62+1.46*t
        return atm(96+4.5*sin(t*13)+2*sin(t*25)-14*t**7,a,50+17*t+5*sin(t*7)-4*sin(t*14)+4*t**6)
    m.mat=1
    m.strand([conduit(j/41) for j in range(42)],1.31,'ED651C',6,1.36,.85,1.5,.47,.57,.275)
    for k in range(4):
        pts=[]
        for j in range(57):
            t=j/56
            p=conduit(t);a=-2.62+1.46*t
            ang=t*45+k*pi*.5
            p+=(unit(a)*cos(ang)+Z*sin(ang))*(1.22+6*t**10)
            pts.append(p)
        m.strand(pts,.29,['E65D12','FFA632','B73A0A','F7891D'][k],4,st=.575,dur=.288)
    m.mat=0
    # Peeling white birch ribbon with dark lenticels, split edges and a cinnamon underside.
    def ribbon(t,edge=0,shift=0):
        a=-1.65+1.14*t
        return atm(94-3*cos(t*12)+3*sin(t*17)+shift-9*(1-t)**7+6*t**10,a,61+13*t+6*cos(t*7)-2*sin(t*14)+edge)
    m.strand([ribbon(j/35,0,-.52) for j in range(36)],.68,'AC653C',6,6.7,pi/2,.32,.26,.52,.31)
    for k in range(9):
        pts=[]
        for j in range(33):
            t=j/32
            edge=(k-4)*.96*(1-.54*t**6)+u(-.27,.27)
            pts.append(ribbon(t,edge,.49+u(-.13,.13)+.35*sin(7*t+edge*.35)+max(0,edge*.42)*t**7))
        m.strand(pts,.295,pick(['E2D5BB','EBD9BE','DFCEAA','F0E2CA']),4,2.6,pi/2,.05,.15,.52,.31)
    for j in range(27):
        t=u(.08,.91);e=u(-3.1,3.1);w=u(.017,.088)
        m.strand([ribbon(t+w*i/5,e+u(-.16,.16),1.) for i in range(6)],u(.115,.31),pick(['473E35','70503A','664D3B']),3,1.5,pi/2,0,.62,.53+t*.31,.044)
    # Small clumps catch on knots, in the lining and under the lip.
    for k in range(29):
        a=2.4*k;v=u(.47,.966);r,z=shell2(v,a);seed=atm(r,a,z)
        for j in range(13):
            base=seed+unit(a+pi/2)*u(-6,6)+Z*u(-3,3)
            d=(unit(a)*u(.6,1.14)+Z*u(-.28,1.16)+unit(a+pi/2)*u(-.76,.76)).normalized()
            end=base+d*u(2.1,6.8)
            st=u(.58,.812)
            m.strand([base-d,base+.3*d,end],[.5,.43,.11],pick(moss),3,st=st,dur=.115)
            for i in range(3):
                c=mix(base,end,.2+.21*i)
                e=(d*.76+unit(a+2.4*i+j)*.76+Z*sin(i+j)).normalized()
                m.strand([c,c+e*.88,c+e*u(1.24,2.26)],[.12,.38,.03],pick(moss),3,1.5,i,st=st+.049,dur=.083)
def shell2(v,a):
    h=v*pi*.5;return (94.5+2.1*sin(3*a)+1.2*sin(7*a))*sin(h),2+79*(1-cos(h))
def tuft():
    m=Loom();col=rc.collection('TUFT')
    # Folded grasses, angular seed heads and two ears of fescue.
    for k in range(43):
        length=u(16,32);theta=u(0,tau);drift=unit(theta)*u(4,15);wave=unit(theta+pi/2)*u(-5,5);f=u(0,tau)
        p0=unit(theta)*u(0,.96)+Z*u(-1,2.9)
        pts=[]
        for j in range(10):
            t=j/9
            p=p0+drift*t**1.45+wave*sin(t*pi)-Z*(length*t-.8*sin(f+t*9))
            if k%8==2:p.z+=9*t**4
            pts.append(p)
        m.strand(pts,u(.142,.41),pick(grass+pale),4,u(1.2,2.55),f,u(-2,2),.9)
        if k in (3,16,35):
            for j in range(7):
                p=pts[5+j//2];d=unit(theta+pi*j)*.85+V((0,0,-1.5))
                m.strand([p,p+d*.72,p+d*1.75],[.14,.51,.03],pick(pale),4,1.38,f)
    for j in range(42):
        a=u(0,tau)
        c=unit(a)*u(1,6)+Z*u(-15,-5);c.x+=1.6
        m.strand([c*.22,c,c+unit(a)*1.4-Z*2],[.13,.46,.13],pick(moss),3)
        for i in range(4):
            q=c+unit(i*2.4+j)*1.35+Z*u(-2,2)
            m.strand([c,q,q*1.08],[.1,.53,.06],pick(moss),3,1.42,roll=a)
    # Down is a real branching feather, several hundred fine tapering white barbs.
    m.mat=1
    for k in range(7):
        angle=k*2.39;D=unit(angle);rt=unit(angle+pi/2)
        length=u(13.2,22.7)
        def rachis(t):
            return -Z*(2.6+t*length)+D*(4.2*t+5.45*t*t)+rt*(1.22*sin(3*t))
        m.strand([rachis(i/9) for i in range(10)],.18,'F7F1D9',3)
        for j in range(29):
            t=u(.09,.96);p=rachis(t)
            s=pick([-1,1]);width=(1.25+5.6*sin(t*pi)**.55)*u(.65,1.18)
            v=rt*(s*width)+D*u(-2.3,2.3)-Z*u(1.2,4)
            pts=[p+v*(i/5)+D*(2.26*sin(pi*i/5))-Z*(i/5)**2*u(.2,1.6) for i in range(6)]
            m.strand(pts,u(.078,.159),pick(['FEFBEE','EFE3C9','F4ECE3','FFF8E7']),3,1.15,roll=angle,taper=.86)
    # Loose ends of sedge fold over the grip. Both bills can pinch a real strand during the pass.
    m.mat=0
    for j in range(28):
        ang=2.399963*j+.08*sin(2*j);side=unit(ang);sweep=unit(ang+pi/2)
        length=u(8.4,13.8) if side.x<.43 else u(11.7,15.8)
        z0=u(-.79,.65);up=u(-1,1.3);f=u(0,tau)
        pts=[]
        for i in range(15):
            t=i/14
            p=side*(length*(t-.092)) + sweep*(.87*sin(4.7*t+f)+.32*cos(11*t+f))
            z=z0+up*sin(t*pi)+.33*sin(9*t+f)-4.5*t**6
            pts.append(p+Z*z)
        m.strand(pts,u(.15,.32),pick(grass+pale),3,u(1.45,2.47),f,u(-1.75,1.75),.79)
    # The longer trailing filaments slide free of the donor bill at release.
    for ang,length,drop in [(-1.14,13.4,1.55),(-.74,16.0,4.66),(-.42,18.3,5.75)]:
        pts=[unit(ang)*(length*t)+Z*(.43*sin(6*t)-drop*t**3)+unit(ang+pi/2)*(.34*sin(t*8)) for t in [i/14 for i in range(15)]]
        m.strand(pts,.26,pick(pale+grass),4,1.76,ang,.46,.78)
    for key in ('squash','sway','spread'):m.keys[key]={}
    for i,(x,y,z) in enumerate(m.v):
        t=clamp(-z/28)
        m.keys['squash'][i]=(x*.07,y*.12,-z*.46*t)
        m.keys['sway'][i]=(8.6*t*t,-2.2*t*t,x*.24*t)
        m.keys['spread'][i]=(x*.39*t,y*.34*t,2.1*t*t)
    o=m.build('TUFT',col,[living_mat('Sedge and moss',.7,.16),living_mat('Eiderdown',.77,.36)])
    o.data.shape_keys.key_blocks['sway'].slider_min=-1
    print('TUFT',o.dimensions[:],m.count,'accessories')
    return col
scene=rc.reset('S9 | Refuge | Weaving')
nest=bowl();down=tuft()
for f in (1,290,300,309,316,508,600):
    scene.frame_set(f);bpy.context.view_layer.update()
    before=time.perf_counter()
    tri=rc.tris(nest);nd=rc.tris(down)
    print(f,'NEST',tri,'TUFT',nd,'total',tri+nd,'z',bpy.data.objects['NEST_ctrl'].location.z,'seconds',time.perf_counter()-before)
    if f==1:assert tri==0
    if f==600:assert 130000<tri+nd<200000
save('nest','stage' in sys.argv)
