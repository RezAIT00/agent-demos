"""Assemble the single take into an atomic MP4 and 12-frame contact sheet.
python seat10/make_film.py --lock v1 --name refuge_v1 --max-gap 1
python seat10/make_film.py --lock wide --macro-lock macroA2 --bird-lock birds --bird-start 510 --strict-final
The CLI queues itself. A caller that already owns a queue turn may call assemble().
"""
import os,sys,json,time,subprocess,argparse,shutil
from pathlib import Path
sys.dont_write_bytecode=True
from launch import HERE,ROOT,TURN,valid
from composite import Data,frame_path,load_frame,save_rgb,cv2,np
FINAL=ROOT/'final'
STILLS=[1,32,85,181,237,300,348,380,526,563,623,712]
def resolve(data,macro=None,strict=False,bird=None,bird_start=510):
    # The wipe decides which images exist. Both sides always come from the same integer frame.
    found={}
    for f in range(1,721):
        model=macro if macro and f<=108 else bird if bird and f>=bird_start else data
        fraction=model.wipe[f-1]
        if strict and bird and 486<=f<=509 and abs(data.wipe[f-1]-bird.wipe[f-1])>1.e-6:
            raise RuntimeError('Wide and bird releases disagree on wipe at frame %d'%f)
        use={}
        for kind,needed in [('beauty',fraction<.999999),('wire',fraction>.000001)]:
            if not needed:continue
            for prev in ([False] if strict else [False,True]):
                p=frame_path(kind,f,prev)
                if valid(p,(1920,1080)) or (prev and valid(p,(960,540))):
                    use[kind]=p
                    break
            if kind not in use:break
        else: found[f]=(model,use)
    return found

def plan(data,macro=None,strict=False,maxgap=720,alternate=False,bird=None,bird_start=510):
    found=resolve(data,macro,strict,bird,bird_start)
    if alternate:found={k:v for k,v in found.items() if k%2}
    if not found: raise RuntimeError('No complete source frames')
    if strict:maxgap=0
    records=[]
    for f in range(1,721):
        use=f if f in found else min(found,key=lambda n:(abs(n-f),n))
        if abs(use-f)>maxgap:raise RuntimeError('Source gap at %d, nearest is %d'%(f,use))
        model,paths=found[use]
        # C owns the entire bird wire interval, while the last visible B beauty is f509.
        pass_locks={k:('preview' if 'preview_' in v.parent.name else bird.d.name if bird and k=='wire' and use>=486 else model.d.name) for k,v in paths.items()}
        records.append(dict(f=f,source=use,paths={k:str(v.relative_to(ROOT)) for k,v in paths.items()},lock=model.d.name,pass_locks=pass_locks))
    return found,records

