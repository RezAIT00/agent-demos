"""Blender entry point, in a GPU turn on master/master.blend. Use launch.py for chunks.
-- --pass beauty|wire|both --start 1 --end 720 --resolution 1920x1080 --samples 32
One pass renders its requested range. With 'both' automatically omit hidden passes.
"""
import os, sys, ctypes, time
if sys.platform=='win32':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode=True
import bpy,argparse,json,struct
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
sys.path[:0]=[str(HERE),str(ROOT/'common'),str(ROOT/'seat05')]
import refuge_common as rc

def args():
    p=argparse.ArgumentParser()
    p.add_argument('--pass',dest='kind',choices=['beauty','wire','both'],required=True)
    p.add_argument('--start',type=int,default=1)
    p.add_argument('--end',type=int,default=720)
    p.add_argument('--step',type=int,default=1)
    p.add_argument('--frames',help='explicit comma-separated frames')
    p.add_argument('--resolution',default='1920x1080')
    p.add_argument('--samples',type=int)
    p.add_argument('--threshold',type=float,help='Override the adaptive noise threshold for a controlled comparison')
    p.add_argument('--wire-samples',type=int,default=8)
    p.add_argument('--preview',action='store_true')
    p.add_argument('--no-preview-mb',action='store_true')
    p.add_argument('--animated-seed',action='store_true')
    p.add_argument('--bloom',type=float,help='Beauty strength, zero disables it')
    p.add_argument('--plain-water',action='store_true',help='Disable opening highlight clamp')
    p.add_argument('--compare-seeds',action='store_true')
    p.add_argument('--seconds',type=float,default=550)
    p.add_argument('--jobs',type=Path,help='JSON list of [pass,frame]')
    p.add_argument('--data-dir',type=Path)
    p.add_argument('--export',type=Path)
    p.add_argument('--stop-file',type=Path)
    p.add_argument('--stop-epoch',type=float)
    p.add_argument('--force',action='store_true')
    p.add_argument('--python',default=os.environ.get('REFUGE_PYTHON',r'{{PYTHON}}'))
    return p.parse_args(sys.argv[sys.argv.index('--')+1:])

