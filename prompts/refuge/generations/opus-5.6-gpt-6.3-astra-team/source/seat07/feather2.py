"""REFUGE / seat 07. Import apply_feather in seat 09's build, before grading.
Run headless as a script to regenerate out/feather2.blend. No scene deps.
"""
import os, sys
if sys.platform == 'win32':
    import ctypes
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'common')]
import bpy
import refuge_common as rc

NAME='S7_feather'
LIB=HERE/'out'/'feather2.blend'


def group_from_library(path=LIB):
    g=next((t for t in bpy.data.node_groups if t.name.startswith(NAME) and t.get('look2')==1 and t.get('revision')==2),None)
    if g is None:
        with bpy.data.libraries.load(str(path),link=False) as (src,dst):
            assert NAME in src.node_groups
            dst.node_groups=[NAME]
        g=dst.node_groups[0]
    return g


def apply_feather(mat, *, group=None, **settings):
    """Switch a plumage material to a shared feather surface. Run before haze.

    Calling this repeatedly is safe. Keep the existing named Principled node
    available to avian.material(), which may revisit this material for Bird B.
    """
    if any(word in mat.name.lower() for word in ('short barbs','fuzz')): return apply_fuzz(mat)
    g=group or group_from_library()
    tree=mat.node_tree
    n=tree.nodes.get(NAME)
    if n is None:
        out=next(x for x in tree.nodes if x.type=='OUTPUT_MATERIAL')
        n=tree.nodes.new('ShaderNodeGroup')
        n.name=NAME
        n.label='Vane | pigment and quill'
        n.width=235
        n.location=(out.location.x-330,out.location.y+340)
    else:
        out=next(x for x in tree.nodes if x.type=='OUTPUT_MATERIAL')
    n.node_tree=g
    if tree.nodes.get('Jay markings'): tree.nodes.remove(tree.nodes['Jay markings'])
    _surface(tree,n.outputs['Shader'])
    key=mat.name.lower()
    if 'underplumage' in key:
        style=(0.,.105,.9,.00,.00)
    elif 'contour' in key:
        style=(.88,.13,.90,.045,.033)
    elif 'crest' in key:
        style=(.86,.16,.86,.085,.07)
    else:
        style=(.94,.18,.84,.095,.15)
    for socket,value in zip(('Barbs','Sheen','Roughness','Backlight','Shaft'),style):
        n.inputs[socket].default_value=value
    for socket,value in settings.items(): n.inputs[socket].default_value=value
    return mat


def _surface(tree,shader):
    haze=tree.nodes.get('S5_haze')
    dst=haze if haze else next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
    tree.links.new(shader,dst.inputs[0])


def apply_look2(*,group=None):
    """One pass over the new bird file, including retained wing and tail meshes."""
    g=group or group_from_library()
    for mat in list(bpy.data.materials):
        if mat.name.startswith(('S9_Contours','S9_Wing','S9_Crest','S9_Underplumage','S9_Tail','S9_Fuzz')):
            apply_feather(mat,group=g)
    apply_eyes()
    return g


def _tip_masks():
    import numpy as np
    for ob in bpy.data.objects:
        if not ob.name.startswith(('BIRD_A_','BIRD_B_')) or ob.type!='MESH':continue
        name=ob.name[7:].lower()
        crown=ob.name.startswith('BIRD_A_') and name.startswith(('contours','crest'))
        if not crown:continue
        me=ob.data
        if 'quill' not in me.attributes:continue
        n=len(me.vertices)
        xyz=np.empty(3*n,np.float32)
        me.vertices.foreach_get('co',xyz)
        x,_,z=xyz.reshape(-1,3).T*1000
        uv=np.empty(3*n,np.float32)
        me.attributes['quill'].data.foreach_get('vector',uv)
        off,span,seed=uv.reshape(-1,3).T
        ink=np.zeros((n,3),np.float32)
        # A negative mask designates only the exposed crown of bird A.
        crest=name.startswith('crest')
        tip=np.clip((span-(9. if crest else 1.45))/(9. if crest else 1.83),0,1)
        ink[:,2]=-tip if crest else -tip*np.clip((z-80)/4.5,0,1)
        a=me.attributes.get('S9_bar') or me.attributes.new('S9_bar','FLOAT_VECTOR','POINT')
        a.data.foreach_set('vector',ink.ravel())


