"""REFUGE | A pair of blue-crowned firethroats. Built entirely from anatomical sections and feather tracts."""
from avian import *
from functools import lru_cache
R=random.Random(1971);rand=R.random;u=R.uniform
@lru_cache(None)
def ink(c):return color(c)
def bar_shader(mat):
    """Fine melanin bars on remiges and rectrices. Stored in feather space to follow the fan."""
    nt=mat.node_tree;nodes=nt.nodes
    out=next(n for n in nodes if n.type=='OUTPUT_MATERIAL')
    mix=nodes.get('Jay markings')
    if mix is None:
        def node(t,x,y):
            n=nodes.new('ShaderNode'+t);n.location=(x,y);return n
        stroke=node('Attribute',-1170,-420);stroke.attribute_name='S9_bar'
        sp=node('SeparateXYZ',-950,-420);nt.links.new(stroke.outputs['Vector'],sp.inputs[0])
        wave=node('Math',-765,-420);wave.operation='SINE';nt.links.new(sp.outputs[0],wave.inputs[0])
        inkline=node('MapRange',-564,-420);inkline.interpolation_type='SMOOTHSTEP'
        inkline.inputs[1].default_value=.595;inkline.inputs[2].default_value=.952
        nt.links.new(wave.outputs[0],inkline.inputs[0])
        factor=node('Math',-302,-420);factor.operation='MULTIPLY'
        nt.links.new(sp.outputs[1],factor.inputs[0]);nt.links.new(inkline.outputs[0],factor.inputs[1])
        black=node('BsdfDiffuse',-290,-217);black.inputs[0].default_value=(*ink('050B14'),1)
        black.inputs['Roughness'].default_value=.74
        mix=node('MixShader',131,44);mix.name='Jay markings';mix.label='Subterminal barring'
        nt.links.new(factor.outputs[0],mix.inputs[0]);nt.links.new(black.outputs[0],mix.inputs[2])
        nt.links.new(nodes['S7_feather'].outputs['Shader'],mix.inputs[1])
        out.location=(438,30)
    nt.links.new(mix.outputs[0],out.inputs[0])
    assert all(l.is_valid for l in nt.links)
def stamp_bars(m,ob,tail=False):
    x,y,z=np.array(m.v).T
    offset,span,seed=np.array(m.uv).T
    # Angular phase stays continuous across overlapping feathers in the closed wing.
    # Stagger each vane by a fraction of a millimetre and soften the outermost filaments.
    if tail:
        d=-x+.016*y*y
        force=np.clip((-x-37)/12,0,1)*np.clip((89+x-.017*y*y)/7,0,1)
        force*=.856+.049*np.cos(1.126*seed)-.096*np.clip(np.abs(offset)/4,0,1)
        phase=(d+.33*np.sin(.36*d)+.346*np.sin(2*seed)+.121*np.abs(offset))*tau/6.2
    else:
        d=-x+.42*(z-39)
        force=np.clip((-x-17)/9,0,1)*np.clip((62+x)/10,0,1)*.978
        force*=1-.104*np.clip(np.abs(offset)/5,0,1)
        phase=(d+.212*np.sin(.56*d)+.235*np.sin(seed)+.132*np.abs(offset))*tau/5.26
    attr=ob.data.attributes.new(name='S9_bar',type='FLOAT_VECTOR',domain='POINT')
    attr.data.foreach_set('vector',np.stack([phase,force,np.zeros_like(x)],axis=1).astype(np.float32).ravel())

def shader(name,barbs=False,sheen=.12,rough=.58):
    mat=material(name,'577DA1',rough,sheen=sheen)
    if (barbs or name=='Underplumage') and 'local_shader' not in sys.argv:
        sys.path.insert(0,rc.ROOT+'/seat07')
        from feather2 import apply_feather
        mat=apply_feather(mat)
        # Seat 07's second surface handles broken barring.
        return mat
    nt=mat.node_tree;n=nt.nodes;links=nt.links;bs=n.get('Principled BSDF')
    if n.get('Folio'):return mat
    def node(t,x,y):
        o=n.new(t);o.location=x,y;return o
    def feed(inp,out):
        if isinstance(out,(int,float)):inp.default_value=float(out)
        else:links.new(out,inp)
    def mathn(op,x,y,a,b=0):
        o=node('ShaderNodeMath',x,y);o.operation=op;feed(o.inputs[0],a);feed(o.inputs[1],b);return o.outputs[0]
    col=node('ShaderNodeVertexColor',-540,435);col.layer_name='pigment';col.name='Folio'
    bs.inputs['Specular IOR Level'].default_value=.24
    bs.inputs['Sheen Roughness'].default_value=.56
    links.new(col.outputs[0],bs.inputs['Sheen Tint'])
    if barbs:
        texture=node('ShaderNodeAttribute',-1860,-50);texture.attribute_name='quill'
        sep=node('ShaderNodeSeparateXYZ',-1630,130);links.new(texture.outputs['Vector'],sep.inputs[0])
        # Rachis at x=0. The barbs rake aft on each side, with a slight bend towards the tip.
        ax=mathn('ABSOLUTE',-1450,185,sep.outputs[0])
        bend=mathn('MULTIPLY',-1250,160,ax,.92)
        length=mathn('SUBTRACT',-1070,160,sep.outputs[1],bend)
        phase=mathn('ADD',-905,165,length,sep.outputs[2])
        pitch=mathn('MULTIPLY',-738,165,phase,23.3)
        wave=mathn('SINE',-568,165,pitch)
        noise=node('ShaderNodeTexNoise',-930,-220);noise.inputs['Scale'].default_value=4.85;noise.inputs['Detail'].default_value=1.45
        links.new(texture.outputs['Vector'],noise.inputs['Vector'])
        depth=mathn('MULTIPLY',-542,-133,noise.outputs['Fac'],.7)
        a=mathn('MULTIPLY',-350,160,wave,.12)
        variation=mathn('ADD',-170,145,a,depth)
        factor=mathn('ADD',10,145,variation,.68)
        mul=node('ShaderNodeMixRGB',220,300);mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1.
        links.new(col.outputs[0],mul.inputs[1]);links.new(factor,mul.inputs[2])
        links.new(mul.outputs[0],bs.inputs['Base Color'])
        bump=node('ShaderNodeBump',182,-40);bump.inputs['Strength'].default_value=.32;bump.inputs['Distance'].default_value=.000078
        links.new(variation,bump.inputs['Height']);links.new(bump.outputs[0],bs.inputs['Normal'])
    else:links.new(col.outputs[0],bs.inputs['Base Color'])
    bs.location=(480,385)
    for o in n:
        if o.type=='OUTPUT_MATERIAL':o.location=(850,325)
    return mat
