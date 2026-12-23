"""Encode a director's excerpt from native final frames with the matching portion of mix.wav."""
import sys,os,subprocess,json,argparse,time
from pathlib import Path
sys.dont_write_bytecode=True
from launch import HERE,ROOT,TURN
from make_film import Data,resolve,load_frame,save_rgb,cv2,np

def encode(opt):
    start,end=opt.start,opt.end
    count=end-start+1
    seconds=count/24.
    data=Data(opt.lock)
    macro=Data(opt.macro_lock) if opt.macro_lock else None
    birds=Data(opt.bird_lock) if opt.bird_lock else None
    source=resolve(data,macro,strict=True,bird=birds)
    # During the first C turn the last wire frames arrive while the first 485 are encoded.
    limit=485 if opt.follow_birds else end
    missing=[f for f in range(start,limit+1) if f not in source]
    if missing:raise RuntimeError('Missing final frames '+str(missing))
    out=HERE/'out'
    target=out/(opt.name+'.mp4')
    tmp=out/('.'+opt.name+'.partial.mp4')
    sheet=out/(opt.name+'.jpg')
    log=out/(opt.name+'.log')
    cmd=['ffmpeg','-y','-loglevel','warning','-hide_banner','-threads','8','-filter_threads','4',
         '-f','rawvideo','-vcodec','rawvideo','-pixel_format','rgb24','-video_size','1920x1080','-framerate','24','-i','pipe:0',
         '-ss','%.9f'%((start-1)/24.),'-i',str(out/'mix.wav'),'-map','0:v:0','-map','1:a:0',
         '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
         '-c:v','libx264','-threads','8','-profile:v','high','-level:v','4.1','-preset','medium','-crf','16',
         '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-g','48','-r','24','-pix_fmt','yuv420p',
         '-c:a','aac','-ar','48000','-ac','2','-b:a','256k','-t','%.9f'%seconds,
         '-movflags','+faststart','-metadata','title=REFUGE - %d to %d'%(start,end),str(tmp)]
    if opt.follow_birds:
        assert (start,end)==(1,509) and macro and birds
        cv2.setNumThreads(2)
        cmd=['4' if s=='8' else 'veryfast' if s=='medium' else s for s in cmd]
    print(time.strftime('%H:%M:%S'),'ENCODE',start,end,count,'native frames',flush=True)
    with log.open('wb') as err:
        p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=err,bufsize=8*1024*1024)
        try:
            for f in range(start,end+1):
                if opt.follow_birds and f not in source:
                    until=time.monotonic()+75
                    while f not in source:
                        if time.monotonic()>until:raise RuntimeError('Wire frame unavailable: '+str(f))
                        time.sleep(.25)
                        source=resolve(data,macro,strict=True,bird=birds)
                model,paths=source[f]
                beauty,wire=(load_frame(paths[k]) if k in paths else None for k in ('beauty','wire'))
                rgb=np.ascontiguousarray(model.composite(f,beauty,wire))
                p.stdin.write(memoryview(rgb).cast('B'))
        finally:
            try:p.stdin.close()
            finally:p.wait()
    if p.returncode:raise RuntimeError(log.read_text(errors='replace')[-2000:])
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(tmp)]))
    v,a=info['streams']
    assert int(v['nb_frames'])==count and v['avg_frame_rate']=='24/1'
    assert (v['width'],v['height'],v['codec_name'],v['pix_fmt'])==(1920,1080,'h264','yuv420p')
    assert (a['codec_name'],a['channels'],a['sample_rate'])==('aac',2,'48000')
    assert all(abs(float(s['duration'])-seconds)<.001 and abs(float(s['start_time']))<.001 for s in (v,a))
    cap=cv2.VideoCapture(str(tmp),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,4]) if hasattr(cv2,'CAP_PROP_N_THREADS') else cv2.VideoCapture(str(tmp))
    if not cap.isOpened():cap=cv2.VideoCapture(str(tmp))
    checks=[1,10,21,32,37,50,56,67,80,85,97,108] if (start,end)==(1,108) else list(np.rint(np.linspace(start,end,12)).astype(int))
    thumbs={};last=None;duplicates=[];black=[];levels=[];delta=[]
    f=start-1
    while True:
        ok,bgr=cap.read()
        if not ok:break
        f+=1
        thumb=cv2.resize(bgr,(480,270),interpolation=cv2.INTER_AREA)
        gray=cv2.cvtColor(thumb,cv2.COLOR_BGR2GRAY)
        levels.append(round(float(gray.mean()),2))
        if levels[-1]<4:black.append(f)
        if last is not None:
            change=cv2.absdiff(gray,last)
            delta.append(round(float(change.mean()),4))
            if not change.any():duplicates.append(f)
        last=gray
        if f in checks:thumbs[f]=thumb
    cap.release()
    assert f==end and not black and not duplicates,(f,end,black,duplicates)
    arr=np.vstack([np.hstack([thumbs[f] for f in checks[i:i+4]]) for i in (0,4,8)])
    cv2.imwrite(str(sheet),arr,[cv2.IMWRITE_JPEG_QUALITY,96])
    report=dict(frames=count,first=start,last=end,decode_count=len(levels),codec=v['codec_name'],video=float(v['duration']),audio=float(a['duration']),
                black=black,duplicates=duplicates,luma=levels,frame_changes=delta,sheet=list(map(int,checks)))
    (out/(opt.name+'_check.json')).write_text(json.dumps(report,indent=1))
    os.replace(tmp,target)
    print(time.strftime('%H:%M:%S'),'READY',target,'duration',seconds,'checked',len(levels),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--lock',required=True)
    p.add_argument('--macro-lock')
    p.add_argument('--bird-lock')
    p.add_argument('--follow-birds',action='store_true')
    p.add_argument('--start',type=int,required=True)
    p.add_argument('--end',type=int,required=True)
    p.add_argument('--name',required=True)
    p.add_argument('--in-turn',action='store_true',help=argparse.SUPPRESS)
    o=p.parse_args()
    assert 1<=o.start<=o.end<=720
    assert all(x.replace('_','').replace('-','').isalnum() for x in (o.name,o.lock))
    if o.in_turn:encode(o)
    else:
        result=subprocess.run(['node',TURN,'--name','refuge-seat10','--',sys.executable,'-B','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--in-turn'],cwd=ROOT)
        raise SystemExit(result.returncode)
