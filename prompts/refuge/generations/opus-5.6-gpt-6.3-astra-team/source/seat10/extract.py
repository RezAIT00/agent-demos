"""In the actual shot, sample CTRL.wipe and project HOSE_main.PULL_POINT."""
import os, sys, ctypes, time
if sys.platform == "win32":
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode=True
import bpy,json
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'common'))
import refuge_common as rc

def extract(dst):
    s=bpy.context.scene
    ctrl=bpy.data.objects['CTRL']
    fc=next(c for c in rc._fcurves(ctrl) if c.data_path=='["wipe"]')
    data={'wipe':[float(fc.evaluate(f)) for f in range(1,721)],'pull':{},'master':bpy.data.filepath,'camera':s.camera.name}
    ob=bpy.data.objects['HOSE_main']
    i=ob.vertex_groups['PULL_POINT'].index
    inds=[v.index for v in ob.data.vertices if any(g.group==i and g.weight>.5 for g in v.groups)]
    if len(inds)!=1: raise RuntimeError('Expected exactly one PULL_POINT, got '+str(len(inds)))
    v=inds[0]
    data['index']=v
    for f in range(56,110):
        s.frame_set(f)
        dg=bpy.context.evaluated_depsgraph_get()
        ev=ob.evaluated_get(dg)
        cam=s.camera.evaluated_get(dg)
        world=ev.matrix_world@ev.data.vertices[v].co
        basis=ev.matrix_world@ob.data.shape_keys.key_blocks[0].data[v].co
        def proj(p):
            r=world_to_camera_view(s,cam,p)
            return [r.x,1-r.y,r.z]
        item={'p':proj(world),'base':proj(basis),'mm':(world-basis).length*1000,'world':list(world)}
        data['pull'][str(f)]=item
        if f in [62,74,80,81,82,83,84,85,86,92,104]:
            print('PULL f%d u=%.4f v=%.4f wipe=%.4f inside wire by %.1f px, moved %.2f mm'%(f,*item['p'][:2],data['wipe'][f-1],1920*(data['wipe'][f-1]-item['p'][0]),item['mm']),flush=True)
    dst.parent.mkdir(parents=True,exist_ok=True)
    tmp=dst.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,indent=1))
    os.replace(tmp,dst)
    print('CAPTION DATA',dst,flush=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    extract(Path(args[0]) if args else here/'out'/'scene.json')
    print('MATERIALS',sorted(m.name for m in bpy.data.materials))
    print('IMAGES',[(m.name,m.filepath) for m in bpy.data.images if m.filepath and not m.packed_file][:18])
    print('wire exclusion',[(o.name,o.hide_render) for o in bpy.data.objects if o.get('refuge_nowire')][:10])