# Loft axis runs from the rump to the forehead. Each station has a dorsal and ventral edge, plus the half-width.
profile=[
    (-43.5,29,-43.5,29,0),(-42,35,-35,23,8.3),(-37,41,-24,18,14.8),
    (-31,48,-9,15.5,20),(-24.5,55,5,16.4,23),(-16,61.5,17,21.3,24.1),
    (-8,65.6,26,28,24.3),(-2.5,68.5,32,37,23.6),(.1,72,35.8,46,21),
    (2,77,37.1,55.2,18.9),(5,82.5,39.9,62.5,18.5),(10,87,42.9,69,18.3),
    (17,90.4,43.2,75,15.6),(23,90.8,40.6,81.3,10.6),(28,89.9,37.9,84,6),(33,87.5,33,87.5,0)]
# Catmull-Rom precomputed per station so that millions of placements stay cheap.
def ctrl(i):return profile[min(15,max(0,i))]
coeffs=[]
for k in range(15):
    coeffs.append([(b,(c-a)*.5,(2*a-5*b+4*c-d)*.5,(3*b-3*c+d-a)*.5) for a,b,c,d in zip(ctrl(k-1),ctrl(k),ctrl(k+1),ctrl(k+2))])
def surface(t,a):
    t=max(.001,min(14.999,t));k=int(t);q=t-k
    x,z,x2,z2,r=[a0+q*(a1+q*(a2+q*a3)) for a0,a1,a2,a3 in coeffs[k]]
    f=(1-cos(a))*.5
    return V((mix(x,x2,f),r*sin(a),mix(z,z2,f)))
def frame(t,a):
    p=surface(t,a);du=(surface(t+.004,a)-surface(t-.004,a))/.008;dv=(surface(t,a+.004)-surface(t,a-.004))/.008
    n=du.cross(dv).normalized()
    return p,du,dv,n
def attach(t):
    wb=1-smooth((t-3.2)/3.3);wh=smooth((t-7.9)/2.05);wn=(1-wb-wh)*smooth((t-6.2)/2.75)*.62
    wc=1-wb-wh-wn
    return tuple((g,w) for g,w in [('body',wb),('chest',wc),('neck',wn),('head',wh)] if w>.0001)
def vent(t,a):
    return max(0.,min(1.,1-abs(t-6.2)/4.25))*(.57-.43*cos(a))
def body_tone(p,a,t,A):
    x,y,z=p
    # Bib and belly, cobalt mantle, greyer nape on the female.
    belly=ink('F2DCB7' if A else 'EFE4D1')
    breast=ink('F47416' if A else 'DCB47C')
    bib=mix(belly,breast,smooth((x+18)/39)*.91+.09)
    bib=mix(bib,ink('E35D11' if A else 'C69261'),smooth((z-29)/19)*.63)
    blue=ink('24588F' if A else '556879')
    mantle=mix(blue,ink('3378BA' if A else '728B9F'),smooth((z-36)/35))
    f=smooth((cos(a)+.34)/.51)
    transition=mix(ink('84533E' if A else 'A88F73'),ink('434D58' if A else '837C77'),smooth((z-32)/12))
    shade=mix(mix(bib,transition,smooth(f*2)),mantle,smooth((f-.5)*2))
    if A and z<57 and 'local_shader' in sys.argv:
        # Lit under the copper work lamp, keep enough yellow in the orange for AgX.
        warm=smooth((x+16)/29)*(1-f)
        shade=mix(shade,ink('DE7002')*(.9+.1*smooth((x-10)/20)),warm*.71)
    if z<53:return shade
    # Swept dark mask and asymmetric eyebrow follow the temple to the bill.
    cap=mix(ink('17416C' if A else '40536B'),ink('3283CA' if A else '758FB0'),smooth((z-71)/14))
    head=mix(shade,cap,smooth((z-53)/12))
    mask=ink('080F1B' if A else '101927')
    cheek=ink('F8F4E4' if A else 'FAEFD7')
    ax=abs(y)
    line=74.8-.012*(x-29)**2+.09*(x-29)+.28*sin(.59*x)+.09*sin(2.4*x+.3*y)
    tail=smooth((x-1.5)/12)
    eyebrow=(line+4.45+1.24*exp(-((x-29)/6.4)**2))
    if x>4:
        patch=((x-25.6)/16.9)**2+((z-(65.4+.12*(x-24)))/7.05)**2
        head=mix(head,cheek,smooth((1.19-patch)/.19)*smooth((ax-3)/4))
        d=abs(z-line)
        strength=smooth((3.42-d)/.68)*tail
        head=mix(head,mask,strength)
        d2=abs(z-eyebrow)
        brow=smooth((1.96-d2)/.65)*smooth((x-7)/8)*smooth((45-x)/6)
        head=mix(head,cheek,brow)
    return head
