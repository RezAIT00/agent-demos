"""REFUGE | seat 08 | terrain, understory and sky.
Run Blender in background, -P build_world.py [-- --stage 0 --file tests/candidate.blend].
Outputs are replaced atomically. No lighting, cameras or stand-ins in the handoff.
"""
import os, sys
if sys.platform == "win32":
    import ctypes
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:
    os.nice(10)

sys.dont_write_bytecode=True
from pathlib import Path
import math, random, time, argparse
from math import sin, cos, pi, exp, sqrt, atan2, hypot, tau
from mathutils import Vector, Euler, Quaternion
import bpy, numpy as np
ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT.parent/'common'),str(ROOT)]
import refuge_common as rc

S = None
WORLD = None
R = random.Random(80741)
u,rand = R.uniform,R.random
def clamp(x,a=0,b=1): return max(a,min(b,x))
def smooth(t): t=clamp(t); return t*t*(3-2*t)
def rgba(c): return (*c,1.0) if isinstance(c,tuple) and len(c)==3 else c

class Graph:
    """Socket-based authoring helpers for editable, left-to-right node trees."""
    def __init__(self,tree):
        self.t=tree
        self.t.nodes.clear()
        self.constants={}
    def node(self,kind,label='',**attrs):
        n=self.t.nodes.new(kind)
        if label: n.label=label
        for k,v in attrs.items(): setattr(n,k,v)
        return n
    def set(self,s,value):
        if isinstance(value,bpy.types.NodeSocket): self.t.links.new(value,s)
        else: s.default_value=rgba(value) if s.type=='RGBA' else value
    def link(self,n,*args,**kw):
        for i,arg in enumerate(args):
            if arg is not None: self.set(n.inputs[i],arg)
        for k,v in kw.items(): self.set(n.inputs[k],v)
        return n
    def param(self,name,expr=None):
        if (name,expr) not in self.constants:
            v=self.node('ShaderNodeValue','CTRL • '+name).outputs[0]
            rc.drive(v,'default_value',name,expr)
            self.constants[name,expr]=v
        return self.constants[name,expr]
    def math(self,op,a,b=None,c=None,limit=False):
        n=self.node('ShaderNodeMath',operation=op,use_clamp=limit)
        return self.link(n,a,b,c).outputs[0]
    def add(self,a,b): return self.math('ADD',a,b)
    def mul(self,a,b): return self.math('MULTIPLY',a,b)
    def vec(self,op,a,b):
        n=self.node('ShaderNodeVectorMath',operation=op)
        self.set(n.inputs[0],a)
        self.set(n.inputs['Scale'] if op=='SCALE' else n.inputs[1],b)
        return n.outputs['Vector']
    def mix(self,f,a,b,op='MIX'):
        n=self.node('ShaderNodeMixRGB',blend_type=op)
        return self.link(n,f,a,b).outputs[0]
    def remap(self,x,low,hi,a=0.,b=1.,ease='SMOOTHSTEP'):
        n=self.node('ShaderNodeMapRange',interpolation_type=ease,clamp=True)
        return self.link(n,x,low,hi,a,b).outputs[0]
    def noise(self,pos,scale=1.,detail=3.,rough=.54,distort=0.,label=''):
        n=self.node('ShaderNodeTexNoise',label)
        return self.link(n,pos,Scale=scale,Detail=detail,Roughness=rough,Distortion=distort).outputs['Fac']
    def ramp(self,x,pairs):
        n=self.node('ShaderNodeValToRGB')
        n.color_ramp.interpolation='EASE'
        for i,(p,c) in enumerate(pairs):
            e=n.color_ramp.elements[i] if i<2 else n.color_ramp.elements.new(p)
            e.position=p; e.color=rgba(c)
        self.set(n.inputs[0],x)
        return n.outputs[0]
    def texture(self,name,vector):
        im=bpy.data.images.get('S8_'+name)
        if not im:
            im=bpy.data.images.load(str(ROOT/'maps'/(name+'.png')))
            im.name='S8_'+name
            if name.endswith('_disp'): im.colorspace_settings.name='Non-Color'
            im.pack()
        n=self.node('ShaderNodeTexImage',name,image=im)
        return self.link(n,vector).outputs[0]
    def layout(self):
        deps={n:[] for n in self.t.nodes}
        for link in self.t.links: deps[link.to_node].append(link.from_node)
        depth={}
        def get(n):
            if n not in depth: depth[n]=max([get(p) for p in deps[n]],default=-1)+1
            return depth[n]
        y={}
        for n in self.t.nodes:
            i=get(n)
            n.location=(i*310-900,y.get(i,0))
            y[i]=n.location.y-max(250,155+sum(1 for x in n.inputs if x.enabled)*26,
                                  390 if n.type in {'TEX_IMAGE','VALTORGB','TEX_NOISE'} else 0)
    def socket(self,name,kind='NodeSocketFloat',direction='INPUT',value=None,desc=''):
        s=self.t.interface.new_socket(name=name,in_out=direction,socket_type=kind)
        if value is not None: s.default_value=value
        if desc: s.description=desc
        return s

def make_sky():
    ng=bpy.data.node_groups.new('S8_sky','ShaderNodeTree')
    ng.use_fake_user=True
    g=Graph(ng)
    g.socket('time',value=1.,desc='Film frame number, including subframes. The time-lapse is internal.')
    g.socket('tod',value=0.,desc='REFUGE CTRL.tod, range 0 to 3.')
    g.socket('Color','NodeSocketColor','OUTPUT')
    inp=g.node('NodeGroupInput')
    fr,tod=inp.outputs['time'],inp.outputs['tod']
    # Actual outgoing world directions, with no sky shell in front of the camera.
    pos=g.node('ShaderNodeTexCoord').outputs['Generated']
    xyz=g.link(g.node('ShaderNodeSeparateXYZ'),pos)
    x,z=xyz.outputs['X'],xyz.outputs['Z']
    # Long lenticular lower banks shear under a higher, slower, brighter cloud deck.
    drift=g.add(g.mul(fr,.00155),g.remap(fr,192.,260.,0.,2.45))
    def windswept(scales,speed,offset,detail):
        p=g.vec('MULTIPLY',pos,scales)
        tr=g.vec('SCALE',(-speed,.048*speed,-.031*speed),drift)
        p=g.vec('ADD',g.vec('ADD',p,offset),tr)
        return g.noise(p,1.,detail,.555,.18,'Wind-sheared cloud layer')
    front=windswept((3.45,3.45,11.8),1.,(2.36,1.2,2.6),5.5)
    top=windswept((6.4,6.4,21.),.69,(4.73,-1.2,.64),4.2)
    density=g.add(g.mul(front,.8),g.mul(top,.2))
    sky=g.ramp(density,[(.30,(.084,.120,.177)),(.422,(.146,.2,.264)),(.506,(.313,.402,.487)),
                        (.589,(.74,.83,.89)),(.70,(1.25,1.27,1.22))])
    near_horizon=g.remap(z,-.03,.143,.78,.0)
    sky=g.mix(near_horizon,sky,(.56,.659,.708))
    # Soft backlight through thinner cloud on camera right. The sun is seat 5's.
    sky=g.mix(g.remap(x,-.16,.39,0.,.23),sky,(.9,1.,1.05),'ADD')
    cool=g.mix(density,(.48,.608,.714),(1.35,1.55,1.69))
    sunlit=g.mix(g.remap(x,-.42,.24), (2.12,1.63,.91),(.68,.798,.805))
    sunlit=g.mix(g.mul(top,.34),sunlit,(1.32,1.2,1.04),'ADD')
    forest=g.mix(g.remap(tod,1.,2.),cool,sunlit)
    forest=g.mix(g.remap(tod,2.,3.,0.,.64),forest,(.87,.989,1.04))
    result=g.mix(g.remap(tod,0.,1.),sky,forest)
    g.set(g.node('NodeGroupOutput').inputs['Color'],result)
    g.layout()
    return ng

def mat(name,color,rough=.72,metal=0):
    m=bpy.data.materials.new('S8_'+name)
    m.diffuse_color=rgba(color)
    if m.node_tree is None: m.use_nodes=True
    g=Graph(m.node_tree)
    b=g.node('ShaderNodeBsdfPrincipled')
    g.set(b.inputs['Base Color'],color)
    g.set(b.inputs['Roughness'],rough)
    g.set(b.inputs['Metallic'],metal)
    out=g.node('ShaderNodeOutputMaterial')
    g.set(out.inputs['Surface'],b.outputs[0])
    return m,g,b,out

def simple(name,color,rough=.72,metal=0):
    m,g,b,out=mat(name,color,rough,metal)
    g.layout()
    return m

