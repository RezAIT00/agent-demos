"""Practical lights that follow one value (0-1), the custom property `night` on the object <cc>_NIGHT (world/assemble.py sets it).
  import a4night as N
  N.setup('in', cols['MAIN'])                          the control object
  v = N.val(g, 'in')                                   scalar socket for an a2lib material: 0 by day, 1 at night
  N.emit('in_bulb','in',(1,.55,.2),30.,day=.02)        emissive material, strength 30 at night and 0.6 by day
  N.lamp('in_l0','in',(x,y,z),(1,.6,.3),400.,.3,coll)  point light, watts at night
"""
import bpy, a2lib as A
def setup(cc, coll):
    o = bpy.data.objects.get(cc+'_NIGHT') or bpy.data.objects.new(cc+'_NIGHT', None)
    if o.name not in coll.objects: coll.objects.link(o)
    o['night'] = 0.0; o.id_properties_ui('night').update(min=0., max=1.); o.empty_display_size = 5; return o
def _drive(owner, path, cc, expr='n'):
    d = owner.driver_add(path).driver; d.type = 'SCRIPTED'; v = d.variables.new(); v.name = 'n'; t = v.targets[0]; t.id = bpy.data.objects[cc+'_NIGHT']; t.data_path = '["night"]'; d.expression = expr
def val(g, cc):
    nd = g.n('ShaderNodeValue'); nd.name = 'NIGHT'; _drive(nd.outputs[0], 'default_value', cc); return A.S(g, nd.outputs[0])
def emit(name, cc, col, strength, day=.02, vary=0.):
    g = A.mat(name); s = val(g, cc)*(1.-day)+day
    if vary: s = s*g.map(g.rand(), 0, 1, 1-vary, 1+vary)
    return g.out(g.shader('Emission', Color=(*col, 1), Strength=s*strength))
def lamp(name, cc, loc, col, watts, radius, coll, day=.0, spot=None):
    l = bpy.data.lights.new(name, 'SPOT' if spot else 'POINT'); l.color = col; l.shadow_soft_size = radius; _drive(l, 'energy', cc, f'{watts}*({day}+{1-day}*n)')
    o = bpy.data.objects.new(name, l); coll.objects.link(o); o.location = loc
    if spot:
        from mathutils import Vector
        l.spot_size, l.spot_blend = spot[1], .6; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(spot[0])-Vector(loc)).to_track_quat('-Z', 'Y')
    return o