def coat(col,rig,letter):
    A=letter=='A';pre='BIRD_'+letter+'_'
    # Closed quad skin, continuous weight gradients across the throat and nape.
    m=Mesh()
    for j in range(67):
        t=.002+14.996*(j/66);row=[]
        for i in range(60):
            a=tau*i/60;p,du,dv,n=frame(t,a)
            c=body_tone(p,a,t,A);v=vent(t,a)
            row.append(m.vert(p,attach(t),c,keys={'Fluff':n*(.6+1.15*v),'Breathing':n*(1.1*v)}))
        if j:m.link(prev,row,True,flip=True)
        else:m.face(*row)
        prev=row
    m.face(*prev,flip=True)
    drivers={'Fluff':('fluff','v'),'Breathing':('breathe','v')}
    m.build(pre+'body',col,shader('Underplumage',False,.1),rig,drivers)
    m=Mesh()
    fuzz=Mesh()
    # Staggered sternal, capital, spinal and abdominal tracts.
    count=0
    for row in range(101):
        tr=14.82-14.48*(row/100)**1.19
        around=sum(frame(tr,i*pi/8)[2].length for i in range(16))*tau/16
        head=smooth((tr-7.9)/3.2)
        nrow=max(7,round(around/mix(.99,.635,head)))
        for j in range(nrow):
            a=tau*(j+row*.454+u(-.16,.16))/nrow
            t=min(14.92,tr+u(-.105,.105))
            p,du,dv,n=frame(t,a)
            face=smooth((p.x-15)/20)*head
            if (p.x-30.2)**2+(p.z-74.7)**2<5.82 and abs(p.y)>11:continue
            length=mix(u(3.18,6.51),u(1.48,3.09),head)*(1-.29*face)
            width=min(length*.5,around/nrow*u(.69,1.24))
            offset=u(-.20,.21)+sin(a)*(.11+.08*cos(t*.77))
            length=min(length,t*du.length*.88)
            if length<.54:continue
            scale=length/max(.1,du.length)
            splay=length*offset/max(.1,dv.length)
            seed=u(0,31)
            exposure=u(.845,1.151)
            # Lay the cheek flat. Cup the vanes over the nape and flanks, allowing a
            # soft shadow to remain visible when the key shines directly on the bib.
            cap=smooth((p.z-80)/4.8)
            nape=(1-smooth((p.x-1.2)/12))*smooth((p.z-43)/14)
            breast=smooth((p.x-17)/13)*(1-smooth((p.z-53)/6)) if A else 1-smooth((p.z-52)/7)
            mantle=smooth((cos(a)-.06)/.66)*(1-smooth((p.z-57)/4))
            lift_zone=max(nape,cap,breast,mantle)
            exposure=1+(exposure-1)*(1+.41*lift_zone)
            pigment_shift=V((.43*sin(12.3*seed),0,.37*cos(6.7*seed)))
            skew=u(-.16,.16);lift=u(.85,1.13)
            for k,(q,wid) in enumerate(((0,.36),(.29,.89),(.57,1),(.815,.85),(.918,.645))):
                t0=t-q*scale;a0=a+splay*q
                point,l1,l2,normal=frame(t0,a0)
                lateral=(l2.normalized()+l1.normalized()*offset).normalized()
                tint=body_tone(point+pigment_shift,a0,t0,A)
                v=vent(t0,a0)
                size=min(1,length/3.11)
                height=(-.058+(.162+.062*lift_zone)*q**1.24*lift)*size
                ids=[]
                wt=attach(t0)
                for cc in (-1,0,1):
                    x=width*wid*cc
                    edge=abs(cc)
                    # The feather follows the skin. Tips lift and the sides roll down.
                    co=point+lateral*(x+skew*q*q)+normal*(height-size*edge*wid*(.039+.041*lift_zone))
                    co+=l1.normalized()*(.071*edge*wid*size+u(-.059,.059))
                    c=tint*exposure*((.944+.072*q)+.031*edge+u(-.033,.033))
                    c*=1+lift_zone*(.145*(q-.65)-.086*edge*wid)
                    ids.append(m.vert(co,wt,c,(x,q*length,seed),{'Fluff':normal*(.6+1.15*v+q*q*size*.074),'Breathing':normal*(1.1*v)}))
                if k:m.link(last,ids)
                last=ids
            # Split into a pair of narrow tapering tips. Their ends are subtly staggered,
            # and the flatter inner rows leave the breast as a single soft surface.
            for j in range(2):
                q=u(.966,1.105)
                t0=t-q*scale;a0=a+splay*q
                pos,l1,l2,n=frame(t0,a0);v=vent(t0,a0)
                off=(j-.5)*width*u(.22,.56)
                co=pos+lateral*(skew+off)+n*((.105+.064*lift_zone)*size*lift)
                tip=m.vert(co,attach(t0),body_tone(pos+pigment_shift,a0,t0,A)*exposure*1.045,(off,q*length,seed),
                           {'Fluff':n*(.6+1.15*v+.075*size),'Breathing':n*(1.1*v)})
                m.face(last[j],last[j+1],tip)
            # Pairs of tapered, splayed barb bundles continue the contour beyond its tips.
            # Skin the bases and tips with their local tract; the exposed lip catches the key.
            if (p.x-30.2)**2+(p.z-74.7)**2>16 and p.z>16:
                fp,fd,fg,fn=frame(t-.55*scale,a+.55*splay)
                wt=attach(t-.55*scale);v=vent(t-.55*scale,a+.55*splay)
                c=body_tone(fp+pigment_shift,a+.55*splay,t-.55*scale,A)*exposure
                lng=fd.normalized();lat=fg.normalized()
                for fil in range(4 if p.z>41 or cos(a)<-.1 else 2):
                    side=u(-.9,.9)
                    start=fp+lat*width*side+lng*(length*u(-.22,.26))+fn*u(-.07,.036)
                    extent=min(2.5,length*u(.35,.75))
                    drift=lat*(side*.23+offset+u(-.16,.16))-lng
                    height=u(.14,.50)*size+(u(.13,.46) if fil==1 else 0)
                    rad=u(.038,.091)
                    tint=c*u(.93,1.19)
                    # Limit the down to the exposed outlines, cheeks and dorsal plume.
                    if p.z<53 and p.x<12 and abs(p.y)>11:continue
                    if fil>2 or (fil==0 and abs(p.y)>8 and p.z<58):continue
                    def filament(q,d):
                        at=start+drift*extent*q+lat*(d*rad)+fn*(height*q**1.24+.10*sin(pi*q))
                        return fuzz.vert(at,wt,tint*(.93+.15*q),(d*rad,q,seed),{'Fluff':fn*(.6+1.15*v+.07*q*size),'Breathing':fn*(1.1*v)})
                    l=filament(0,-1);r=filament(0,1);tp=filament(1,0)
                    fuzz.face(l,r,tp)
            count+=1
    ob=m.build(pre+'contours',col,shader('Contours | down and pennaceous tips',True,.13),rig,drivers)
    # Shallow overlap lets individual tips catch the sun on the crown and breast.
    ob.visible_shadow=True
    fur=fuzz.build(pre+'fuzz',col,shader('Contours | short barbs',True,.15),rig,drivers)
    fur.visible_shadow=False
    fur['hide_in_wire']=True
    ob['feathers']=count;print(letter,'contour feathers',count,'triangles',sum(len(f)-2 for f in m.f),flush=True)