def earth_mat(heap=False):
    m,g,b,_=mat('root_soil' if heap else 'colliery_floor',(.073,.067,.054),.76)
    world=g.node('ShaderNodeNewGeometry').outputs['Position']
    uv=g.vec('SCALE',world,2.6 if heap else .68)
    grit=g.texture('forest_ground_04_diff',uv)
    fine=g.texture('forest_ground_04_disp',uv)
    base=g.mix(1.,grit,(.56,.41,.32) if heap else (.31,.454,.60),'MULTIPLY')
    if not heap:
        base=g.mix(.58,base,g.link(g.node('ShaderNodeRGBToBW'),base).outputs[0])
    patch=g.noise(world,3.6 if heap else .97,4.2,.57,.17,'Patchy growth')
    new=g.param('growth','max(0,min(1,(v-0.66)/0.34))')
    spread=g.remap(g.add(new,g.mul(patch,.72)),.58,1.38,0.,.58 if heap else .93)
    spread=g.mul(spread,g.remap(new,0.,.095))
    mossp=g.vec('SCALE',world,1.08 if heap else .41)
    moss=g.texture('aerial_rocks_02_diff',mossp)
    moss=g.mix(1.,moss,(.51,.65,.44),'MULTIPLY')
    col=g.mix(spread,base,moss)
    grain=g.noise(world,265. if heap else 97.,2.,.61,0.,'Grain')
    col=g.mix(.49,col,grain,'MULTIPLY')
    shade=g.remap(patch,.20,.76,.52,1.26)
    g.set(b.inputs['Base Color'],g.vec('SCALE',col,shade))
    bump=g.link(g.node('ShaderNodeBump'),Strength=.75,Distance=.002 if heap else .012,Height=g.add(fine,g.mul(grain,.19)))
    g.set(b.inputs['Normal'],bump.outputs[0])
    g.set(b.inputs['Roughness'],g.remap(grain,.24,.74,.52,.91))
    g.layout()
    return m

def ridge_mat(index):
    m,g,b,out=mat('distant_rock_%02d'%index,(.081,.086,.093),.94)
    p=g.node('ShaderNodeNewGeometry').outputs['Position']
    # Break colour around the joints. Bedding and ledges are modeled, not painted.
    rock=g.vec('MULTIPLY',p,(1.18,1.05,1.48))
    veins=g.noise(rock,2.43/(index+1),4.1,.58,.24)
    strata=g.remap(veins,.29,.71)
    albedo=g.mix(strata,(.009,.012,.015),(.065,.070,.077))
    tint=g.remap(g.node('ShaderNodeObjectInfo').outputs['Random'],0.,1.,.56,1.31)
    g.set(b.inputs['Base Color'],g.vec('SCALE',albedo,tint))
    g.set(b.inputs['Specular IOR Level'],.18)
    # Subtle aerial perspective, even without a volume. Haze affects camera and gloss only.
    air=g.node('ShaderNodeEmission')
    tod=g.param('tod')
    fog=g.mix(g.remap(tod,0.,1.),(.198,.261,.331),(.676,.772,.813))
    fog=g.mix(g.remap(tod,1.,2.),fog,(1.09,.87,.611))
    fog=g.mix(g.remap(tod,2.,3.),fog,(.689,.745,.75))
    g.set(air.inputs[0],fog)
    lp=g.node('ShaderNodeLightPath')
    eye=g.add(lp.outputs['Is Camera Ray'],lp.outputs['Is Glossy Ray'])
    fraction=g.remap(tod,0.,1.,(.035,.147,.413)[index],(.142,.22,.31)[index])
    g.set(out.inputs[0],g.link(g.node('ShaderNodeMixShader'),g.mul(fraction,eye),b.outputs[0],air.outputs[0]).outputs[0])
    g.layout()
    return m

def mesh(name,verts,faces,mats=(),col=None,smooth_faces=False,indices=None):
    me=bpy.data.meshes.new('S8_'+name.removeprefix('S8_'))
    me.from_pydata(verts,[],faces)
    for m in mats: me.materials.append(m)
    if indices is not None: me.polygons.foreach_set('material_index',np.asarray(indices,dtype=np.int32))
    if smooth_faces: me.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=np.bool_))
    me.update()
    ob=bpy.data.objects.new(name,me)
    (col if col is not None else WORLD).objects.link(ob)
    return ob

def grid(name,x,y,z,material,smooth_faces=True):
    v=np.stack((x,y,z),axis=-1).reshape((-1,3)).tolist()
    ny,nx=z.shape
    a=np.arange(nx*ny).reshape(ny,nx)[:-1,:-1].flatten()
    f=np.stack((a,a+1,a+1+nx,a+nx),axis=-1).tolist()
    return mesh(name,v,f,[material],smooth_faces=smooth_faces)

# Height fields are sampled again from the actual triangulated grids when we plant.
# Hash noise stays deterministic across Python/Blender versions.
def noise2(x,y,seed=0):
    def h(ix,iy):
        z=np.sin(ix*127.1+iy*311.7+seed*79.01)*43758.5453
        return 2*(z-np.floor(z))-1
    ix=np.floor(x); iy=np.floor(y)
    u=x-ix; v=y-iy
    u=u*u*(3-2*u); v=v*v*(3-2*v)
    return (1-v)*((1-u)*h(ix,iy)+u*h(ix+1,iy))+v*((1-u)*h(ix,iy+1)+u*h(ix+1,iy+1))
def ridged(x,y,seed,octaves=5,persistence=.51):
    z=0.; a=1.
    for i in range(octaves):
        z=z+a*noise2(x,y,seed+i)
        x,y=1.88*x+.864*y,1.88*y-.864*x
        a*=persistence
    return z

class Field:
    def __init__(self,xs,ys,z):
        self.xs=xs.tolist(); self.ys=ys.tolist(); self.z=z.tolist()
    def height(self,x,y):
        from bisect import bisect_right
        xs,ys,z=self.xs,self.ys,self.z
        i=max(0,min(len(xs)-2,bisect_right(xs,x)-1))
        j=max(0,min(len(ys)-2,bisect_right(ys,y)-1))
        a=clamp((x-xs[i])/(xs[i+1]-xs[i])); b=clamp((y-ys[j])/(ys[j+1]-ys[j]))
        if a>b:
            return (1-a)*z[j][i]+(a-b)*z[j][i+1]+b*z[j+1][i+1]
        return (1-b)*z[j][i]+(b-a)*z[j+1][i]+a*z[j+1][i+1]
    def normal(self,x,y,d=.008):
        H=self.height
        return Vector((H(x-d,y)-H(x+d,y),H(x,y-d)-H(x,y+d),d*2)).normalized()

def build_ground():
    # ~14 m by 12 m. Put most tessellation in the contact zone, not under the camera.
    xs=np.interp(np.arange(398),[0,56,333,397],[-7,-2.35,1.97,7])
    ys=np.interp(np.arange(312),[0,39,176,263,311],[-5,-1.08,.83,3.25,7])
    x,y=np.meshgrid(xs,ys)
    def bank(cx,cy,sx,sy,amp,a=0):
        X=x-cx; Y=y-cy
        return amp*np.exp(-((X*cos(a)+Y*sin(a))/sx)**2-((Y*cos(a)-X*sin(a))/sy)**2)
    near=ridged(x*1.13,y*1.52,113,6,.57)*.036 + ridged(x*9,y*12,21,3)*.009
    near+=bank(-1.49,-.31,.46,.32,.117,-.2)+bank(-.54,-.095,.56,.365,.175,-.09)
    near+=bank(.09,.04,.47,.35,.234)+bank(.70,.08,.57,.365,.125,.47)
    near+=bank(-.413,-.219,.161,.139,.144,.36)+bank(-1.406,-.428,.158,.097,.027,.14)
    near+=bank(-.73,-.45,.35,.14,.038,-.18)+bank(1.56,-.55,.51,.48,.058)
    near+=bank(-2.21,.27,.53,.53,.099)+bank(2.69,1.76,1.11,.76,.124)
    d=np.clip((np.hypot(x,y)-1.45)*.21,0,1)
    near+=d*(.19*ridged(x*.27,y*.29,26,5)+.06*y)
    floor=earth_mat()
    grid('GROUND_near',x,y,near,floor)
    field=Field(xs,ys,near)
    # Fan the boundary grid out to infinity. Never show a hard ground seam.
    x2,y2=np.meshgrid(xs,np.geomspace(7.,132.,39))
    x2=x2*y2/7.
    z2=.105*ridged(x2*.31,y2*.36,42,4)-.164
    t=np.clip((y2-7)/2.5,0.,1.)
    z2=near[-1]*(1-t)+z2*t
    grid('GROUND_far',x2,y2,z2,floor)
    quarry_hills()
    return field

