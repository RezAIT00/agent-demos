"""Builds the wet house library once: lib_houses.blend (collections IO_h_<name>, IO_v_<name>, IO_f_<name>). CPU only."""
import os, sys, ctypes
ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
import bpy
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.path.insert(0, os.path.join(H, '..', '..', 'shared'))
import ramgate; ramgate.enter(heavy=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
import houses_kit as K
K.build(dict(scene=bpy.context.scene, project=r'{{EARLIER_FILM_1}}'))
def wet(m, w_lo, w_hi, dark, rough):
    """rain film: darker stone, a thin coat that is thicker where noise and upward faces collect water"""
    nt = m.node_tree; bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]; L = nt.links
    bc = bs.inputs['Base Color']
    if bc.links:
        h = nt.nodes.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = dark; h.inputs['Saturation'].default_value = 1.12; L.new(bc.links[0].from_socket, h.inputs['Color']); L.new(h.outputs[0], bc)
    tc = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .9; no.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], no.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs[1].default_value = .35; mr.inputs[2].default_value = .65; mr.inputs[3].default_value = w_lo; mr.inputs[4].default_value = w_hi; L.new(no.outputs[0], mr.inputs[0])
    L.new(mr.outputs[0], bs.inputs['Coat Weight']); bs.inputs['Coat Roughness'].default_value = rough; bs.inputs['Coat IOR'].default_value = 1.38
for n, a in dict(slate=(.35, 1., .62, .13), stone=(.1, .7, .75, .2), block=(.2, .8, .72, .16), brick=(.1, .6, .75, .2), timber=(.1, .5, .8, .25), plank=(.1, .6, .75, .22), deck=(.2, .7, .75, .2), plaster=(0, .3, .9, .3)).items(): wet(bpy.data.materials[f'houses_{n}_mat'], *a)
for c in list(bpy.data.collections):
    if c.name[:9] in ('houses_h_', 'houses_v_', 'houses_f_'): c.name = 'IO_' + c.name[7:]
for db, pre in ((bpy.data.objects, 'IO_ob_'), (bpy.data.meshes, 'IO_me_'), (bpy.data.materials, 'IO_mt_'), (bpy.data.node_groups, 'IO_ng_'), (bpy.data.images, 'IO_im_')):
    for x in db:
        if x.name.startswith('houses_'): x.name = pre + x.name[7:]
for c in bpy.data.collections:
    if c.name.startswith('IO_'): c.use_fake_user = True
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, 'lib_houses.blend'), compress=True)
print('LIB OK', len([c for c in bpy.data.collections if c.name.startswith('IO_')]))