def eyes(col,rig,letter):
    prefix='BIRD_'+letter+'_'
    # A shallow glass dome floats above a radially striated brown iris.
    lens=material('Cornea | tear film','111E26',.047)
    nt=lens.node_tree;n=nt.nodes
    if not n.get('TearFilm'):
        nt.nodes.clear();out=n.new('ShaderNodeOutputMaterial');out.location=(475,50)
        trans=n.new('ShaderNodeBsdfTransparent');trans.location=(-75,165)
        gloss=n.new('ShaderNodeBsdfAnisotropic');gloss.inputs['Roughness'].default_value=.055;gloss.location=(-77,-30)
        fres=n.new('ShaderNodeFresnel');fres.inputs['IOR'].default_value=1.38;fres.location=(-335,255)
        m=n.new('ShaderNodeMixShader');m.name='TearFilm';m.location=(209,153)
        for source,idx in ((fres,0),(trans,1),(gloss,2)):nt.links.new(source.outputs[0],m.inputs[idx])
        nt.links.new(m.outputs[0],out.inputs[0])
    light=material('Sky fleck','FFF5DF',.13)
    bs=light.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=(1,.91,.78,1);bs.inputs['Emission Strength'].default_value=3.3
    # White glints lie on the tear film and fade at grazing incidence.
    if not light.node_tree.nodes.get('GlintAngle'):
        gl=light.node_tree;geom=gl.nodes.new('ShaderNodeNewGeometry');geom.location=(-715,80)
        dot=gl.nodes.new('ShaderNodeVectorMath');dot.operation='DOT_PRODUCT';dot.name='GlintAngle';dot.location=(-470,80)
        gl.links.new(geom.outputs['Normal'],dot.inputs[0]);gl.links.new(geom.outputs['Incoming'],dot.inputs[1])
        fade=gl.nodes.new('ShaderNodeMapRange');fade.location=(-260,85);fade.clamp=True
        fade.inputs[1].default_value=.1;fade.inputs[2].default_value=.74;fade.inputs[3].default_value=0;fade.inputs[4].default_value=3.5
        gl.links.new(dot.outputs['Value'],fade.inputs[0]);gl.links.new(fade.outputs[0],bs.inputs['Emission Strength'])
    iris=Mesh();glass=Mesh();gleam=Mesh();lids=Mesh();rim=Mesh()
    for side,s in SIDES.items():
        F=V((.29,.957*s,.018)).normalized();H=V((.957,-.29*s,0)).normalized();T=H.cross(F)*s
        center=V((30.2,17.82*s,74.75))+F*.372
        def ocular(x,z,d):return center+(H*x+T*z+F*d)*.6768
        def curve(x,z):return .11+1.65*max(0,1-(x*x+z*z)/18.5)
        def saucer(mesh,rs,N,fn):
            for i,r in enumerate(rs):
                row=[]
                for j in range(N):
                    a=tau*j/N;xx=r*cos(a);zz=r*.956*sin(a)
                    row.append(fn(r,j,xx,zz))
                if i:mesh.link(prev,row,True,s<0)
                elif mesh is not rim:mesh.face(*row,flip=s>0)
                prev=row
        strokes=[u(.55,1.4) for _ in range(80)]
        def iris_pt(r,j,x,z):
            c=ink('05080D')
            if 2.52<r<3.94:
                c=mix(ink('442814'),ink('301C0E'),smooth((r-2.74)/1.0))*strokes[j]
                if r<2.72:c*=.68
            if r>=3.94:c=ink('15120F')
            return iris.vert(ocular(x,z,.065+.11*(1-r/4.4)), 'head',c*(.82-.085*z))
        saucer(iris,[.05,2.5,2.58,2.8,3.2,3.72,3.95,4.32],80,iris_pt)
        saucer(glass,[.05,.81,1.64,2.42,3.18,3.73,4.01,4.26],40,
                lambda r,j,x,z:glass.vert(ocular(x,z,curve(x,z)),'head',
                    mix(ink('080608'),ink('512D18'),smooth((r-1.98)/1.3))*(.82-.085*z)))
        def rr(r,j,x,z):
            h=.025+.045*sin(pi*clamp((r-4.04)/.87))-1.41*max(0,r-4.68)
            c=ink('0B1118' if r<4.2 else '10151B')
            return rim.vert(ocular(x,z,h),'head',c*u(.82,1.18))
        saucer(rim,[4.04,4.19,4.32,4.48,4.62,4.85,5.12,5.65],44,rr)
        for x,z,r in ((.99,1.56,.493),):
            def glint_pt(radius,j,dx,dz):
                px=x+dx;pz=z+dz*.92;co=ocular(px,pz,curve(px,pz)+.045)
                return gleam.vert(co,'head',keys={'Occlude':-F*3.5})
            saucer(gleam,[.012,.61*r,r],14,glint_pt)
        for sign in [-1,1]:
            for i in range(5):
                q=i/4;row=[]
                for j in range(29):
                    angle=pi*(j/28-.5)
                    x=4.4*sin(angle);edge=4.29*cos(angle)
                    y0=sign*edge*((1.07-.096*q) if sign<0 else (1.035-.038*q));y1=sign*edge*(1-q)+(.11-.15*cos(angle))*q
                    d0=curve(x,y0)+.21-.28*(1-q)
                    d1=curve(x,y1)+.28-.24*(1-q)**5
                    c=ink(('7A5539' if i==4 else '5A3B26') if sign<0 else ('10141C' if i==4 else '1D232A'))
                    p0=ocular(x,y0,d0);p1=ocular(x,y1,d1)
                    row.append(lids.vert(p0,'head',c,keys={'Blink':p1-p0,'Round':F*(.452*q*q*cos(angle)**2)}))
                if i:lids.link(prev,row,flip=s*sign<0)
                prev=row
    iris_mat=shader('Iris | chestnut',False,0,.32)
    ir=iris_mat.node_tree;ibs=ir.nodes.get('Principled BSDF')
    ir.links.new(ir.nodes.get('Folio').outputs[0],ibs.inputs['Emission Color'])
    ibs.inputs['Emission Strength'].default_value=.067
    iris.build(prefix+'iris',col,iris_mat,rig)
    glass.build(prefix+'cornea',col,lens,rig)
    rim.build(prefix+'orbital_ring',col,shader('Orbital skin',False,0,.36),rig)
    lids.build(prefix+'eyelids',col,shader('Lids',False,.035,.49),rig,{'Blink':('blink','v'),'Round':('blink','4*v*(1-v)')})
    gleam.build(prefix+'catchlight',col,light,rig,{'Occlude':('blink','min(1, max(0,(v-0.16)*5))')})