def quarry_hills():
    """Three eroding banks of mine spoil, from angular scree to distant shale.
    Author the large profiles at camera scale. Only the upper rim follows the
    silhouette, so the facing slopes cannot inherit a curtain-like pleat.
    """
    saved=R.getstate()
    R.seed(1583)
    # azimuthal sections through the left and right valleys, then the far rim.
    anchors=[
        ((-.68,-.388,-.32,-.284,-.249,-.224,-.175,-.128,-.068,.026,.104,.14,.211,.243,.282,.327,.411,.54),
         (.69,.63,.77,.812,.836,.817,.656,.601,.565,.649,.551,.472,.556,.59,.701,.644,.794,.61)),
        ((-.62,-.395,-.28,-.187,-.124,-.102,-.031,.01,.092,.146,.168,.216,.242,.311,.41,.565),
         (1.31,1.142,1.107,1.256,1.125,1.174,1.418,1.446,1.157,1.345,1.558,1.618,1.59,1.094,1.265,1.53)),
        ((-.63,-.363,-.319,-.236,-.164,-.072,.035,.105,.125,.181,.242,.298,.402,.59),
         (2.719,2.478,2.592,1.877,1.533,1.845,2.521,2.433,2.555,2.228,2.18,2.509,2.661,2.012))]
    for i,(mid,half,nx,ny,seed) in enumerate([(10.9,4.48,419,71,26),(21.8,9.9,381,60,18),(47.,20.,346,51,71)]):
        # Give visible faces most of the vertices. Each bench cuts the next slope.
        k=mid/10.9
        xs=np.interp(np.arange(nx),[0,22,nx-23,nx-1],[-1.43*mid,-.62*mid,.62*mid,1.43*mid])
        ys=np.interp(np.arange(ny),[0,9,ny-9,ny-1],[-half,-.68*half,.255*half,half])+mid
        x,y=np.meshgrid(xs,ys)
        a=(x+.42)/(mid+4.12)
        crest=np.interp(a,*anchors[i])
        # Raking horizontal cuts in banked shale, occasional fault scarps.
        X=x/k; Y=(y-mid)/k
        broad=ridged(X*.38+Y*.18,Y*.72,seed+31,4,.52)
        tilted=ridged(X*.86-Y*.25,Y*1.62+X*.19,seed+7,4,.58)
        scree=ridged(X*3.18,Y*5.2,seed+61,4,.62)
        wear=ridged(X*.27,Y*.21,seed+55,3,.54)
        t=Y+.152*broad+.187*wear+.054*tilted
        side=np.maximum(0.,-t)
        # Flat patches of hard rock alternate with undercut faces and aprons of talus.
        drop=.238*side+.053*side**1.42+.54*np.maximum(0.,t-.083)
        cut=(.175+.057*wear)
        layer=crest/k-drop+.062*broad+.041*tilted
        bed=layer+.064*X+.035*wear
        seam=bed/cut
        residual=seam-np.floor(seam)
        riser=np.clip((residual-.38)/.23,0.,1.)
        riser=riser*riser*(3.-2.*riser)
        step=(riser-residual)*cut
        z=k*(layer+step*(.68-.11*i)+scree*(.044-.004*i))
        name='HILLS_%02d'%i
        stone=ridge_mat(i)
        grid(name,x,y,z,stone,False)
        # Lay low fractured outcrops at breaks of slope and scatter loose scree
        # in broad swathes. Their sharp facets continue the close shale field.
        field=Field(xs,ys,z)
        slabs=bpy.data.collections.new('S8_Library • ledges %d'%i)
        chips=bpy.data.collections.new('S8_Library • scree %d'%i)
        for j in range(9):
            rock_proto(slabs,'ledge%d'%i,j,[stone,stone])
            rock_proto(chips,'shard%d'%i,j,[stone,stone],small=True)
        grit=group_library(chips,'scree%d'%i,(4,7),'gravel')
        face=Scatter(name+'_outcrop',slabs)
        apron=Scatter(name+'_scree',grit)
        for j in range((99,77,57)[i]):
            x0=u(-.478,.455)*(mid+4.12)-.42
            y0=mid+k*(u(-.35,.12) if rand()<.41 else u(-2.,-.35))
            size=u(.186,.638)*k*(1.,.58,.47)[i]
            if y0>mid-.20*k: size*=.62
            spin=u(-.21,.22)
            for n in range(R.randint(3,6)):
                xx=x0+u(-.73,.73)*size
                yy=y0+u(-.38,.38)*size
                zz=field.height(xx,yy)
                if zz<.028: continue
                d=size*u(.44,1.27)
                rot=(u(-.11,.18),spin+u(-.086,.086),u(-.42,.51))
                face.add((xx,yy,zz-.029*d),rot,(d,d*u(.443,.726),d*u(.56,1.32)))
        for j in range((1520,1080,662)[i]):
            xx=u(-.456,.448)*(mid+4.12)-.42
            yy=mid+k*(u(-.266,.13) if rand()<.17 else u(-2.16,-.182))
            z0=field.height(xx,yy)
            if z0<.01: continue
            d=(.043+.204*rand()**1.8)*k*(1.,.81,.64)[i]
            normal=field.normal(xx,yy,.21*d).lerp(UP,.38).normalized()
            rot=aim_normal(normal,u(-.17,.15),u(-.15,.14),u(-pi,pi))
            apron.add((xx,yy,z0),rot,(d,d*u(.515,.956),d*u(.76,1.39)))
        for group in (face,apron):
            group.settle(name)
            group.emit()
    R.setstate(saved)


def soil():
    sx,sy,sz=map(float,rc.SEEDLING)
    xs=np.arange(-103,104)*(.36/87)+sx; ys=np.linspace(sy-.33,sy+.33,163)
    x,y=np.meshgrid(xs,ys)
    dx=x-sx; dy=y-sy
    r=np.hypot((dx-.029)/.284,(dy+.013)/.239)
    ragged=ridged(x*14,y*17,132,5,.61)*.015 + ridged(x*57,y*49,358,3,.59)*.004
    # The shoulder on the left side swallows all three hose ends.
    r=r+ragged*1.40
    z=sz-.21*r**2.4-.04*r*r+ragged*np.clip(r*2,.09,1.)
    z+=.010*np.exp(-((dx+.048)/.044)**2-((dy-.01)/.064)**2)
    bx,by,bz=rc.CABLE_BLACK[-1]
    z+=.025*np.exp(-((x-bx)/.042)**2-((y-by)/.038)**2)
    z+=(sz-z[len(ys)//2,len(xs)//2])*np.exp(-(dx*dx+dy*dy)/.0009)
    z=np.maximum(z,-.078)
    # Remove unused skirts, retaining only the overlap with the bank.
    mat_earth=earth_mat(True)
    ob=grid('SOIL_heap',x,y,z,mat_earth)
    import bmesh
    bm=bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<.022],context='VERTS')
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
    return Field(xs,ys,z)



