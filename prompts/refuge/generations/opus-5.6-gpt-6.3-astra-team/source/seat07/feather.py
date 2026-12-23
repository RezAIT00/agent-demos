"""REFUGE / seat 07. Import apply_feather in seat 09's build, before grading.
Run headless as a script to regenerate out/feather.blend. No scene deps.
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
LIB=HERE/'out'/'feather.blend'


def group_from_library(path=LIB):
    g=bpy.data.node_groups.get(NAME)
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
    tree.links.new(n.outputs['Shader'],out.inputs['Surface'])
    key=mat.name.lower()
    if 'underplumage' in key:
        style=(0.,.085,.81,.00,.00)
    elif 'contour' in key:
        style=(.72,.14,.79,.043,.045)
    elif 'crest' in key:
        style=(.76,.156,.73,.105,.07)
    else:
        style=(.88,.18,.73,.100,.15)
    for socket,value in zip(('Barbs','Sheen','Roughness','Backlight','Shaft'),style):
        n.inputs[socket].default_value=value
    for socket,value in settings.items(): n.inputs[socket].default_value=value
    return mat


def build():
    from build_materials import Surface,place_nodes
    rc.reset('REFUGE | 07 plumage')
    tree=bpy.data.node_groups.new(NAME,'ShaderNodeTree')
    tree.use_fake_user=True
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
    scale=t.mad(raised,.288,1)
    # Protect cobalt, slate, both cheek patches and the second bird's buff.
    # Mix to a more orange low-blue body pigment only in the warm red bib.
    r,green,blue=t.split(color)
    red=t.map(t.op('SUBTRACT',r,green),.213,.355)
    warm=t.mul(red,t.map(blue,.125,.025),label='Firethroat bib')
    gain=t.mad(r,.62,.070)
    pumpkin=t.vec('MULTIPLY',gain,(.77,.208,.0018),'Tangerine')
    pigment=t.mix(t.mul(warm,orange),color,pumpkin,'Preserve buff and white')
    tint=t.vec('MULTIPLY',pigment,scale,'Directional fibres')
    # Soft, pigment-tinted velvet lobe and a small amount of light travelling
    # through the vane. No transparency, glossy coat, SSS or displacement.
    bump=t.node('Bump','Barb relief | 34 microns')
    t.feed(bump,'Strength',.30)
    t.feed(bump,'Distance',.000034)
    t.feed(bump,'Height',raised)
    bs=t.node('BsdfPrincipled','Dry feather | soft diffuse')
    bs.width=225
    for key,value in [('Base Color',tint),('Metallic',0.),('Roughness',rough),('Diffuse Roughness',.51),
                      ('Sheen Weight',sheen),('Sheen Roughness',.69),('Sheen Tint',pigment),
                      ('Specular IOR Level',.106),('IOR',1.39),('Normal',bump.outputs[0])]:
        t.feed(bs,key,value)
    trans=t.node('BsdfTranslucent','Rim through vane')
    t.feed(trans,'Color',tint)
    mix=t.node('MixShader','Thin edge transmission')
    t.feed(mix,0,back)
    t.feed(mix,1,bs.outputs[0])
    t.feed(mix,2,trans.outputs[0])
    t.feed(out,0,mix.outputs[0])
    place_nodes(tree)
    assert all(l.is_valid for l in tree.links)
    assert len([n for n in tree.nodes if n.type=='TEX_NOISE'])==1
    bpy.context.preferences.filepaths.save_version=0
    lib=HERE/'tests'/'feather_candidate.blend' if '--stage' in sys.argv else LIB
    temp=lib.with_name("S7_feather_tmp.blend")
    bpy.data.libraries.write(str(temp),{tree},fake_user=True,compress=True)
    os.replace(temp,lib)
    print("S7 feather",lib,len(tree.nodes),"nodes")


if __name__=='__main__':
    build()