def bill(col,rig,letter):
    m=Mesh();nostril=Mesh()
    for sign,bone in [(1,'beak_upper'),(-1,'beak_lower')]:
        for i in range(17):
            q=i/16;x=mix(36,58 if sign>0 else 57.5,q)
            w=(1-q**1.24)**1.22*6.46+.12
            heel=1-smooth((q-.34)/.39)
            h=(1-q**1.46)**1.05*(5.12 if sign>0 else 3.35)+.13+heel*(.87 if sign>0 else .66)
            lip=71+.24*sin(1.18*pi*q)+sign*(.095+.044*heel)
            row=[]
            for j in range(15):
                a=pi*j/14;y=w*cos(a)
                z=lip+sign*h*abs(sin(a))**1.46
                c=mix(ink('1C2129'),ink('535B68' if sign==1 else '404353'),sin(a)**2)
                if j in (0,14):
                    c=ink('100F14')
                    y*=1-.048*heel
                if j in (1,13):
                    c=mix(ink('3E4048'),ink('967353' if sign>0 else '816348'),heel)
                    y*=1+.029*heel
                c*=1.19-.76*q
                row.append(m.vert((x,y,z),bone,c))
            for j in range(1,7):
                a=j/7
                c=ink('87352A' if .24<a<.78 and q<.76 else '281519')
                row.append(m.vert((x,w*(2*a-1),lip+sign*.13*sin(a*pi)),bone,c))
            if i:m.link(prev,row,True,sign<0)
            else:m.face(*row,flip=sign>0)
            prev=row
        m.face(*prev,flip=sign<0)
    for s in (-1,1):
        nostril.orb((45.5,2.81*s,73.975),(1.46,.68,.55),'beak_upper',14,8,-12)
    m.orb((45.3,0,70.67),(5.3,1.8,.62),'beak_lower',18,9,fn=lambda m,p,q:m.vert(p,'beak_lower',ink('BE6253')))
    m.build('BIRD_'+letter+'_bill',col,shader('Bill | slate keratin',False,0,.32),rig)
    nostril.build('BIRD_'+letter+'_nares',col,material('Nostrils','0F131A',.51),rig)

def legs(col,rig,letter):
    m=Mesh();nail=Mesh()
    for suffix,s in SIDES.items():
        h=V((-9,11*s,23));f=V((0,11*s,2));hip=V((2,10*s,39))
        knee='leg_1'+suffix;shin='leg_2'+suffix;foot='foot'+suffix
        def point(b,c):
            return lambda m,p,i,j:m.vert(p,b,ink(c)*u(.89,1.08))
        m.tube([hip,mix(hip,h,.73),h],[3.72,2.55,1.64],n=9,fn=point(knee,'A57663'))
        m.orb(h,(1.81,1.58,1.83),n=12,m=7,fn=lambda m,p,q:m.vert(p,shin,ink('956256')))
        def shvert(m,p,i,j):
            q=i/36;w=smooth((q-.52)/.48)*.98
            c=mix(ink('805448'),ink('CA907E'),.36+.32*sin(j*pi/4)+.17*(i%2))
            return m.vert(p,((shin,1-w),(foot,w)),c*u(.86,1.13))
        m.tube([mix(h,f,i/36) for i in range(37)],[1.21+.13*(i%2)+.28*(abs(i/18-1))**4 for i in range(37)],n=8,fn=shvert)
        m.orb(f,(2.43,2.1,1.55),n=12,m=7,fn=lambda m,p,q:m.vert(p,foot,ink('B9826E')))
        for j,(dx,dy) in enumerate(((-9.7,-1),(10.85,-5.5),(13.65,.2),(10.5,6.0))):
            toe='toe_'+str(j+1)+suffix
            a=V(((-1.4 if j==0 else 1.2),11*s+([0,-1.1,0,1.1][j]*s),1.7))
            b=V((dx,(11+dy)*s,.45));d=(b-a).normalized()
            pts=[];r=[]
            for i in range(19):
                t=i/18
                pts.append(mix(a,b,t)+Z*(.64*sin(t*pi)-.19*sin(t*pi*4)))
                r.append(1.08-.51*t+.13*cos(4*pi*t)+.086*(i%2))
            m.tube(pts,r,n=7,fn=lambda m,p,i,j:m.vert(p,toe,ink('C28572')*(.73+.18*(i%2)+.11*sin(j*pi/3.5))))
            nail.tube([b+d*(3.65*sin(t*pi*.5))-Z*(3.89*(1-cos(t*pi*.5))) for t in [i/7 for i in range(8)]],[.63,.62,.55,.46,.38,.24,.13,.018],toe,n=6)
    m.build('BIRD_'+letter+'_tarsi',col,shader('Feet | scaled rose',False,0,.45),rig)
    nail.build('BIRD_'+letter+'_claws',col,material('Claw | horn','4C342C',.34),rig)