class Scatter:
    """One GN object, one off-scene source library, editable per-point attributes."""
    def __init__(self,name,library,anim=False):
        self.name=name; self.library=library; self.anim=anim
        self.pos=[]; self.rot=[]; self.dil=[]; self.pick=[]; self.delay=[]; self.span=[]
        self.sway=[]; self.phase=[]
    def add(self,pos,rot,scale,which=None,start=.66,duration=.30,sway=0.,phase=0.):
        self.pos.append(tuple(pos)); self.rot.append(tuple(rot))
        self.dil.append(tuple(scale))
        self.pick.append(R.randrange(len(self.library.objects)) if which is None else which)
        if self.anim:
            self.delay.append(start); self.span.append(duration)
            self.sway.append(tuple(sway) if isinstance(sway,(tuple,Vector)) else (sway*.38,sway,0.))
            self.phase.append(phase)
    def settle(self,surface_name):
        """Tuck each flake into the actual triangulated surface, including outer members
        of a rigid handful. The cluster stays a single instance at render time."""
        from mathutils.bvhtree import BVHTree
        from mathutils import Matrix
        tree=BVHTree.FromObject(bpy.data.objects[surface_name],bpy.context.evaluated_depsgraph_get())
        parts=[]
        for obj in sorted(self.library.objects,key=lambda o:o.name):
            geo=obj.data
            parent=list(range(len(geo.vertices)))
            def root(i):
                while parent[i]!=i: i=parent[i]
                return i
            for e in geo.edges:
                a,b=e.vertices; parent[root(a)]=root(b)
            groups={}
            for j,v in enumerate(geo.vertices):
                groups.setdefault(root(j),[]).append(v.co.copy())
            parts.append(list(groups.values()))
        down=Vector((0,0,-1))
        for i,pos in enumerate(self.pos):
            M=Matrix.LocRotScale(Vector(pos),Euler(self.rot[i]),Vector(self.dil[i]))
            excess=0.
            for part in parts[self.pick[i]]:
                gap=1e2
                for v in part:
                    p=M@v
                    q=tree.ray_cast((p.x,p.y,8.0),down,10.2)[0]
                    if q: gap=min(gap,p.z-q.z)
                    if gap<-.0003: break
                if gap!=1e2: excess=max(gap+.00032,excess)
            self.pos[i]=(pos[0],pos[1],pos[2]-excess)


    def emit(self):
        print(self.name,len(self.pos),'placements',len(self.library.objects),'prototypes')
        obj=mesh(self.name,self.pos,[])
        me=obj.data
        # Motion blur and per-instance material variation must retain identities as the selection grows.
        if self.anim:
            me.attributes.new('id','INT','POINT').data.foreach_set('value',np.arange(len(self.pos),dtype=np.int32))
        group=bpy.data.node_groups.new('S8_'+self.name,'GeometryNodeTree'); group.is_modifier=True
        g=Graph(group)
        g.socket('Ground points','NodeSocketGeometry')
        g.socket('Instances','NodeSocketGeometry','OUTPUT')
        src=g.node('NodeGroupInput')
        out=g.node('NodeGroupOutput')
        # Stable source order via lexically sorted names, zero-padded to two digits.
        info=g.link(g.node('GeometryNodeCollectionInfo'),self.library,True,True)
        inst=g.node('GeometryNodeInstanceOnPoints')
        g.set(inst.inputs['Pick Instance'],True)
        g.set(inst.inputs['Instance'],info.outputs[0])
        g.set(inst.inputs['Points'],src.outputs[0])
        g.set(out.inputs[0],inst.outputs[0])
        def attr(name,vals,kind='FLOAT'):
            name='s8_'+name
            layer=me.attributes.new(name,kind,'POINT')
            layer.data.foreach_set('vector' if kind=='FLOAT_VECTOR' else 'value',
                                   np.asarray(vals,dtype=np.int32 if kind=='INT' else np.float32).ravel())
            n=g.node('GeometryNodeInputNamedAttribute',name,data_type=kind)
            g.set(n.inputs['Name'],name)
            return n.outputs['Attribute']
        rot=attr('euler',self.rot,'FLOAT_VECTOR')
        scale=attr('scale',self.dil,'FLOAT_VECTOR')
        g.set(inst.inputs['Instance Index'],attr('species',self.pick,'INT'))
        if self.anim:
            s=g.socket('growth','NodeSocketFloat',value=0.,desc='Driven by CTRL.growth')
            start=attr('break_soil',self.delay)
            span=attr('duration',self.span)
            f=src.outputs['growth']
            g.set(inst.inputs['Selection'],g.math('GREATER_THAN',f,start))
            a=g.math('DIVIDE',g.math('SUBTRACT',f,start),span)
            height=g.remap(a,0.,.94,ease='SMOOTHERSTEP')
            spread=g.remap(a,.075,1.,ease='SMOOTHERSTEP')
            width=g.add(g.mul(height,.21),g.mul(spread,.79))
            progress=g.link(g.node('ShaderNodeCombineXYZ','Unfurl from the root'),width,width,height).outputs[0]
            scale=g.vec('MULTIPLY',scale,progress)
            # Gusts move through the patch. Short leaves shake faster on top of the long swell.
            sec=g.node('GeometryNodeInputSceneTime').outputs['Seconds']
            phase=attr('phase',self.phase)
            wave=g.math('SINE',g.add(phase,g.mul(sec,2.87)))
            flutter=g.math('SINE',g.add(g.mul(phase,3.41),g.mul(sec,7.93)))
            sway=g.vec('SCALE',attr('wind',self.sway,'FLOAT_VECTOR'),g.add(wave,g.mul(.31,flutter)))
            rot=g.vec('ADD',rot,sway)
        g.set(inst.inputs['Rotation'],g.link(g.node('FunctionNodeEulerToRotation'),rot).outputs[0])
        g.set(inst.inputs['Scale'],scale)
        mod=obj.modifiers.new('S8 • '+self.name,'NODES')
        mod.node_group=group
        if self.anim:
            rc.drive(getattr(mod.properties.inputs,s.identifier),'value','growth')
        g.layout()
        return obj

def stone_mat(soil=False,edge=False):
    name='clods' if soil else ('fresh_fissure' if edge else 'wet_slate')
    m,g,b,out=mat(name,(.049,.054,.063),.63)
    obj=g.node('ShaderNodeObjectInfo')
    coord=g.node('ShaderNodeTexCoord').outputs['Object']
    p=g.vec('MULTIPLY',coord,(1.,1.,3.4))
    coarse=g.noise(p,2.83,3.,.59,.23,'Lamination')
    grain=g.noise(p,16.,2.,.58)
    tone=g.remap(obj.outputs['Random'],.07,.97,.47,1.67)
    if soil:
        col=g.mix(coarse,(.020,.011,.008),(.103,.064,.042))
    else:
        col=g.mix(coarse,(.023,.027,.032),(.090,.099,.106))
        tint=g.mix(g.remap(obj.outputs['Random'],.67,.92),col,(.099,.070,.048))
        col=g.mix(.34,col,tint)
        if edge:
            col=g.vec('SCALE',col,1.26)
        # Traces of moss and lichen cling to the pits after the transformation.
        age=g.param('growth')
        mat_moss=g.mul(g.remap(age,.66,.74),g.remap(g.add(age,coarse),1.45,1.73,0.,.7))
        col=g.mix(mat_moss,col,(.081,.107,.036))
    g.set(b.inputs['Base Color'],g.vec('SCALE',col,tone))
    rough=g.remap(grain,.25,.75,.49 if soil else .32,.84 if soil else .66)
    if not soil:
        # After the wet sheen dries, widen the low sun's specular reflection.
        rough=g.add(rough,g.remap(age,.66,1.,0.,.125))
    g.set(b.inputs['Roughness'],rough)
    normal=g.link(g.node('ShaderNodeBump'),Strength=.35,Distance=.0009 if soil else .0018,Height=g.add(coarse,g.mul(grain,.34)))
    g.set(b.inputs['Normal'],normal.outputs[0])
    g.layout()
    return m

def rock_proto(col,name,i,mats,lump=False,small=False):
    # Flakes have a shear plane and fresh broken bevels following their irregular cleavage.
    count=R.randint(5,8) if small else R.randint(6,11)
    sides=[]
    for j in range(count):
        a=(j+u(-.29,.29))/count*tau
        rad=u(.393,.566)
        sides.append((rad*cos(a),rad*sin(a)))
    if lump:
        rings=[(.54,-.26),(1.,-.076),(.82,.16),(.42,.30)]
    elif small:
        rings=[(.81,-.169),(1.,.065),(.74,.15)]
    else:
        rings=[(.76,-.15),(1.,-.043),(.96,.065),(.83,.114)]
    v=[]; f=[]; idx=[]
    tilt=u(-.083,.083)
    for k,(s,z) in enumerate(rings):
        skew=u(-.044,.044)
        for j,(x,y) in enumerate(sides):
            v.append((x*s+skew+u(-.009,.009),y*s+u(-.016,.016),z+tilt*x+u(-.026,.026)))
            if k>0:
                a=(k-1)*count+j; b=(k-1)*count+(j+1)%count
                f.append((a,b,b+count,a+count)); idx.append(int(not lump and k==len(rings)-1 and rand()<.78))
    f.append(tuple(reversed(range(count)))); idx.append(0)
    k=len(v)-count
    if small or lump:
        f.append(tuple(range(k,len(v)))); idx.append(0)
    else:
        v.append((u(-.19,.19),u(-.13,.13),u(.112,.17)))
        for j in range(count):
            f.append((k+j,k+(j+1)%count,len(v)-1)); idx.append(0)
    return mesh('S8_'+name+'_%02d'%i,v,f,mats,col,indices=idx)

def aim_normal(n,tiltx,tilty,spin):
    return (n.to_track_quat('Z','Y')@Euler((tiltx,tilty,spin)).to_quaternion()).to_euler()

