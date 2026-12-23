"""CPU validation of the assembled MP4 and its actual source manifest. No encoding."""
from pathlib import Path
import os,sys,subprocess,json,math,argparse
import numpy as np,cv2
cv2.setNumThreads(3)
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
def loudness(path):
    p=subprocess.run(['ffmpeg','-hide_banner','-nostats','-threads','8','-i',str(path),'-vn','-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
    d=json.loads(p.stderr[p.stderr.rfind('{'):p.stderr.rfind('}')+1])
    return {k:float(v) for k,v in d.items() if k.startswith('input_')}
def inspect(path,strict=False):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
    v=next(x for x in info['streams'] if x['codec_type']=='video')
    a=next(x for x in info['streams'] if x['codec_type']=='audio')
    au=loudness(path)
    with open(path,'rb') as stream:
        head=stream.read(256*1024)
    result=dict(path=str(path),count=int(v['nb_frames']),video_duration=float(v['duration']),audio_duration=float(a['duration']),
        av_start=[float(x['start_time']) for x in (v,a)],av_delta=round(abs(float(v['duration'])-float(a['duration'])),6),
        size=[v['width'],v['height']],format=[v['codec_name'],v['pix_fmt'],v['avg_frame_rate'],a['codec_name'],a['sample_rate'],a['channels']],
        faststart=0<head.find(b'moov')<head.find(b'mdat'),audio=au)
    reports=path.parent if path.parent.resolve()==HERE/'out'/'candidate' else HERE/'out'
    result['colour']=[v.get(k) for k in ('color_range','color_space','color_transfer','color_primaries')]
    # Once D is published, the film and its backup have different display names.
    # Keep the pre-delivery manifests and check reports reproducible.
    source=save_as=path.stem
    receipt=HERE/'out/refuge_v2_delivery.json'
    if receipt.exists() and path.resolve().parent==ROOT/'final' and path.name in {'refuge.mp4','refuge_v1.mp4'}:
        import hashlib
        with path.open('rb') as media:
            if hashlib.file_digest(media,'sha256').hexdigest()!=json.loads(receipt.read_text())['files'][path.name]:
                raise ValueError('Film differs from the signed-off delivery, verify the source manifest before checking.')
        source='refuge_v2' if path.name=='refuge.mp4' else 'refuge'
        save_as=source+'_published'
    manifest=reports/(source+'_frames.json')
    result['manifest']=str(manifest)
    records=json.loads(manifest.read_text()) if manifest.exists() else []
    byframe={r['f']:r for r in records}
    missing=[];repeat=[];preview=[];broken=[]
    for i in range(1,721):
        rec=byframe.get(i)
        if rec is None:
            missing.append(i)
            continue
        if rec['source']!=i:repeat.append(i)
        if any('preview_' in s for s in rec['paths'].values()):preview.append(i)
        if not rec['paths'] or any(not (ROOT/s).is_file() for s in rec['paths'].values()):broken.append(i)
    cap=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,4]) if hasattr(cv2,'CAP_PROP_N_THREADS') else cv2.VideoCapture(str(path))
    if not cap.isOpened():cap=cv2.VideoCapture(str(path))
    if not cap.isOpened():raise RuntimeError('Video decode failed')
    j=0;previous=None;previous_source=None;dups=[];near=[];black=[];levels=[];unique=[];gaps=[];dif=[]
    while True:
        ok,im=cap.read()
        if not ok:break
        j+=1
        gray=cv2.cvtColor(cv2.resize(im,(320,180),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
        av=float(gray.mean())
        levels.append(av)
        if av<4.0 or np.percentile(gray,99.8)<10:black.append(j)
        if previous is not None:
            delta=float(cv2.absdiff(gray,previous).mean())
            if delta==0:dups.append(j)
            if delta<.08:near.append(j)
        previous=gray
        src=byframe.get(j,{}).get('source',j)
        if src!=previous_source:
            unique.append((j,av))
            if previous_source is not None and abs(src-previous_source)>2:gaps.append(j)
            previous_source=src
            if len(unique)>1:dif.append((j,float(cv2.absdiff(gray,last_unique).mean())))
            last_unique=gray
    cap.release()
    flashes=[]
    for i in range(1,len(unique)-1):
        f,m=unique[i]
        a1,b1=unique[i-1][1],unique[i+1][1]
        excursion=abs(m-.5*(a1+b1))
        if (m-a1)*(m-b1)>0 and excursion>max(4.,.1*(m+1)):
            flashes.append([f,round(excursion,2)])
    sudden=[]
    for i,(f,delta) in enumerate(dif):
        local=np.median([y for _,y in dif[max(i-4,0):i+5]])
        if delta>max(8.,3.75*local):sudden.append([f,round(delta,2)])
    unexpected=[i for i in dups if i not in repeat]
    result.update(decoded=j,reference_missing=missing,source_files_missing=broken,preview_frames=len(preview),held_frames=len(repeat),held_list=repeat,
                  long_gaps=gaps,black=black,blackest=[int(np.argmin(levels))+1,round(min(levels),2)] if levels else None,
                  duplicates=dups,near_duplicates=near,unexpected_exact=unexpected,
                  potential_flicker=flashes,large_frame_changes=sudden,first_luma=round(levels[0],1) if levels else None)
    checks={
        'streams':result['format']==['h264','yuv420p','24/1','aac','48000',2] and result['size']==[1920,1080],
        'faststart':result['faststart'],'frame_count':j==result['count']==720,
        'duration':abs(result['video_duration']-30)<.001 and result['av_delta']<=.001 and max(map(abs,result['av_start']))<.001,
        'sources':not missing and not broken and not gaps,'black':not black,
        'loudness':abs(au['input_i']+16)<1.0 and au['input_tp']< -1.5,
        'cadence':not unexpected and (not strict or not (preview or repeat)),
    }
    if strict:checks['colour']=result['colour']==['tv','bt709','bt709','bt709']
    result['checks']=checks
    result['passed']=all(checks.values())
    dest=reports/(save_as+'_check.json')
    dest.write_text(json.dumps(result,indent=1))
    print(json.dumps({k:v for k,v in result.items() if k not in ['duplicates','near_duplicates','held_list']},indent=1))
    print('Report',dest)
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('film',nargs='?',type=Path,default=ROOT/'final/refuge.mp4')
    p.add_argument('--strict',action='store_true')
    o=p.parse_args()
    result=inspect(o.film,o.strict)
    raise SystemExit(0 if result['passed'] else 1)