def vane(m,axis,put,paint,length,width,steps=14,profile='flight',shaft=.14,flip=False,cols=6):
    """A curved, cupped vane with paired edges, occasional natural clefts and a raised rachis.
    axis(t) returns a matching pair of frames for folded and flight states.
    """
    seed=u(0,20);skew=u(-.15,.12)
    cuts={(R.randint(3,steps-1),R.choice((-1,1))):u(.12,.44) for _ in range(2 if steps>=12 else 1)}
    tiptype={'flight':.14,'cover':.18,'crest':.024,'tail':.32}[profile]
    def shape(t):
        if profile=='crest':return (1-.965*t**1.65)*(.83+.48*sin(pi*t**.88)) if t<.999 else .015
        if profile=='cover':return .17+.83*sin(pi*t**1.6)**.48
        if profile=='tail':return (.32+.68*sin(pi*t**1.66)**.38)
        return (.129+.871*min(1,(t/.33)**.59))*mix(1,.76,smooth((t-.43)/.47))*mix(1,.135,smooth((t-.835)/.165))
    frames=[]
    for i in range(steps+1):
        # More rows around the tip for rounding.
        t=1-(1-i/steps)**1.16;w=shape(t)*width
        if i==steps:w=width*tiptype
        frame0,frame1=axis(t);frames.append((t,frame0,frame1))
        row=[]
        for j in range(cols+1):
            v=2*j/cols-1;extent=v*w*(1+skew*v)
            if abs(v)>.995:extent*=1-cuts.get((i,int(v)),0)
            x=extent;edge=abs(v)
            def sample(f):
                p,h,n,d=f
                return p+h*x-n*((.108*x*x/max(1,width))+.018*abs(x))-d*(width*.21*edge**2*t*t)
            c=paint(t,v)*u(.94,1.07)
            row.append(put(sample(frame0),sample(frame1) if frame1 else None,c,(x,t*length,seed)))
        if i:m.link(last,row,False,flip)
        last=row
    if shaft:
        for i,(t,f,g) in enumerate(frames):
            row=[];r=shaft*(1-.91*t)
            for h,c in [(-1,.62),(0,1.48),(1,.55)]:
                def pt(q):return q[0]+q[1]*(h*r)+q[2]*(r*(1-abs(h))+.03)
                row.append(put(pt(f),pt(g) if g else None,paint(t,0)*c,(h*r,t*length,seed)))
            if i:m.link(last,row,False,flip)
            last=row

def frame_of(p,d,h):
    d=d.normalized();n=h.cross(d).normalized();h=d.cross(n).normalized()
    return (p,h,n,d)

def crest(col,rig,letter):
    A=letter=='A';m=Mesh()
    for layer in range(6):
        for j in range(6):
            v=((j-2.5)/2.5)*(.46+.044*layer)+u(-.052,.052)
            start=crest_root(layer)+Y*(v*7.7)+Z*(2.0-v*v*1.13)+X*(4.4+.18*layer+u(-.65,.65))
            length=[28.3,31.2,27.8,28.2,26.8,23.7][layer]*u(.74,1.093)*(1-.155*v*v)
            end=start+V((-length,5.7*v+u(-1.41,1.41),3.32-.61*layer-2.7*v*v+u(-1.45,1.45)+.32*cos(j*2.31)))
            def axis(t):
                bow=2.2+v*.26+.17*sin(4*layer)
                p=mix(start,end,t)+Z*(bow*sin(t*pi))+Y*(v*1.38*sin(t*pi))
                return frame_of(p,end-start+Z*(bow*pi*cos(t*pi)),Y*.68-Z*((1 if j%2 else -1)*.97+.74*v)),None
            tint=mix(ink('2063A8' if A else '536E90'),ink('16416F' if A else '304D6F'),.12*layer)*u(.8,1.19)
            def paint(t,v):
                c=mix(tint,ink('429CDE' if A else '83A8CB'),smooth((t-.21)/.69)*(.68-.35*abs(v)))
                c=mix(c,ink('73B9DE' if A else '9CB7C7'),smooth((t-.83+layer*.005)/.17)*.88)
                return c*(1-.23*abs(v))
            def put(p,q,c,qc):
                # Anchor the calamus under the skin. The exposed rachis follows the crest arch.
                flex=smooth(qc[1]/length/.53)*.89
                return m.vert(p,(('head',1-flex),('crest_'+str(layer+1),flex)),c,qc)
            vane(m,axis,put,paint,length,u(.91,1.39),17,'crest',.049,cols=6)
    o=m.build('BIRD_'+letter+'_crest',col,shader('Crest | sky tips',True,.135),rig)
    o['feathers']=36

def tail(col,rig,letter):
    A=letter=='A';m=Mesh()
    for j in range(12):
        v=(j-5.5)/5.5
        root=V((-26,v*6.4,37.4-v*v*2))
        end=V((-96.4+9*v*v,11.1*v,12.6-4.3*v*v-v*.5))
        angle=radians(-v*28)
        def axis(t):
            p=mix(root,end,t)+Z*(2.6*sin(t*pi))+Y*(v*t)
            rot=M.Rotation(angle,3,'Z')
            d=end-root+Z*(2.6*pi*cos(t*pi))
            return frame_of(p,d,Y-Z*(v*.31)),frame_of(root+rot@(p-root),rot@d,rot@(Y-Z*(v*.31)))
        tint=mix(ink('215991' if A else '4A6383'),ink('102A47'),abs(v)*.65)*u(.86,1.09)
        def paint(t,x):
            base=mix(tint,ink('152F4A'),smooth((t-.64)/.32))
            base*=1+.22*smooth((t-.33)/.16)*(1-smooth((t-.81)/.12))
            base=mix(base,ink('8AACBE'),smooth((t-.94)/.06)*(.48+.43*abs(v)))
            if abs(v)>.75 and t>.85:base=mix(base,ink('E0E0CA'),smooth((t-.85)/.12)*.92)
            return base*(1.31-.54*abs(x))
        def put(p,q,c,qc):return m.vert(p,'tail',c,qc,keys={'Fan':q-p})
        vane(m,axis,put,paint,(end-root).length,4.21,17,'tail',.22)
    ob=m.build('BIRD_'+letter+'_tail',col,shader('Tail | slate with ivory outer flags',True,.14),rig,{'Fan':('tail_fan','v')})
    stamp_bars(m,ob,True)