def group_library(source,name,count,mode,num=9,keep_base=False):
    """Combine leaves into rosettes / swards before instancing.
    This keeps ray-tracing instance count independent of blade and leaflet counts.
    Individual source geometry is not linked into the scene.
    """
    from mathutils import Matrix
    rng=random.Random(8371+sum(map(ord,name)))
    lib=bpy.data.collections.new('S8_Library • '+name)
    parts=list(source.objects)
    mats=list(parts[0].data.materials)
    for i in range(num):
        V=[]; F=[]; sap=[]; idx=[]
        n=rng.randint(*count)
        initial=rng.uniform(0.,tau)
        for k in range(n):
            obj=rng.choice(parts)
            geo=obj.data
            a=initial+k*2.39996+rng.uniform(-.21,.21)
            factor=rng.uniform(.67,1.12)
            rx=ry=0.
            if mode=='rosette':
                off=Vector((0.,0.,-.0005))
                ry=rng.uniform(-.23,.07)
            elif mode=='blades':
                off=horizontal(a)*(.023 if k else .0)-UP*(.002 if k else 0.)
                rx=rng.uniform(-.15,.15)
            elif mode=='fallen':
                off=horizontal(a)*(.027 if k else .0)-UP*rng.uniform(.000,.003)
                a+=rng.uniform(-1.1,1.1)
            elif mode=='gravel':
                factor=1. if k==0 else rng.uniform(.435,.851)
                off=horizontal(a)*(.56 if k else 0.)-UP*rng.uniform(.000,.029)
                a+=rng.uniform(-1.25,1.25)
                rx=rng.uniform(-.21,.21); ry=rng.uniform(-.087,.087)
            elif mode=='fern':
                off=Vector((0.,0.,-.002))
                ry=rng.uniform(-.13,.12)
            M=Matrix.Translation(off)@Euler((rx,ry,a)).to_matrix().to_4x4()@Matrix.Scale(factor,4)
            first=len(V)
            V.extend(tuple(M@v.co) for v in geo.vertices)
            F.extend(tuple(j+first for j in f.vertices) for f in geo.polygons)
            idx.extend(f.material_index for f in geo.polygons)
            attr=geo.attributes.get('s8_sap')
            if attr: sap.extend(k.value for k in attr.data)
        ob=mesh('S8_'+name+'_%02d'%i,V,F,mats,lib,mode!='gravel',idx)
        if sap: ob.data.attributes.new('s8_sap','FLOAT','POINT').data.foreach_set('value',np.asarray(sap,dtype=np.float32))
    if not keep_base:
        for obj in parts:
            geo=obj.data
            bpy.data.objects.remove(obj,do_unlink=True)
            if not geo.users: bpy.data.meshes.remove(geo)
        bpy.data.collections.remove(source)
    return lib


def stone_field(ground,heap):
    rock=stone_mat(); fracture=stone_mat(edge=True); soilgrain=stone_mat(soil=True)
    large=bpy.data.collections.new('S8_Library • shale')
    small=bpy.data.collections.new('S8_Library • gravel')
    clods=bpy.data.collections.new('S8_Library • clods')
    for i in range(14): rock_proto(large,'shale',i,[rock,fracture])
    for i in range(9): rock_proto(small,'chip',i,[rock,fracture],small=True)
    for i in range(9): rock_proto(clods,'clod',i,[soilgrain],True,True)
    blocks=Scatter('GROUND_slate',large)
    grit=Scatter('GROUND_gravel',group_library(small,'detritus',(4,6),'gravel',11,True))
    fragments=Scatter('SOIL_shale',small)
    earth=Scatter('SOIL_clods',clods)
    occupied=[]
    def lay(x,y,d,grp,F,kind):
        big=kind=='block'
        z=F.height(x,y)
        aspect=u(.38,.81) if kind!='dirt' else u(.64,1.)
        thickness=u(.42,1.16) if big else u(.56,1.37)
        pitch=u(-.22,.22)
        if big and rand()<.12:
            pitch=u(-.57,.65)
            thickness*=1.17
        n=F.normal(x,y,max(.001,d*.24))
        rot=aim_normal(n,pitch,u(-.15,.15),u(-pi,pi))
        loc=Vector((x,y,z))+n*(d*thickness*u(-.052,.016))
        grp.add(loc,rot,(d,d*aspect,d*thickness))
        if big and d>.117:
            occupied.append((x,y,d,aspect,rot.z))
    # Bands of tilted talus, eroded away in hollows. Keep the robot silhouette clear.
    for _ in range(1070):
        y=u(-1.33,6.91)
        x=u(-1.,1.)*(2.43+.438*y)-.32
        if -.46<y<.42 and -1.63<x<.92: continue
        patch=.54+.28*sin(2.7*x-.41*y)+.18*cos(3.6*y+.25*x)
        if rand()>.22+patch: continue
        d=(.148+.47*rand()**2)*(.68+.073*max(y,0))
        if y<.12 and abs(x+.26)<1.74: d*=.51
        lay(x,y,d,blocks,ground,'block')
    for x,y,d in [(-1.72,-.29,.228),(-1.24,-.36,.186),(-.91,-.17,.27),(-.67,-.41,.133),
                  (.132,-.307,.179),(.78,-.13,.18),(.98,-.19,.312),(1.15,-.01,.242),
                  (1.63,.27,.35),(-1.944,.047,.41),(-2.159,-.074,.533),(1.853,1.29,.68)]:
        lay(x,y,d,blocks,ground,'block')
    for _ in range(5160):
        y=u(-1.,1.5) if rand()<.59 else u(1.16,6.93)
        x=u(-1.,1.)*(2.15+.454*y)-.243
        d=(.021+.146*rand()**2)*(.72+.122*max(0,y))
        if abs(y)<.36 and -1.56<x<.83: d*=.55
        lay(x,y,d,grit if d<.093 else blocks,ground,'chip' if d<.093 else 'block')
    # Tiny chips cluster at edges of larger slabs and around the wet bank.
    for _ in range(1320):
        if rand()<.55:
            x,y,d,aspect,az=R.choice(occupied)
            x+=u(-.66,.66)*d; y+=u(-.53,.53)*d
        else:
            x=u(-2.39,1.94); y=u(-.865,1.36)
        if y>6.96: continue
        lay(x,y,u(.008,.036),grit,ground,'chip')
    sx,sy,sz=rc.SEEDLING
    for i in range(2270):
        a=rand()*tau; r=sqrt(rand())*1.26
        x=sx+.032+.276*r*cos(a); y=sy-.016+.224*r*sin(a)
        z=heap.height(x,y)
        if z<.138 or (y>.12 and rand()<.81): continue
        is_rock=rand()<.22
        d=(.005+.038*rand()**3) if is_rock else (.0024+.015*rand()**2.8)
        if hypot(x-sx,y-sy)<d*.64+.004: continue
        lay(x,y,d,fragments if is_rock else earth,heap,'chip' if is_rock else 'dirt')
    # Fractured slate flakes packed against the lower edge of the actual elbow,
    # low two rib plates and the eye-bearing lower chassis. Hide their bases in the bank.
    for x,y,d in [(-1.51,-.432,.081),(-1.346,-.417,.069),(-1.58,-.389,.118),
                  (-.495,-.252,.059),(-.437,-.266,.069),(-.39,-.301,.089),(-.296,-.288,.072),
                  (-.263,-.268,.061),(-.194,-.241,.104),(.579,-.262,.077),(.677,-.209,.095),
                  (.805,-.236,.142),(.851,-.143,.157),(.865,-.087,.093)]:
        lay(x,y,d,blocks,ground,'block')
        for j in range(7):
            xx=x+u(-.068,.068); yy=y+u(-.036,.021)
            lay(xx,yy,u(.012,.032),grit,ground,'chip')
    grit.settle('GROUND_near')
    for group in (blocks,grit,fragments,earth): group.emit()
    return occupied