def good(path,w,h):
    try:
        with open(path,'rb') as f:
            head=f.read(24)
            f.seek(-12,2)
            return head[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',head[16:24])==(w,h) and f.read(8)[4:]==b'IEND'
    except (OSError,struct.error): return False

def configure(s,opt,w,h):
    rc.use_gpu()
    devices=[d.name for d in bpy.context.preferences.addons['cycles'].preferences.devices if d.use and d.type=='OPTIX']
    if not devices: raise RuntimeError('No OptiX GPU enabled')
    r=s.render
    r.engine='CYCLES'
    r.use_persistent_data=True
    r.resolution_x=w
    r.resolution_y=h
    r.resolution_percentage=100
    r.fps=24
    r.fps_base=1
    r.use_border=False
    r.use_crop_to_border=False
    r.use_motion_blur=not (opt.preview and opt.no_preview_mb)
    r.motion_blur_shutter=.42
    r.motion_blur_position='CENTER'
    r.image_settings.file_format='PNG'
    r.image_settings.color_mode='RGB'
    r.image_settings.color_depth='8'
    r.image_settings.compression=12
    r.use_compositing=False
    r.use_sequencer=False
    r.use_overwrite=True
    r.use_placeholder=False
    r.use_file_extension=True
    r.film_transparent=False
    s.camera=bpy.data.objects['CAM_main']
    s.camera.data.dof.use_dof=True
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    c=s.cycles
    c.device='GPU'
    c.use_denoising=True
    c.denoiser='OPTIX'
    c.denoising_use_gpu=True
    c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.use_adaptive_sampling=True
    c.adaptive_min_samples=4 if not opt.preview else 2
    c.adaptive_threshold=opt.threshold if opt.threshold is not None else (.05 if not opt.preview else .085)
    print('S10 adaptive threshold',c.adaptive_threshold,flush=True)
    c.seed=42
    c.use_animated_seed=opt.animated_seed
    c.max_bounces=4
    c.diffuse_bounces=1
    c.glossy_bounces=2
    c.transmission_bounces=4
    c.transparent_max_bounces=4
    c.use_light_tree=True
    c.caustics_reflective=False
    c.caustics_refractive=False
    c.sample_clamp_indirect=4.
    print('S10 GPU',devices,'OPTIX',c.denoising_use_gpu,'size',w,h,'motion blur',r.use_motion_blur,'camera',s.camera.name,flush=True)

def final_samples(f):
    return 64 if f<=108 else 32 if f<=485 else 48

def beauty_pass(s,opt):
    from light import bloom
    strength=opt.bloom if opt.bloom is not None else (0 if opt.preview or opt.compare_seeds else .105)
    if strength:
        bloom(s,strength=strength)
    s.render.use_compositing=bool(strength)
    print('S10 BEAUTY bloom',strength,'seed',s.cycles.seed,flush=True)

def render():
    started=time.monotonic()
    opt=args()
    if opt.data_dir: opt.data_dir=opt.data_dir.resolve()
    w,h=map(int,opt.resolution.lower().split('x'))
    if w*9!=h*16: raise ValueError('Expected 16:9')
    if (w,h)!=(1920,1080) and not opt.data_dir: opt.preview=True
    s=bpy.context.scene
    # Each production lock keeps its own copy of the grade helper.
    folder=Path(bpy.data.filepath).parent
    if (folder/'light.py').is_file():sys.path.insert(0,str(folder))
    configure(s,opt,w,h)
    if opt.export:
        from extract import extract
        extract(opt.export)
    ctrl=bpy.data.objects['CTRL']
    wipe=next(f for f in rc._fcurves(ctrl) if f.data_path=='["wipe"]')
    frames=[int(f) for f in opt.frames.split(',')] if opt.frames else list(range(opt.start,opt.end+1,opt.step))
    if opt.jobs:
        items=json.loads(opt.jobs.read_text())
    else:
        items=[]
        if opt.kind in ('beauty','both'):
            items.extend(('beauty',f) for f in frames if opt.kind!='both' or wipe.evaluate(f)<.999999)
        if opt.kind in ('wire','both'):
            items.extend(('wire',f) for f in frames if opt.kind!='both' or 56<=f<=109 or 260<=f<=367 or 486<=f<=555)
    if opt.compare_seeds:
        items=[(seed,f) for seed in ('fixed','animated') for f in [*range(230,242),*range(600,612)]]
        items.extend([('quality48',600),('quality64',600),('quality48',608),('quality64',608)])
        items.extend(('wire',f) for f in (85,300,345,520))
    if any(not kind.endswith('wire') for kind,_ in items):beauty_pass(s,opt)
    worker=None
    done=0
    try:
        for kind,f in items:
            if not 1<=f<=720: raise ValueError('Frame out of range')
            wire=kind.endswith('wire')
            seam=kind.startswith('seam_')
            folder=(opt.data_dir/kind) if opt.data_dir else ROOT/'frames'/(('preview_' if opt.preview else '')+kind)
            if seam:
                if f!=108 or opt.preview:raise ValueError('Unexpected seam frame')
                folder=Path(bpy.data.filepath).parent/'seam'/kind[5:]
            folder.mkdir(parents=True,exist_ok=True)
            path=folder/('%04d.png'%f)
            if not opt.force and good(path,w,h): continue
            if (opt.stop_file and opt.stop_file.exists()) or (opt.stop_epoch and time.time()>=opt.stop_epoch):
                print('S10 STOP before',kind,f,flush=True)
                break
            if done and time.monotonic()-started>opt.seconds:
                print('S10 YIELD resumable at',kind,f,flush=True)
                break
            ta=time.monotonic()
            if wire and worker is None:
                import wire_pass
                worker=wire_pass.prepare(s,opt)
            if worker and not wire: raise RuntimeError('Jobs must put wire after beauty')
            s.frame_set(f)
            if wire:worker.hide_details()
            tb=time.monotonic()
            ns=(opt.samples if opt.kind=='wire' and opt.samples else opt.wire_samples) if wire else opt.samples or (12 if opt.preview else final_samples(f))
            if opt.compare_seeds and not wire: ns=int(kind[7:]) if kind.startswith('quality') else 32
            if seam:ns=8 if wire else 64
            water=f<=108 and not (wire or opt.preview or opt.plain_water or opt.compare_seeds)
            s.cycles.sample_clamp_indirect=2. if water else 4.
            s.cycles.sample_clamp_direct=10. if water else 0.
            s.cycles.samples=ns
            s.cycles.use_animated_seed=(kind=='animated' if opt.compare_seeds else opt.animated_seed) and not wire
            temp=folder/('.%04d.%d.partial.png'%(f,os.getpid()))
            raw=temp.with_suffix('.raw.png') if wire else temp
            s.render.filepath=str(raw)
            bpy.ops.render.render(write_still=True)
            if wire:
                worker.finish_frame(raw,temp,f)
                raw.unlink(missing_ok=True)
            if not good(temp,w,h): raise IOError('Incomplete image '+str(temp))
            os.replace(temp,path)
            tc=time.monotonic()
            done+=1
            print('S10 FRAME',json.dumps(dict(kind=kind,f=f,samples=ns,clamp=water,bloom=s.render.use_compositing,update=round(tb-ta,4),seconds=round(tc-ta,4),elapsed=round(tc-started,3),path=str(path))),flush=True)
    finally:
        if worker: worker.close()
    print('S10 DONE',done,'frames in',round(time.monotonic()-started,2),flush=True)
if __name__=='__main__': render()