def apply_eyes():
    """Leave the real catchlight and blink rig intact. One dark continuous dome."""
    _tip_masks()
    for mat in bpy.data.materials:
        if not mat.name.startswith(('S9_Iris','S9_Cornea','S9_Orbital skin')):continue
        tree=mat.node_tree
        bs=tree.nodes.get('S7_wet_eye') or tree.nodes.new('ShaderNodeBsdfPrincipled')
        bs.name='S7_wet_eye'
        bs.location=(-260,360)
        rim=mat.name.startswith('S9_Orbital')
        bs.inputs['Base Color'].default_value=(.009,.007,.006,1) if rim else (.0048,.0026,.00155,1)
        bs.inputs['Specular IOR Level'].default_value=.125 if rim else .165
        bs.inputs['IOR'].default_value=1.34
        bs.inputs['Roughness'].default_value=.52 if rim else .088
        _surface(tree,bs.outputs[0])


def palette(t,color,seed,orange):
    # The two birds share one shader. Correct only blue plumage and warm bibs,
    # preserving the black mask, pale cheek, eyebrow and cream wing stripe.
    r,green,b=t.split(color)
    cool=t.map(t.op('SUBTRACT',b,r),.014,.092)
    blue=t.mul(cool,t.map(b,.02,.10))
    phase=t.op('SINE',t.mul(seed,17.269))
    shade=t.op('SINE',t.mul(seed,5.693))
    # Vary the violet and blue-grey constituents independently for each vane.
    hue=t.mix(t.mad(phase,.5,.5),(.130,.248,.86),(.183,.326,.775),'Slate pigment')
    deep=t.vec('MULTIPLY',hue,t.mad(b,.87,.017))
    cold=t.mix(blue,color,t.mix(.76,color,deep),'Ultramarine and slate')
    warm=t.map(t.op('SUBTRACT',r,green),.044,.153)
    bib=t.mul(t.map(b,.086,.036),t.map(r,.19,.39))
    buff=t.vec('MULTIPLY',r,(1.07,.523,.166),'Honey buff')
    gold=t.vec('MULTIPLY',t.mad(r,.54,.084),(.88,.305,.005),'Marigold')
    chest=t.mix(bib,buff,gold)
    pigment=t.mix(t.mul(warm,orange),cold,chest,'Golden bib and buff throat')
    return t.vec('MULTIPLY',pigment,t.mad(shade,.072,1)),phase


def apply_fuzz(mat):
    """Single diffuse lobe, no textures, no normal perturbation."""
    from build_materials import Surface
    tree=mat.node_tree
    if tree.nodes.get('S7_down'): return mat
    if tree.nodes.get(NAME): tree.nodes.remove(tree.nodes[NAME])
    t=object.__new__(Surface); t.tree=tree
    pigment=t.node('VertexColor','Down colour');pigment.layer_name='pigment'
    cords=t.node('Attribute','Filaments');cords.attribute_name='quill'
    x,q,seed=t.split(cords.outputs['Vector'])
    c,_=palette(t,pigment.outputs['Color'],seed,.89)
    c=t.vec('MULTIPLY',c,t.map(q,0,1,1,1.17),'Silvered ends')
    down=t.node('BsdfDiffuse','Fuzz')
    down.name='S7_down'
    t.feed(down,'Color',c); t.feed(down,'Roughness',.87)
    _surface(tree,down.outputs[0])
    return mat