def ironwork(ground):
    # A few fragments of a corroded bolted fishplate, detail kept below the blooms.
    m,g,b,_=mat('mine_iron',(.12,.049,.015),.62,.46)
    p=g.node('ShaderNodeNewGeometry').outputs['Position']
    a=g.noise(p,51.,4.,.58,.2)
    g.set(b.inputs['Base Color'],g.ramp(a,[(.25,(.021,.018,.014)),(.51,(.068,.027,.010)),(.73,(.23,.087,.021))]))
    g.set(b.inputs['Normal'],g.link(g.node('ShaderNodeBump'),Strength=.55,Distance=.0016,Height=a).outputs[0])
    g.layout()
    library=bpy.data.collections.new('S8_Library • mine scrap')
    def ring(name,sides,outer,inner,height,bevel):
        v=[]; f=[]
        for i,(radius,z) in enumerate([(inner,0.),(outer,0.),(outer,height-bevel),(outer-bevel,height),(inner+bevel,height),(inner,height-bevel)]):
            for j in range(sides):
                a=tau*j/sides; v.append((radius*cos(a),radius*sin(a),z))
                a0=sides*i+j; b0=sides*i+(j+1)%sides
                f.append((a0,b0,(b0+sides)%(6*sides),(a0+sides)%(6*sides)))
        mesh('S8_'+name,v,f,[m],library)
    ring('mine_00_washer',18,.049,.028,.009,.001)
    ring('mine_01_nut',6,.031,.012,.023,.003)
    # Curl an angle section with a flange and a torn end.
    v=[]; f=[]
    profile=[(-.024,0),(.024,0),(.024,.009),(-.015,.009),(-.015,.04),(-.024,.04)]
    for i in range(9):
        t=i/8
        for j,(y,z) in enumerate(profile):
            p=Vector(((t-.5)*.319+(u(-.034,.034) if i==8 else 0),y,z))
            p.rotate(Euler((t**3*.80,0,0)))
            v.append(tuple(p+Vector((0,0,t**2*.049))))
            if i>0:
                a=(i-1)*6+j; b=(i-1)*6+(j+1)%6
                f.append((a,b,b+6,a+6))
    f.extend([tuple(reversed(range(6))),tuple(range(48,54))])
    mesh('S8_mine_02_plate',v,f,[m],library)
    scrap=Scatter('GROUND_mine_scrap',library)
    for x,y,size,kind,rot in [(-1.94,-.34,1.06,2,.36),(-1.82,-.42,.88,0,.5),(-2.05,-.21,1.,1,.3),
                              (.93,-.32,1.,0,.2),(1.03,-.274,.90,1,.07),(1.39,.60,.86,2,-.32),
                              (1.42,.51,1.,1,.5),(-2.37,1.18,1.32,2,.167),(-.85,-.256,.9,1,.24)]:
        z=ground.height(x,y)
        q=aim_normal(ground.normal(x,y,.031),u(-.4,.43),u(-.16,.15),rot)
        scrap.add((x,y,z-.005),q,(size,)*3,kind)
    scrap.emit()

def mineral_pass(ground,heap):
    global ROCKMAP
    ROCKMAP=stone_field(ground,heap)
    ironwork(ground)



# ------------------------------ Living ground ------------------------------
UP=Vector((0.,0.,1.))
def horizontal(a):
    return Vector((cos(a),sin(a),0.))

def blade_mat(name,base,tip,trans=.32,soft=.76):
    m,g,b,out=mat(name,base,soft)
    sap=g.node('ShaderNodeAttribute','Length / rib',attribute_name='s8_sap').outputs['Fac']
    rnd=g.node('ShaderNodeObjectInfo').outputs['Random']
    col=g.mix(sap,base,tip)
    col=g.vec('SCALE',col,g.remap(rnd,.09,.98,.60,1.32))
    g.set(b.inputs['Base Color'],col)
    g.set(b.inputs['Specular IOR Level'],.19)
    if trans:
        glow=g.mix(.19,col,(1.0,.99,.63),'MULTIPLY')
        glow=g.vec('SCALE',glow,1.75)
        thin=g.link(g.node('ShaderNodeBsdfTranslucent'),glow)
        mix=g.link(g.node('ShaderNodeMixShader'),trans,b.outputs[0],thin.outputs[0])
        g.set(out.inputs[0],mix.outputs[0])
    g.layout()
    return m

class Botany:
    """Ribbons, keeled blades, tapered petioles and leaves. Mesh outlines only."""
    def __init__(self):
        self.v=[]; self.f=[]; self.idx=[]; self.sap=[]
    def point(self,p,t=0.):
        self.v.append(tuple(p)); self.sap.append(clamp(t))
        return len(self.v)-1
    def face(self,idx,*vs):
        self.f.append(vs); self.idx.append(idx)
    def emit(self,name,col,mats):
        ob=mesh(name,self.v,self.f,mats,col,True,self.idx)
        ob.data.attributes.new('s8_sap','FLOAT','POINT').data.foreach_set('value',np.asarray(self.sap,dtype=np.float32))
        return ob
    def stem(self,path,r0,r1,idx=0,n=4):
        # Transport the cross-section instead of repeatedly choosing an arbitrary pole.
        last=len(path)-1; side=Vector((0.,1.,0.))
        for i,p in enumerate(path):
            f=i/last
            tangent=(path[min(i+1,last)]-path[max(i-1,0)]).normalized()
            if abs(tangent.dot(side))>.995: side=Vector((1,0,0))
            normal=tangent.cross(side).normalized()
            side=normal.cross(tangent)
            size=(1-f)*r0+f*r1
            k=len(self.v)
            for j in range(n):
                a=tau*j/n
                self.point(p+size*(side*cos(a)+normal*sin(a)),.31+.53*f)
                if i:
                    q=k+(j+1)%n
                    self.face(idx,k+j-n,q-n,q,k+j)
    def ribbon(self,pts,widths,side,idx=0,tp=.82):
        last=len(pts)-1
        for i,(p,w) in enumerate(zip(pts,widths)):
            k=len(self.v); t=i/last
            if w==0. and i==last:
                self.point(p,tp); self.face(idx,k-2,k-1,k)
            else:
                shift=(side[i] if isinstance(side,list) else side)*w
                self.point(p-shift,t*tp); self.point(p+shift,t*tp+.085)
                if i: self.face(idx,k-2,k-1,k+1,k)
    def leaf(self,root,axis,width,idx=0,roll=0.,lift=.19,kind='ovate',steps=8,ripple=.035,rib=False):
        # Cambered surfaces with a shallow central fold, asymmetry and a curled tip.
        L=axis.length
        d=axis.normalized()
        side=UP.cross(d)
        if side.length<.002: side=Vector((0,1,0))
        side.normalize()
        side=Quaternion(d,roll)@side
        n=d.cross(side).normalized()
        middle=[]; phase=u(0,tau); flex=u(-.17,.18)
        k=self.point(root,.18)
        for i in range(1,steps):
            t=i/steps
            a=sin(pi*t)
            if kind=='ovate': w=a**.68*(1.18-.45*t)
            elif kind=='elm': w=(sin(pi*t**.78)**.65)*(1 if i%2 else .87)*(1.19-.58*t)
            elif kind=='spoon': w=a**.61*(.56+1.09*t)
            elif kind=='heart': w=a**.43*(1.46-1.17*t)
            else: w=a**.84
            w=width*w
            p=root+axis*t+n*(L*lift*(a-.10*t**4))+side*(width*flex*a)
            middle.append(p)
            q=len(self.v)
            for s in (-1,0,1):
                qv=p+side*(w*s*(1.+.07*sin(i*1.81+phase)))
                qv+=n*(w*abs(s)*(.162+ripple*sin(i*1.913+phase)+s*.26*(t-.5)))
                self.point(qv,.18+.55*t+(.19 if s==0 else .0))
            if i==1:
                self.face(idx,k,q+1,q); self.face(idx,k,q+2,q+1)
            else:
                self.face(idx,q-3,q-2,q+1,q)
                self.face(idx,q-2,q-1,q+2,q+1)
        tip=self.point(root+axis-n*L*lift*.10,.75)
        self.face(idx,tip,tip-3,tip-2); self.face(idx,tip,tip-2,tip-1)
        if rib:
            self.stem([root]+middle,max(width*.036,.00020),.00007,idx,3)

def tuft_library(mats,tall=False):
    col=bpy.data.collections.new('S8_Library • '+('hairgrass' if tall else 'short sedge'))
    for i in range(9):
        B=Botany()
        for j in range(R.randint(5,8) if not tall else R.randint(4,6)):
            az=tau*(j*.381966+u(-.09,.09))
            d=horizontal(az)
            root=d*u(.001,.018)-UP*.0065
            L=u(.108,.239) if tall else u(.043,.129)
            bend=u(.18,1.46)
            width=u(.00145,.00335) if tall else u(.0014,.00385)
            spin=u(-1.10,1.15)
            steps=5 if tall else 3
            pts=[]; widths=[]; sides=[]
            for k in range(steps+1):
                t=k/steps
                pts.append(root+L*(d*(.08*t+.50*bend*t*t)+UP*(t-.37*bend*t**2.63)))
                widths.append(width*(1.-t**1.75))
                sides.append(horizontal(az+pi*.5+spin*(t-.19)))
            B.ribbon(pts,widths,sides,R.choices([0,1,2,3],[.33,.39,.22,.06])[0],u(.55,1.))
        if tall and i%3==0:
            ang=u(0,tau); d=horizontal(ang)
            stalk=[UP*(.234*t-.005)+d*(.067*t*t) for t in (0.,.45,.72,1.)]
            B.stem(stalk,.00098,.00062,2,3)
            for j in range(5):
                p=stalk[-1]+(UP*.0048+d*.0019)*j
                h=horizontal(j*2.4+ang)
                B.ribbon([p,p+h*.0035+UP*.007,p+h*.006+UP*.014],[.00075,.0013,0.],horizontal(j*2.4+ang+.72),3)
        B.emit(('S8_hairgrass' if tall else 'S8_sedge')+'_%02d'%i,col,mats)
    return col

