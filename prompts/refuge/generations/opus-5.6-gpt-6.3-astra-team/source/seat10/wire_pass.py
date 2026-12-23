"""Cycles occlusion and antialiasing, then depth-aware ink from the same sampled rays.
The Raw PNG channels carry pixel-space mesh coverage, log camera depth and a material tag.
"""
import sys,os,bpy,subprocess,json,math
from pathlib import Path
HERE=Path(__file__).resolve().parent

def family(name):
    n=name.lower()
    if n.startswith('m_soil'):return 10
    if n.startswith('s9_hose'):return 3
    if n.startswith(('s9_grass','s9_eiderdown','s9_twig','s9_straw')):return 11
    if n.startswith(('s9_cornea','s9_iris','s9_lids','s9_bill','s9_nostrils','s9_orbital')):return 8
    if n.startswith('s9_sky fleck'):return 9
    if n.startswith(('s9_tail','s9_wing','s9_crest','s9_underplumage','s9_contours')):return 6
    if n.startswith('s8_'):
        return 5 if any(k in n for k in ('sedge','fern','grass','plant','leaf','frond','litter','osier','shrub','bracken')) else 10
    if n.startswith(('s9','bird','s3_')) and not any(k in n for k in ('nest','tuft','bark','straw','grass','fibre','fiber','twig','moss','hay','weave','reed','down_tuft')):
        if any(k in n for k in ('breast','belly','chest','peach','buff','apricot','orange','warm','rust','belly')):return 7
        if any(k in n for k in ('leg','foot','claw','feet','beak','eye','ink','dark','iris','pupil','black')):return 8
        if any(k in n for k in ('white','ivory','cream','cheek','brow','pale')):return 9
        return 6
    if 'yellow' in n or 'gold' in n or 'amber' in n:return 2
    if any(k in n for k in ('orange','copper','rust','hose_red')):return 3
    if any(k in n for k in ('moss','spore','stalk')):return 4
    if any(k in n for k in ('leaf','leaves','spray','foliage','fern','grass','frond','plant','cover')):return 5
    if n.startswith(('s8','gnd','ground')):return 10
    if any(k in n for k in ('tuft','nest','straw','reed','twig','fiber','fibre','weave','hay')):return 11
    if 'decal' in n or 'stamp' in n:return 12
    return 1

def encode(m,code):
    m.use_nodes=True
    nt=m.node_tree
    nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial')
    em=nt.nodes.new('ShaderNodeEmission')
    rgb=nt.nodes.new('ShaderNodeCombineXYZ')
    wire=nt.nodes.new('ShaderNodeWireframe')
    wire.use_pixel_size=True
    wire.inputs[0].default_value=.77 if code not in (4,5,10,11) else .59
    cam=nt.nodes.new('ShaderNodeCameraData')
    add=nt.nodes.new('ShaderNodeMath')
    add.operation='ADD'
    add.inputs[1].default_value=.05
    log=nt.nodes.new('ShaderNodeMath')
    log.operation='LOGARITHM'
    log.inputs[1].default_value=2
    md=nt.nodes.new('ShaderNodeMath')
    md.operation='MULTIPLY_ADD'
    md.inputs[1].default_value=1/15.
    md.inputs[2].default_value=5/15.
    nt.links.new(cam.outputs['View Z Depth'],add.inputs[0])
    nt.links.new(add.outputs[0],log.inputs[0])
    nt.links.new(log.outputs[0],md.inputs[0])
    nt.links.new(wire.outputs[0],rgb.inputs[0])
    nt.links.new(md.outputs[0],rgb.inputs[1])
    # Put sky, ground, leaves and neutral surfaces next to one another in the tag channel.
    # Antialiasing a grass edge against sky must never cross an orange or blue tag.
    rgb.inputs[2].default_value=[0,10,5,1,4,12,11,2,3,8,9,6,7].index(code)/15.
    if m.name.lower().startswith(('s9_contours','s9_underplumage')):
        # Both real bird skins share one material. Follow the authored point pigment,
        # including mask, brow, cheek and bib on the deformed body and individual vanes.
        attr=nt.nodes.new('ShaderNodeAttribute')
        attr.attribute_name='pigment'
        sep=nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(attr.outputs['Color'],sep.inputs[0])
        r,g,b=sep.outputs
        def calc(op,x,y):
            node=nt.nodes.new('ShaderNodeMath')
            node.operation=op
            for i,v in enumerate((x,y)):
                if isinstance(v,(int,float)):node.inputs[i].default_value=v
                else:nt.links.new(v,node.inputs[i])
            return node.outputs[0]
        orange=calc('GREATER_THAN',r,calc('MAXIMUM',.115,calc('MULTIPLY',b,1.52)))
        white=calc('GREATER_THAN',calc('MINIMUM',r,b),.40)
        dark=calc('LESS_THAN',calc('MAXIMUM',r,b),.036)
        tint=calc('ADD',11,calc('MULTIPLY',orange,calc('SUBTRACT',1,white)))
        tint=calc('SUBTRACT',calc('SUBTRACT',tint,white),calc('MULTIPLY',dark,2.))
        nt.links.new(calc('MULTIPLY',tint,1/15.),rgb.inputs[2])
    nt.links.new(rgb.outputs[0],em.inputs[0])
    nt.links.new(em.outputs[0],out.inputs[0])