def contact(images):
    x,y=480,270
    out=np.empty((y*3,x*4,3),dtype=np.uint8)
    for i,f in enumerate(STILLS):
        a,b=(i%4)*x,(i//4)*y
        out[b:b+y,a:a+x]=cv2.resize(images[f],(x,y),interpolation=cv2.INTER_AREA)
    return out

def assemble(lock='v1',name='refuge_v1',macro_lock=None,strict_final=False,max_gap=720,crf=None,preset=None,alternate=False,bird_lock=None,bird_start=510,tail_lock=None,candidate=False,preplanned=None,stage_dir=None,sheet_name='contact_sheet.jpg',cached=None):
    assert Path(name).name==name and name.replace('-','').replace('_','').isalnum()
    t=time.monotonic()
    target_dir=stage_dir if stage_dir else HERE/'out'/'candidate' if candidate else FINAL
    target_dir.mkdir(parents=True,exist_ok=True)
    reports=target_dir if candidate or stage_dir else HERE/'out'
    if preplanned is None:
        data=Data(lock)
        macro=Data(macro_lock) if macro_lock else None
        bird=Data(bird_lock) if bird_lock else None
        found,records=plan(data,macro,strict_final,max_gap,alternate,bird,bird_start)
    else:
        if not strict_final or not stage_dir or tail_lock or alternate:raise ValueError('Strict staged cut only')
        found,records=preplanned
        if len(found)!=720 or len(records)!=720 or any(r['f']!=i or r['source']!=i for i,r in enumerate(records,1)):
            raise ValueError('Staged cut must have 720 distinct sources')
    if tail_lock:
        tail=Data(tail_lock)
        if not bird or bird.wipe[693:]!=tail.wipe[693:]:raise ValueError('C and C2 ending control mismatch')
        for rec in records[693:]:
            f=rec['f']
            if rec['source']!=f or set(found[f][1])!={'beauty'}:raise ValueError('The ending must be a complete beauty pass')
            found[f]=(tail,found[f][1])
            rec.update(lock=tail_lock,pass_locks={'beauty':tail_lock})
    src=HERE/'out/mix.wav'
    if not src.exists():raise FileNotFoundError(src)
    target=target_dir/(name+'.mp4')
    temp=target_dir/('.'+name+'.working.mp4')
    sheet=target_dir/('.'+name+'.sheet.jpg')
    log=reports/(name+'_ffmpeg.log')
    diag=reports/(name+'_frames.json')
    preset=preset or ('medium' if strict_final else 'veryfast')
    crf=crf if crf is not None else (16 if strict_final else 17)
    cmd=['ffmpeg','-y','-hide_banner','-loglevel','warning','-threads','8','-filter_threads','4',
         '-f','rawvideo','-pixel_format','rgb24','-video_size','1920x1080','-framerate','24','-i','pipe:0',
         '-i',str(src),'-map','0:v:0','-map','1:a:0','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
         '-c:v','libx264','-threads','8','-profile:v','high','-level:v','4.1','-pix_fmt','yuv420p','-crf',str(crf),'-preset',preset,
         '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-g','48','-r','24',
         '-c:a','aac','-ar','48000','-ac','2','-b:a','256k','-t','30','-movflags','+faststart','-metadata','title=REFUGE',str(temp)]
    print('ASSEMBLE',name,'complete sources',len(found),'repeated',720-len(found),'strict',strict_final,flush=True)
    thumb={}
    with log.open('wb') as err:
        enc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=err,bufsize=8*1024*1024)
        prev=None;im=None
        try:
            for rec in records:
                f=rec['f'];src_f=rec['source']
                if prev!=src_f:
                    model,paths=found[src_f]
                    im=cached(src_f) if cached else None
                    if im is None:
                        a,b=(load_frame(paths[k]) if k in paths else None for k in ['beauty','wire'])
                        im=np.ascontiguousarray(model.composite(src_f,a,b))
                    if im.shape!=(1080,1920,3):raise ValueError(im.shape)
                prev=src_f
                enc.stdin.write(memoryview(im).cast('B'))
                if f in STILLS:thumb[f]=cv2.resize(im,(480,270),interpolation=cv2.INTER_AREA)
                if f%72==0:print('ENCODE',f,'of 720',round(time.monotonic()-t,1),'s',flush=True)
        finally:
            try: enc.stdin.close()
            finally: enc.wait()
    if enc.returncode:raise RuntimeError(log.read_text(errors='replace')[-1500:])
    if strict_final:
        from colour import colour
        tagged=target_dir/('.'+name+'.tagged.mp4')
        colour(temp,tagged,reports/(name+'_colour.json'))
        os.replace(tagged,temp)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(temp)]))
    v,a=probe['streams']
    if int(v['nb_frames'])!=720 or abs(float(v['duration'])-30)>.0001 or abs(float(a['duration'])-30)>.001:raise RuntimeError('Bad output duration or frame count')
    save_rgb(sheet,contact(thumb))
    diag.write_text(json.dumps(records,indent=1))
    os.replace(sheet,target_dir/sheet_name)
    os.replace(temp,target)
    print('READY',target,'seconds',time.monotonic()-t,flush=True)
    return target

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--lock',default='v1')
    p.add_argument('--name',default='refuge')
    p.add_argument('--macro-lock')
    p.add_argument('--bird-lock')
    p.add_argument('--tail-lock',help='If separately approved, the lighting snapshot for f694–720')
    p.add_argument('--bird-start',type=int,default=510)
    p.add_argument('--strict-final',action='store_true')
    p.add_argument('--candidate',action='store_true',help='Stage MP4, contact sheet and source list in seat10/out/candidate until approved')
    p.add_argument('--alternate',action='store_true')
    p.add_argument('--max-gap',type=int,default=720)
    p.add_argument('--crf',type=int)
    p.add_argument('--preset')
    p.add_argument('--in-turn',action='store_true',help=argparse.SUPPRESS)
    o=p.parse_args()
    if not o.in_turn:
        ret=subprocess.run(['node',TURN,'--name','refuge-seat10','--',sys.executable,'-B','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--in-turn'],cwd=ROOT)
        raise SystemExit(ret.returncode)
    del o.in_turn
    assemble(**vars(o))
if __name__=='__main__':main()