def leaf_library(mats,dry=False):
    col=bpy.data.collections.new('S8_Library • '+('leaf fall' if dry else 'woodland herbs'))
    for i in range(12):
        B=Botany()
        if dry:
            d=Vector((1.,0.,u(-.03,.06)))
            origin=Vector((0.,0.,.001))
            B.stem([origin,d*.012],.0007,.00043,0,3)
            B.leaf(d*.012,d*u(.036,.086),u(.010,.022),i%3,u(-.37,.37),u(.027,.14),'elm',8,.086)
        elif i in (4,8,11):
            # A small three-leaved wood sorrel.
            p=Vector((.018,0,u(.055,.086)))
            B.stem([-UP*.007,p*.53-Vector((.004,0,0)),p],.00125,.00062,1,3)
            for j in range(3):
                d=horizontal(tau*j/3+u(-.08,.08))
                B.leaf(p,d*u(.028,.042)+UP*u(.007,.018),u(.010,.016),2,u(-.15,.15),.09,'spoon',6)
        else:
            h=u(.014,.068)
            p=Vector((u(.012,.038),u(-.004,.004),h))
            B.stem([-UP*.009,Vector((.005,0,h*.57)),p],.00135,.00086,1,3)
            L=u(.062,.121)
            d=Vector((L,0,u(-.020,.067)))
            B.leaf(p,d,L*u(.191,.314),i%3,u(-.46,.46),u(.104,.27),
                   ('ovate','spoon','heart','ovate')[i%4],steps=9,ripple=.097,rib=True)
        B.emit(('S8_litter_' if dry else 'S8_herb_')+'%02d'%i,col,mats)
    return col

def fern_library(mats):
    col=bpy.data.collections.new('S8_Library • shield fern')
    for i in range(7):
        B=Botany()
        reach=u(.129,.314); rise=u(.154,.262); curl=u(.55,.88)
        def frond(t):
            return Vector((reach*(.33*t+.67*t*t),.013*sin(t*pi*1.31),rise*(1.71*t-curl*t*t)))
        path=[frond(j/15)-UP*.006 for j in range(16)]
        B.stem(path,.0026,.00039,1,4)
        for j in range(3,15):
            t=j/15
            root=path[j]
            d=(frond(t+.015)-frond(t-.015)).normalized()
            side=UP.cross(d).normalized()
            normal=d.cross(side)
            size=.056*(sin(pi*(.12+t*.879))**.68)*(1.27-.81*t)
            for s in (-1.,1.):
                length=size*u(.93,1.07)
                point=root+(.002*d if s>0 else -.001*d)
                # Slightly serrated paired pinnae, with the smaller blades toward the tip.
                sweep=.20+.85*t
                axis=(side*s+d*sweep+normal*u(.05,.31)).normalized()
                across=normal.cross(axis).normalized()
                pts=[]; widths=[]; sides=[]
                for k in range(6):
                    f=k/5
                    pts.append(point+length*(axis*f+d*.158*f*f+normal*.065*sin(f*pi)))
                    widths.append(length*(.022,.133,.106,.126,.064,0.)[k])
                    sides.append(across+normal*(s*f*.37))
                B.ribbon(pts,widths,sides,0 if i%2 else 1,u(.59,.97))
        B.leaf(path[-2],(path[-1]-path[-2])*1.35,.0057,1,0.,.08,'ovate',6)
        B.emit('S8_fern_%02d'%i,col,mats)
    return col


def branch(ground,broad_mats):
    col=bpy.data.collections.new('S8_Library • foreground')
    bark=simple('red_osier',(.077,.036,.013))
    B=Botany()
    anchor=Vector((1.09,-4.03,ground.height(1.09,-4.03)-.021))
    def twig(points,r1,r2):
        path=[Vector(p)-anchor for p in points]
        B.stem(path,r1,r2,3,7)
    # Lean into the low right corner. The camera passes above and to the side.
    parent=[anchor,(1.02,-4.18,.34),(.895,-4.26,.57),(.753,-4.32,.721),(.611,-4.52,.882),
            (.457,-4.61,.966),(.345,-4.66,1.054),(.229,-4.677,1.071),
            (.137,-4.664,1.092),(.066,-4.701,1.084),(-.004,-4.687,1.072),(-.066,-4.69,1.068)]
    twig(parent,.022,.0015)
    twig([parent[7],(.193,-4.671,1.134),(.16,-4.663,1.157),(.102,-4.657,1.178)],.004,.0011)
    twig([parent[8],(.095,-4.646,1.111),(.045,-4.628,1.113)],.0028,.001)
    twig([parent[6],(.312,-4.651,1.128),(.269,-4.638,1.179),(.218,-4.61,1.207)],.0045,.001)
    def leaf(root,d,w,spin,matidx):
        root=Vector(root)-anchor; vec=Vector(d); p=root+vec*.164
        B.stem([root,p],.00105,.00056,3,4)
        B.leaf(p,vec*.86,w*.88,matidx,spin,.059,'elm',14,.075,True)
    leaf(parent[-1],(-.086,.008,.050),.022,.95,1)
    leaf(parent[-1],(-.064,-.039,.023),.025,1.12,0)
    leaf(parent[-2],(-.065,.029,.058),.028,1.31,0)
    leaf(parent[-2],(.001,-.051,-.066),.022,.87,0)
    leaf(parent[-3],(-.047,-.026,.081),.021,1.59,1)
    leaf(parent[-3],(-.034,.045,-.072),.036,-1.31,0)
    leaf((.045,-4.628,1.113),(-.081,.013,.020),.031,1.29,1)
    leaf((.095,-4.646,1.111),(-.039,.089,.042),.028,1.19,2)
    leaf((.102,-4.657,1.178),(-.077,-.016,.047),.024,.87,2)
    leaf((.102,-4.657,1.178),(-.062,-.032,-.032),.026,1.62,0)
    leaf((.16,-4.663,1.157),(-.005,.013,.097),.025,1.01,1)
    leaf((.193,-4.671,1.134),(-.059,-.035,-.024),.028,.98,0)
    leaf((.218,-4.61,1.207),(-.048,-.008,.061),.027,.71,2)
    leaf((.269,-4.638,1.179),(-.038,.066,.018),.032,-1.19,1)
    leaf((.312,-4.651,1.128),(-.087,-.005,.031),.026,.95,0)
    leaf(parent[-4],(-.055,-.007,-.094),.034,1.16,0)
    # The real dolly arcs to the right. Dropping the outer tip keeps the lower rim clear.
    for i,p in enumerate(B.v):
        q=Vector(p)+anchor
        amount=smooth((.52-q.x)/.33)
        q.y+=.21*amount
        q.x+=.087*amount
        q.z-=(.106-.025*clamp((.10-q.x)*6))*amount
        B.v[i]=tuple(q-anchor)
    B.emit('S8_dogwood',col,broad_mats+[bark])
    tips=Scatter('FG_leaves',col,True)
    tips.add(anchor,(0,0,0),(1,1,1),0,.684,.312,(.0024,.0042,.0061),1.54)
    tips.emit()