def prepare(s,opt):
    # Remove both surface haze and the beauty compositor for this and all later frames.
    sys.path.append(str(HERE.parent/'seat05'))
    import light
    s.render.use_compositing=False
    s.compositing_node_group=None
    light.strip_haze()
    s.camera.data.dof.use_dof=False
    s.render.use_motion_blur=False
    s.render.image_settings.color_depth='16'
    s.render.image_settings.compression=0
    s.render.dither_intensity=0
    s.view_settings.look='None'
    s.view_settings.view_transform='Raw'
    s.view_settings.exposure=0
    s.view_settings.gamma=1
    s.view_settings.use_curve_mapping=False
    c=s.cycles
    c.max_bounces=0
    c.use_light_tree=False
    c.use_adaptive_sampling=False
    c.use_denoising=False
    c.pixel_filter_type='BOX'
    world=bpy.data.worlds.new('S10_dark')
    world.use_nodes=True
    bg=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs[0].default_value=(0,1,0,1)
    bg.inputs[1].default_value=1
    s.world=world
    names={}
    for m in list(bpy.data.materials):
        if m.library:continue
        code=family(m.name)
        names.setdefault(code,[]).append(m.name)
        if m.node_tree and m.node_tree.animation_data: m.node_tree.animation_data_clear()
        encode(m,code)
    fallback=bpy.data.materials.new('S10_unassigned')
    encode(fallback,1)
    # Beauty-only strands would obscure the underlying evaluated mesh in the wipe.
    detail=('BIRD_A_fuzz','BIRD_B_fuzz','NEST_fine')
    omit={o for o in bpy.data.objects if o.name.startswith(detail)}
    for collection in bpy.data.collections:
        if collection.name.startswith(detail):omit.update(collection.all_objects)
    for obj in list(omit):omit.update(obj.children_recursive)
    print('S10 WIRE HIDDEN',sorted(o.name for o in omit),flush=True)
    for o in bpy.data.objects:
        if o in omit or o.type=='LIGHT' or o.name.startswith(('MIST_','SKY_')) or o.get('refuge_nowire'):
            o.visible_camera=False
            o.hide_render=True
            if o.animation_data:
                for driver in o.animation_data.drivers:
                    if driver.data_path in ['hide_render','visible_camera']: driver.mute=True
        elif o.type in {'MESH','CURVE','FONT','CURVES','SURFACE'} and hasattr(o.data,'materials') and not o.data.materials and not o.data.library:
            o.data.materials.append(fallback)
    print('S10 WIRE MATERIALS',names,flush=True)
    return Worker(opt.python,omit)

class Worker:
    def __init__(self,exe,omit):
        self.omit=omit
        env=os.environ.copy()
        for key in ('PYTHONHOME','PYTHONPATH'):env.pop(key,None)
        env['PYTHONDONTWRITEBYTECODE']='1'
        self.p=subprocess.Popen([exe,'-u',str(HERE/'ink.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,env=env)
    def hide_details(self):
        for obj in self.omit:
            if obj.visible_camera:obj.visible_camera=False
            if not obj.hide_render:obj.hide_render=True
    def finish_frame(self,src,dst,f):
        self.p.stdin.write(json.dumps([str(src),str(dst),f])+'\n')
        self.p.stdin.flush()
        ans=self.p.stdout.readline().strip()
        if ans!='ok': raise RuntimeError('Wire processing failed '+ans)
    def close(self):
        self.p.stdin.close()
        if self.p.wait(timeout=10): raise RuntimeError('Wire worker failed')