def span_curve(w,values):
    k=clamp(w)*(len(values)-1);i=min(len(values)-2,int(k))
    return mix(V(values[i]),V(values[i+1]),k-i)

def wings(col,rig,letter):
    A=letter=='A'
    for side,s in SIDES.items():
        m=Mesh();elbow,wrist=wing_offsets(side)
        coverts=False
        def insert(p,q,c,uv):
            if coverts and c.z>c.x:
                # Fine, broken bars cross adjacent coverts. Pattern follows each vane as the wing opens.
                v=p.x-.52*(p.z-47)+.43*sin(uv[2]*3.1)+.15*uv[0]
                bars=exp(-((v+18.1)/1.19)**2)+exp(-((v+12.4)/1.09)**2)+.86*exp(-((v+6.94)/.997)**2)
                c=mix(c,ink('071321'),.995*clamp(bars))
            # Elbow and wrist translations are subtracted once at full extension, then added by the armature.
            p=V((p.x,p.y*s,p.z));q=V((q.x,q.y*s,q.z))
            hand=smooth((q.y-43)/23);humerus=1-smooth((q.y-18)/19);fore=1-hand-humerus
            wt=(('wing_1'+side,humerus),('wing_2'+side,fore),('wing_3'+side,hand))
            off=q-p-(elbow*fore+wrist*hand)
            reach=V((-max(0,q.y-24)*.114,s*(max(0,q.y-8)*.134+2.5),1.33))
            return m.vert(p,wt,c,uv,{'Open':off,'Reach':reach})
        def closed_y(x,z):
            f=clamp((-x-8)/50)
            return 25.4-15.8*smooth(f)+.38*sin(.18*x)-.027*max(0,z-49)**2-.012*max(0,38-z)**2
        def state(a,b,c,d,t,layer,w):
            p=mix(a,b,t);q=mix(c,d,t)
            p.z+=(2.45-.21*layer)*sin(t*pi)
            shell=closed_y(p.x,p.z)+layer+(1-w)*1.05
            anchor=21.3-.016*(p.x-3)**2-.025*(p.z-44)**2
            # Sink each root beneath the overlapping scapulars, then roll over the shoulder.
            front=1-smooth((p.x-2)/16)
            p.y=(shell+2.6*smooth((-p.x-36)/24)) if layer==0 else mix(min(shell,anchor),shell,smooth(t/.56)*front)
            q.z+=2.32*sin(pi*t)+layer*.74+(1-w)*.88
            # Surface cross section wraps around the scapula while folded.
            axis=b-a;axis.z+=2.45*pi*cos(t*pi)
            axis.y=(closed_y(p.x+.1*axis.x,p.z+.1*axis.z)-closed_y(p.x,p.z))/.1
            wvec=V((-axis.z,0,axis.x)).normalized()
            wvec.y=closed_y(p.x+wvec.x,p.z+wvec.z)-closed_y(p.x,p.z)
            axis2=d-c+Z*(2.32*pi*cos(pi*t))
            h2=V((axis2.y,-axis2.x,0))
            return frame_of(p,axis,wvec),frame_of(q,axis2,h2)
        # A low swept membrane joins the anterior edge and keeps the vane roots concealed in flight.
        for j in range(24):
            w=j/23;row=[]
            for k in range(17):
                a=tau*k/17
                p=V((9-26*w+(7.6+3*sin(pi*w))*cos(a),18+4.9*sin(a)+1.6*sin(pi*w),56-12*w+6.6*cos(a)))
                taper=.06+.94*(1-smooth((w-.67)/.33))
                q=V((5+9*w+(10+2.3*sin(pi*w))*taper*cos(a),14+62*w,57.8+(3.3-1.9*w)*taper*sin(a)+1.4*sin(pi*w)))
                row.append(insert(p,q,ink('1B4773' if A else '3C5270'),(w*20,a*3,1.4)))
            if j:m.link(prev,row,True,s>0)
            else:m.face(*row,flip=s<0)
            prev=row
        m.face(*prev,flip=s>0)
        mantle=m;m=Mesh()
        # Three tertials, eight secondaries and nine fingered primaries.
        for j in range(20):
            w=j/19;pri=max(0,(j-10)/9)
            a=span_curve(w,[(-9,0,57),(-4,0,54),(3,0,49),(8,0,43)])
            b=span_curve(w,[(-39,0,38),(-46,0,33),(-54,0,28),(-62,0,22),(-68,0,18)])
            b.z+=u(-.48,.52);b.x+=u(-1.55,.87)
            c=span_curve(w,[(1,15,57),(-3,32,57.2),(9,52,57),(15,63,56),(17,75,56)])
            d=span_curve(w,[(-38,18,45),(-42,40,47),(-42,65,49),(-38,83,49),(-26,104,51),(-8,123,51),(15,127,50)])
            if j>15:
                d=V([(-9,121,51),(.5,129,51),(10.5,129,50),(20,119,48)][j-16])
            def axis(t):return state(a,b,c,d,t,0,w)
            tone=mix(ink('2E77BC' if A else '536F99'),ink('1A3658' if A else '334863'),pri*.7)*u(.84,1.2)
            def paint(t,x):
                color=mix(tone,ink('091326'),smooth((t-.56)/.39)*(.66+.305*pri))
                color*=1+.14*smooth((t-.52)/.17)*(1-smooth((t-.84)/.1))
                color=mix(color,ink('5598D1' if A else '7E98AE'),smooth((x-.29)/.62)*.48)
                if t>.9:color=mix(color,ink('A8B7BD'),smooth((t-.91)/.09)*.43)
                return color*(1.03-.14*abs(x))
            vane(m,axis,insert,paint,(b-a).length,5.64 if j<15 else 5.25,17,'flight',.225,s<0)
        # Keep the exposed flight feathers separate from the shoulder roots that intentionally
        # sit inside the breast. Seat 03 measures flight feather clearance to limit the downstroke.
        drivers={'Open':('fold'+side,'1-v'),'Reach':('fold'+side,'4*v*(1-v)')}
        obj=m.build('BIRD_'+letter+'_wing'+side,col,shader('Wing | barred blue',True,.145),rig,drivers)
        stamp_bars(m,obj)
        obj['primaries']=9;obj['secondaries']=8;obj['tertials']=3
        m=mantle;coverts=True
        # Greater coverts carry a broken cream band, median and lesser coverts a barred blue mantle.
        for layer,count in enumerate((19,20,21,20,17)):
            for j in range(count):
                w=(j+u(-.16,.16))/(count-1)
                rootx=7+7.3*sin(w*pi)-2*w+layer*.81+u(-1.1,1.1)
                h=62.9-17.9*w+u(-.37,.37)
                a=V((rootx,0,h-.3*layer))
                b=V((-32-11*w+layer*8.95+u(-1.45,1.45),0,41-15.7*w+layer*4.34+u(-.75,.75)))
                c=span_curve(w,[(6,15,58),(7,31,58),(16,52,58),(18,69,57)])
                c.x+=layer*1.7
                d=span_curve(w,[(-25,17,54),(-26,39,54),(-22,65,55),(-11,83,55),(5,99,54)])
                d=mix(d,c,layer*.184);d.y+=w*2.2
                lift=1.04+layer*.6-.14*w+u(-.105,.105)
                def axis(t):return state(a,b,c,d,t,lift,w)
                tone=mix(ink('347FC7' if A else '547B9F'),ink('17446E' if A else '324E70'),.4*w)*u(.86,1.24)
                def paint(t,x):
                    tone2=mix(tone,ink('448ED3' if A else '829EB0'),.31*(1-abs(x)))
                    if layer==0:
                        tone2=mix(tone2,ink('101F35'),smooth((t-.57)/.21))
                        tone2=mix(tone2,ink('F2E3B9' if A else 'F5E7CE'),smooth((t-.815)/.084))
                    elif layer in (1,2,3,4):
                        # A dark subterminal bar and a fine second line typical of the median coverts.
                        stripe=.68*exp(-((t-.895+.024*x+.013*sin(12*w))/.045)**2)
                        stripe+=.54*exp(-((t-.763+.023*x+.016*cos(15*w))/.034)**2)
                        tone2=mix(tone2,ink('060F1D'),.995*clamp(stripe))
                        tone2=mix(tone2,ink('6098CA'),smooth((t-.938)/.062)*.52)
                    return tone2*(1.02-.19*abs(x))
                vane(m,axis,insert,paint,(b-a).length,3.25 if layer<2 else 2.95,18 if layer<4 else 15,'cover',.11 if layer<2 else 0,s<0,4)

        # Short scapular feathers shingle over the forward bend instead of ending in a square edge.
        for band in range(4):
            for i in range(14):
                w=(i+u(-.28,.28))/13
                x=9.3+6.6*sin(w*pi)-7.9*w*w+u(-.55,.62)
                z=62.3-18.85*w+u(-.56,.58)
                a=V((x+3.5,0,z+2.5))
                b=V((x-18.5+band*3.82+u(-1.4,1.4),0,z-7.2+1.45*band+u(-1.1,1.1)))
                c=V((10.2+11.6*w,13+51*w,59.5))
                d=V((3.4+14.4*w+band*1.83,18+61*w,59.15-2*w))
                layer=4.11+.22*band
                def axis(t):
                    folded,opened=state(a,b,c,d,t,layer,w)
                    p,h,n,dr=folded
                    p.y-=smooth((w-.64)/.36)*1.9
                    q,hq,nq,dq=opened
                    q.z-=1.4+1.23*(1-smooth(t))
                    return (p,h,n,dr),(q,hq,nq,dq)
                shade=mix(ink('337EC2' if A else '64819F'),ink('225782' if A else '475F78'),u(.09,.83))*u(.77,1.25)
                def paint(t,x):return shade*(1-.16*abs(x)+.09*t)
                vane(m,axis,insert,paint,(b-a).length,u(1.45,2.04),9,'cover',0,s<0,4)
        for k in range(3):
            a=V((9,0,52-k*1.66));b=V((-13,0,36-k*1.4))
            c=V((20.5,53,59));d=V((26-k*2.8,76+k*2,55.6))
            def axis(t):return state(a,b,c,d,t,2.6,k*.2+.36)
            def paint(t,x):return mix(ink('1B3D60'),ink('7A9CAC'),smooth((t-.73)/.27))*(1-.19*abs(x))
            vane(m,axis,insert,paint,25,3.1,11,'flight',.13,s<0,4)
        obj=m.build('BIRD_'+letter+'_mantle'+side,col,shader('Wing | barred blue',True,.145),rig,drivers)
        obj['coverts']=153;obj['alula']=3

def songbird(col,rig,letter):
    R.seed(10401 if letter=='A' else 45213)
    # During full extension on touchdown, the last millimetres come from the elastic ankle.
    for side in SIDES:
        loc=rig.pose.bones['foot'+side].constraints.new('COPY_LOCATION')
        loc.name='Contact | heel';loc.target=rig;loc.subtarget='ik_foot'+side
        loc.owner_space='POSE';loc.target_space='POSE'
    coat(col,rig,letter);eyes(col,rig,letter);bill(col,rig,letter)
    legs(col,rig,letter);tail(col,rig,letter);crest(col,rig,letter);wings(col,rig,letter)
    print('BREAKDOWN',[(o.name,len(o.data.loop_triangles)) for o in col.objects if o.type=='MESH'])