def build():
    from build_materials import Surface,place_nodes
    rc.reset('REFUGE | 07 plumage')
    tree=bpy.data.node_groups.new(NAME,'ShaderNodeTree')
    tree.use_fake_user=True
    tree['look2']=1
    tree['revision']=2
    for name,default in [('Barbs',.68),('Sheen',.16),('Roughness',.77),('Backlight',.065),('Shaft',.08),('Orange',.89)]:
        s=tree.interface.new_socket(name=name,in_out='INPUT',socket_type='NodeSocketFloat')
        s.default_value=default
        s.min_value=0.
        s.max_value=1.
    tree.interface.new_socket(name='Shader',in_out='OUTPUT',socket_type='NodeSocketShader')
    inp=tree.nodes.new('NodeGroupInput')
    out=tree.nodes.new('NodeGroupOutput')
    t=object.__new__(Surface)
    t.tree=tree
    barbs,sheen,rough,back,shaft,orange=inp.outputs[:6]
    vertex=t.node('VertexColor','Pigment | both birds')
    vertex.layer_name='pigment'
    color=vertex.outputs['Color']
    texture=t.node('Attribute','Quill | signed mm / length mm / seed')
    texture.attribute_name='quill'
    v=texture.outputs['Vector']
    x,y,seed=t.split(v)
    ax=t.op('ABSOLUTE',x)
    # Filter the finest marks by distance. Quill coordinates are rest data,
    # so lines travel with articulation, wing unfurling and contour fluff.
    distance=t.node('CameraData','Distance to lens').outputs['View Distance']
    strength=t.mul(barbs,t.map(distance,.56,1.48,1,.13))
    # Bilateral chevrons following the rachis. Continuous, shallow, curved
    # and broken into little bundles by one low-octave texture.
    sweep=t.mad(ax,.052,.80)
    offset=t.op('SUBTRACT',y,t.mul(ax,sweep))
    direction=t.add(seed,offset)
    phase=t.mul(direction,9.34)
    bundles=t.noise(1.72,1,'Bundle variation',v)
    wave=t.op('SINE',t.mad(bundles,3.85,phase),label='Outward sweep')
    detail=t.mad(wave,.31,t.mad(bundles,.77,-.385))
    spine=t.map(ax,.144,.024,label='Rachis')
    raised=t.mad(shaft,spine,t.mul(strength,detail))
    scale=t.mad(raised,.313,1)
    pigment,jitter=palette(t,color,seed,orange)
    # Reuse the stamped outline of the flight tract. Bend and fragment
    # each stripe independently along a vane using its immutable quill.
    mark=t.node('Attribute','Flight / tail barring')
    mark.attribute_name='S9_bar'
    line,weight,chalk=t.split(mark.outputs['Vector'])
    wav=t.mad(jitter,.51,t.mad(ax,.21,t.mad(line,1.14,t.mul(bundles,1.08))))
    fleck=t.map(t.op('SINE',wav),.605,.942)
    bars=t.mul(weight,t.mul(fleck,t.map(bundles,.295,.675,.29,.88)))
    flight=t.map(shaft,.075,.13)
    margin=t.mul(flight,t.mul(t.map(ax,2.28,3.15),t.map(y,4,11)))
    # Only blue wing and tail flags receive brighter, more saturated slate.
    cr,cg,cb=t.split(pigment)
    flight_blue=t.mul(flight,t.map(t.op('SUBTRACT',cb,cr),.01,.076))
    pigment=t.mix(flight_blue,pigment,t.vec('MULTIPLY',pigment,(1.03,1.24,1.56)))
    pigment=t.vec('MULTIPLY',pigment,t.map(chalk,-1,0,1.24,1.),'Sunlit crown tips')
    pigment=t.mix(chalk,pigment,(.94,.795,.544),'Cream coverts')
    dark=t.mad(margin,.19,bars,clamp=True)
    pigment=t.vec('MULTIPLY',pigment,t.mad(dark,-1.,1.),'Broken melanin bars')
    tint=t.vec('MULTIPLY',pigment,scale,'Directional fibres')
    # Soft, pigment-tinted velvet lobe and a small amount of light travelling
    # through the vane. No transparency, glossy coat, SSS or displacement.
    bump=t.node('Bump','Barb relief | 34 microns')
    t.feed(bump,'Strength',.30)
    t.feed(bump,'Distance',.000034)
    t.feed(bump,'Height',raised)
    bs=t.node('BsdfPrincipled','Dry feather | soft diffuse')
    bs.width=225
    for key,value in [('Base Color',tint),('Metallic',0.),('Roughness',rough),('Diffuse Roughness',.67),
                      ('Sheen Weight',sheen),('Sheen Roughness',.77),('Sheen Tint',pigment),
                      ('Specular IOR Level',.05),('IOR',1.39),('Normal',bump.outputs[0])]:
        t.feed(bs,key,value)
    trans=t.node('BsdfTranslucent','Rim through vane')
    t.feed(trans,'Color',tint)
    mix=t.node('MixShader','Thin edge transmission')
    t.feed(mix,0,t.mul(back,t.map(ax,.02,1.5,.34,1.1)))
    t.feed(mix,1,bs.outputs[0])
    t.feed(mix,2,trans.outputs[0])
    t.feed(out,0,mix.outputs[0])
    place_nodes(tree)
    assert all(l.is_valid for l in tree.links)
    assert len([n for n in tree.nodes if n.type=='TEX_NOISE'])==1
    bpy.context.preferences.filepaths.save_version=0
    lib=HERE/'tests'/'feather2_candidate.blend' if '--stage' in sys.argv else LIB
    temp=lib.with_name("S7_look2_tmp.blend")
    bpy.data.libraries.write(str(temp),{tree},fake_user=True,compress=True)
    os.replace(temp,lib)
    print("S7 feather",lib,len(tree.nodes),"nodes")


if __name__=='__main__':
    build()