def herb_pass(ground,heap):
    R.seed(133703)
    sedge=[blade_mat('sedge_grass_shadow',(.012,.025,.006),(.116,.204,.045),.38),
           blade_mat('sedge_grass_sun',(.018,.029,.006),(.241,.283,.057),.36),
           blade_mat('sedge_grass_lime',(.036,.048,.007),(.318,.355,.082),.38),
           blade_mat('sedge_grass_straw',(.075,.051,.014),(.442,.323,.114),.30)]
    herbs=[blade_mat('underleaf',(.011,.021,.006),(.057,.139,.026),.34),
           blade_mat('underleaf_fresh',(.018,.043,.008),(.143,.222,.044),.38),
           blade_mat('underleaf_apple',(.038,.061,.009),(.265,.333,.053),.38)]
    shed=[blade_mat('litter_sienna',(.050,.018,.007),(.153,.061,.019),.12),
          blade_mat('litter_gold',(.108,.059,.007),(.381,.214,.038),.21),
          blade_mat('litter_silver',(.049,.036,.018),(.201,.154,.081),.16)]
    fernm=[blade_mat('fern',(.015,.039,.006),(.099,.218,.045),.39),
           blade_mat('fern_frond',(.027,.048,.008),(.173,.265,.051),.37)]
    short=Scatter('COVER_sedge',group_library(tuft_library(sedge),'fescue',(3,4),'blades'),True)
    tall=Scatter('COVER_hairgrass',group_library(tuft_library(sedge,True),'tufts',(2,3),'blades'),True)
    herb=Scatter('COVER_broadleaf',group_library(leaf_library(herbs),'rosette',(5,9),'rosette',12),True)
    litter=Scatter('COVER_litter',group_library(leaf_library(shed,True),'leaf_fall',(3,6),'fallen',12),True)
    fern=Scatter('COVER_fern',group_library(fern_library(fernm),'fern_clump',(4,6),'fern',7),True)
    def emergence(x,y):
        # Fronds and sedges break soil earliest close to the tree.
        d=min(1.,hypot(x-.38,y*.67)/4.85)
        return .66+.135*d+.025*(.5+.5*sin(3.5*x+2.8*y))
    def add(group,x,y,size,yaw,when,kind=None,F=None,rate=1.):
        F=ground if F is None else F
        fallen=group==litter
        rooted=group in (herb,fern)
        wind={short:.056,tall:.071,herb:.044,litter:0.,fern:.040}[group]
        n=F.normal(x,y,.017 if fallen else .011)
        if not fallen: n=n.lerp(UP,.74 if rooted else .42).normalized()
        rot=aim_normal(n,u(-.14,.14),u(-.14,.14),yaw) if not fallen else aim_normal(n,0.,0.,yaw)
        dur=u(.115,.212)*rate
        onset=clamp(when,.6601,.886)
        dur=min(.999-onset,dur)
        sc=(size,size*u(.84,1.18),size*(u(.83,1.22) if not fallen else .87))
        z=F.height(x,y)+(.0008 if fallen else -.001)
        # Gust direction and phase vary smoothly through the patch.
        phase=-3.4*x+.84*y+u(-.45,.45)
        group.add((x,y,z),rot,sc,kind,onset,dur,(wind*.47,wind,wind*.28),phase)
    def thickness(x,y):
        # Uneven islands, interspersed with areas of bare scree.
        val=.56+.20*sin(3.1*x-1.37*y)+.18*sin(5.6*y+1.7*x)+.11*cos(14*x-9*y)+.13*sin(7*x+12*y)
        edge=exp(-((y+.32)/.42)**2)*exp(-((x+.32)/1.91)**4)
        return clamp(val+edge*.49,.08,1.)
    def blocked(x,y):
        if -.247<y<.216 and -1.54<x<.86: return True
        if -.33<y<.26 and -1.56<x<-1.27: return True
        return False
    for i in range(9660):
        if i<3150:
            x=u(-2.3,1.87); y=u(-.94,.67)
        else:
            y=u(.34,6.86); x=u(-1.,1.)*(2.21+.405*y)-.201
        if blocked(x,y): continue
        a=thickness(x,y)
        if rand()>a: continue
        s=u(.58,1.28)*(.62+.66*a)
        if y>1.19: s*=1.10+y*.072
        if y<-.3 and -1.19<x<.86: s*=.64
        which=tall if rand()<.144+.182*a else short
        add(which,x,y,s,rand()*tau,emergence(x,y)+u(-.036,.066))
    for i in range(810):
        y=u(-.92,3.46); x=u(-1.,1.)*(2.14+.398*y)-.24
        if not blocked(x,y):
            add(litter,x,y,u(.49,1.46),rand()*tau,emergence(x,y)+u(.001,.104),rate=.83)
    for i in range(690):
        y=u(-.76,1.42) if i<303 else u(.32,6.71)
        x=u(-1.,1.)*(2.20+.45*y)-.224
        if blocked(x,y) or rand()>thickness(x,y)+.074: continue
        base=rand()*tau; count=1
        size=u(.52,1.27)*(1.+max(0,y-.68)*.137)
        if -.88<y<-.31 and -1.16<x<.96: size*=.60
        start=emergence(x,y)+u(-.04,.052)
        for j in range(count):
            add(herb,x,y,size*u(.67,1.16),base+j*2.4,start+j*.008,R.randrange(12))
    # Place shield ferns deliberately to frame the body and leave the hose silhouette open.
    bed=[(-2.04,-.168,1.16),(-1.852,.22,.84),(-1.274,-.215,.70),(-.92,-.28,.49),
         (-.39,-.389,.26),(.18,-.319,.32),(.737,-.15,.387),(.982,.094,.84),
         (1.23,-.222,.95),(1.557,-.034,1.28),(1.419,.27,.93),(-1.741,.49,1.18),
         (-1.133,.34,.86),(-2.172,.82,1.34),(.677,.59,.96)]
    for i in range(87):
        y=u(.67,5.96)
        x=(2.1+.46*y)*u(-1.,1.)-.27
        bed.append((x,y,u(.68,1.65)))
    for x,y,s in bed:
        theta=rand()*tau; t=emergence(x,y)+u(-.021,.03)
        for j in range(2):
            add(fern,x,y,s*u(.73,1.28),theta+j*2.4,t+j*.025,rate=1.24)
        for j in range(1):
            add(herb,x+u(-.05,.05),y+u(-.05,.05),s*u(.5,1.1),theta+j*1.87,t+j*.009)
    # Small shoots between root plates, never over the tree's origin.
    for i in range(54):
        angle=u(0,tau)
        r=u(.55,1.12)
        x=rc.SEEDLING.x+.02+.259*r*cos(angle)
        y=rc.SEEDLING.y+.197*r*sin(angle)
        if heap.height(x,y)<.25 or (y>-.06 and x<.407): continue
        add(short if rand()<.8 else herb,x,y,u(.14,.44),angle,u(.69,.812),F=heap)
    litter.settle('GROUND_near')
    for group in (short,tall,herb,fern,litter): group.emit()
    branch(ground,herbs)


def budget(scene,verbose=False):
    # Mesh references inside GN come from separate unlinked source collections.
    tris=sum(len(m.loops)-2*len(m.polygons) for m in bpy.data.meshes if m.users>0)
    tex=sum(im.size[0]*im.size[1]*4 for im in bpy.data.images if im.name.startswith('S8_'))
    print('S8 unique tris',tris,'packed textures',tex//1048576,'MiB')
    assert tris<=600000 and tex<=60*1024**2
    samples=[]
    for fr in (151,288,289,294,301,306,310,316,317,345,366,379,380,381,430,600):
        start=time.perf_counter()
        scene.frame_set(fr)
        bpy.context.view_layer.update()
        elapsed=(time.perf_counter()-start)
        samples.append(elapsed)
        if fr in (151,289,301,310,317,380,600) and verbose:
            dg=bpy.context.evaluated_depsgraph_get()
            count=sum(1 for d in dg.object_instances if d.is_instance)
            print('Frame',fr,'instances',count,'evaluation ms',round(elapsed*1000,2))
            assert count<=120000
    print('S8 frame evaluation, max / mean ms:',round(1000*max(samples),3),round(1000*np.mean(samples),3))
    scene.frame_set(1)

def build(stage,output,verbose=True):
    global S,WORLD
    start=time.perf_counter()
    R.seed(80741)
    S=rc.reset('REFUGE • WORLD')
    WORLD=rc.collection('WORLD')
    make_sky()
    ground=build_ground()
    heap=soil()
    print('S8 anchor height',heap.height(*rc.SEEDLING.xy))
    for curve in (rc.HOSE_MAIN,rc.HOSE_ORANGE,rc.CABLE_BLACK):
        x,y,z=curve[-1]
        print('S8 soil over hose end (mm)',round((heap.height(x,y)-z)*1000,1))
    if stage>=0:
        mineral_pass(ground,heap)
    if stage>=1:
        herb_pass(ground,heap)
    budget(S,verbose)
    S['world_stage']=stage
    bpy.context.preferences.filepaths.save_version=0
    path=ROOT/output
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_name(path.stem+'.writing.blend')
    bpy.ops.wm.save_as_mainfile(filepath=str(tmp),compress=True,relative_remap=False)
    os.replace(tmp,path)
    print('S8 built',path, 'in',round(time.perf_counter()-start,3),'seconds')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--stage',type=int,default=2)
    p.add_argument('--file',default='out/world.blend')
    p.add_argument('--quick',action='store_true')
    opts=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    build(opts.stage,opts.file,not opts.quick)
