"""Check the log and every release PNG. Optional full decode and contact sheet generation use CPU only."""
import json,sys,time,math,statistics,argparse,datetime
from collections import Counter
from pathlib import Path
sys.dont_write_bytecode=True
from launch import valid,ROOT,HERE
from release import phases

def status(section,lock,full=False,tail_lock=None):
    d=HERE/'out'/lock
    wipe=json.loads((d/'scene.json').read_text())['wipe']
    parts=phases(section,wipe)
    logs={};secs=0.;turns=0
    folders=[d]
    if tail_lock:
        assert section=='C'
        folders.append(HERE/'out'/tail_lock)
        assert wipe[693:]==json.loads((folders[-1]/'scene.json').read_text())['wipe'][693:]
    drops=HERE/'out'/'drops256'
    upgraded=(section=='A' and lock=='macroA2' and (ROOT/'frames/_old_A2/beauty').is_dir())
    logpaths=[p for folder in folders for p in folder.glob('final_*.log')]
    if upgraded:logpaths.extend([drops/'test.log',drops/'final.log'])
    for log in logpaths:
        for line in log.read_text(encoding='utf-8',errors='replace').splitlines():
            if line.startswith('[gpu-turns] your turn'):turns+=1
            if not line.startswith('S10 FRAME {'):continue
            try:row=json.loads(line[10:])
            except ValueError:continue
            if tail_lock and (row['f']>=694)!=(log.parent==folders[-1]):continue
            logs[row['kind'],row['f']]=row
            secs+=row['seconds']
    output={};missing=[];bad=[];wrong=[];dups=[];black=[]
    timing={};expect_count=Counter();have=Counter()
    if full:
        import cv2,numpy as np
        cv2.setNumThreads(2)
        from composite import Data,load_frame,frame_path,save_rgb
        model=Data(lock)
        prev={}
    for i,part in enumerate(parts):
        completed=[]
        for kind,f in part:
            expect_count[kind]+=1
            path=d/'seam'/kind[5:]/('%04d.png'%f) if kind.startswith('seam_') else ROOT/'frames'/kind/('%04d.png'%f)
            if not valid(path,(1920,1080)):
                missing.append((kind,f))
                continue
            have[kind]+=1
            row=logs.get((kind,f))
            cap=8 if kind.endswith('wire') else 64 if f<=108 else 32 if section=='B' else 48
            if upgraded and kind=='beauty' and 34<=f<=52:
                cap=256
                if not row or not path.samefile(drops/'beauty'/path.name):wrong.append((kind,f))
            if not row or row['samples']!=cap or row['bloom']==kind.endswith('wire') or (row['clamp']!=(f<=108 and not kind.endswith('wire'))):
                wrong.append((kind,f))
            if row:
                completed.append(row['seconds'])
                timing.setdefault(kind,[]).append(row['seconds'])
            if full:
                img=cv2.imread(str(path),cv2.IMREAD_GRAYSCALE)
                if img is None or img.shape!=(1080,1920):
                    bad.append((kind,f));continue
                if img.mean()<4 or img.max()<10:black.append((kind,f))
                if kind in prev and prev[kind][0]==f-1 and np.array_equal(img,prev[kind][1]):
                    dups.append((kind,f))
                prev[kind]=(f,img)
        output['phase_'+str(i+1)]={'complete':len(completed),'expected':len(part),'rendered_s':round(sum(completed),2)}
    stats={k:dict(count=len(v),mean=round(statistics.mean(v),4),median=round(statistics.median(v),3),
                      total=round(sum(v),2),last_ten=round(statistics.mean(v[-10:]),3)) for k,v in timing.items() if v}
    avg=sum(sum(v) for k,v in timing.items() if not k.startswith('seam_'))/max(1,have['beauty']+have['wire'])
    output.update(lock=lock,section=section,expected=dict(expect_count),found=dict(have),turns=turns,timings=stats,per_pass_seconds=round(avg,4),
                  rendered_seconds=round(secs,2),remaining=len(missing),missing=missing,corrupt=bad,wrong_settings=wrong,duplicates=dups,black=black)
    if tail_lock:output['tail_lock']=tail_lock
    if upgraded:output['upgraded_beauty']=[34,52]
    if full and not missing:
        shots={'B':[109,130,147,181,224,259,278,301,334,350,367,380,394,423,450,485],'C':[510,520,535,546,561,571,600,620,643,662,680,689,694,702,710,720],'A':[1,10,21,30,32,34,39,49,56,68,75,80,85,94,101,108]}[section]
        thumbs=[]
        for f in shots:
            b=load_frame(frame_path('beauty',f)) if wipe[f-1]<.999999 else None
            w=load_frame(frame_path('wire',f)) if wipe[f-1]>.000001 else None
            img=model.composite(f,b,w)
            thumbs.append(cv2.resize(img,(480,270),interpolation=cv2.INTER_AREA))
        sheet=np.vstack([np.hstack(thumbs[i:i+4]) for i in range(0,len(thumbs),4)])
        save_rgb(d/'section.jpg',sheet)
        output['images']=shots
    if full:
        (d/'section_check.json').write_text(json.dumps(output,indent=2))
    print(time.strftime('%H:%M:%S'),json.dumps({k:v for k,v in output.items() if k!='missing'}),flush=True)
    if full and any((missing,bad,wrong,dups,black)):
        print('Missing',missing[:18]);raise SystemExit(1)
    return output
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('section',choices=list('ABC'))
    p.add_argument('--lock')
    p.add_argument('--tail-lock')
    p.add_argument('--full',action='store_true')
    o=p.parse_args()
    status(o.section,o.lock or {'A':'macroA2','B':'wide','C':'birds'}[o.section],o.full,o.tail_lock)
