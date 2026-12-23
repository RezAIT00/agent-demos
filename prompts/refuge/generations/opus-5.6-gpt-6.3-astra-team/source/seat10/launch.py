"""One queued Blender process at a time, interrupted between frames at ~9 min.
  python seat10/launch.py --preview --lock v1 --step 2 --no-preview-mb
  python seat10/launch.py --lock macroA2 --master master_A.blend --start 1 --end 108
  python seat10/launch.py --lock wide --master master_B.blend --section B
  python seat10/launch.py --lock birds --master master_C.blend --section C
Fresh lock name = freeze the current master and caption inputs. Existing output PNGs resume.
"""
import os,sys,json,subprocess,argparse,time,shutil,struct
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
BLENDER=r'{{BLENDER}}'
TURN='{{RENDER_QUEUE}}'
flags=[BLENDER,'-b','--factory-startup','-noaudio','--enable-autoexec','--python-exit-code','1']
def copy(src,dst):
    tmp=dst.with_suffix(dst.suffix+'.working')
    shutil.copyfile(src,tmp)
    os.replace(tmp,dst)
def snapshot(tag,master_name='master.blend'):
    d=HERE/'out'/tag
    d.mkdir(exist_ok=True,parents=True)
    scene=d/'master.blend'
    if not scene.exists():
        # Publish the frozen scene last, so a failed copy cannot leave an incomplete lock.
        master=ROOT/'master'/Path(master_name).name
        if master.suffix!='.blend':raise ValueError(master)
        suffix=master.stem.removeprefix('master')
        def paired(filename,directory):
            for basename in (master.stem+'_'+filename,filename+suffix):
                p=master.with_name(basename+'.json')
                if p.exists():return p
            return ROOT/directory/(filename+'.json')
        src=[master,paired('manifest','master'),paired('camera','seat01/out'),paired('curves','seat03/out'),ROOT/'seat05/light.py']
        marks=[p.stat().st_mtime_ns for p in src]
        for p,target in zip(src[1:],('manifest.json','camera.json','curves.json','light.py')):copy(p,d/target)
        copy(src[0],d/'master.staging')
        if marks!=[p.stat().st_mtime_ns for p in src]:
            raise RuntimeError('Master or control exports changed mid-snapshot. Retry after publication.')
        (d/'source.json').write_text(json.dumps({str(p):stamp for p,stamp in zip(src,marks)},indent=1))
        os.replace(d/'master.staging',scene)
    if not (d/'scene.json').exists():
        subprocess.run([*flags,str(scene),'-P',str(HERE/'extract.py'),'--',str(d/'scene.json')],check=True,cwd=ROOT)
    return d

def valid(path,shape):
    try:
        with path.open('rb') as h:
            head=h.read(24)
            h.seek(-12,2)
            return head[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',head[16:24])==shape and h.read(8)[4:]==b'IEND'
    except (OSError,struct.error):return False

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--lock',required=True)
    p.add_argument('--master',default='master.blend')
    p.add_argument('--section',choices=['A','B','C'],help='Render the release in its approved production order')
    p.add_argument('--plain-water',action='store_true')
    p.add_argument('--bloom',type=float)
    p.add_argument('--preview',action='store_true')
    p.add_argument('--no-preview-mb',action='store_true')
    p.add_argument('--start',type=int,default=1)
    p.add_argument('--end',type=int,default=720)
    p.add_argument('--step',type=int,default=1)
    p.add_argument('--pass',dest='kind',choices=['beauty','wire','both'],default='both')
    p.add_argument('--resolution')
    p.add_argument('--samples',type=int)
    p.add_argument('--wire-samples',type=int)
    p.add_argument('--seconds',type=int,default=558)
    p.add_argument('--animated-seed',action='store_true')
    p.add_argument('--audit-only',action='store_true')
    p.add_argument('--one-turn',action='store_true')
    p.add_argument('--stage-tail',action='store_true',help='Keep an alternate f694–720 render isolated until validated')
    p.add_argument('--before-tail',action='store_true',help='Leave f694–720 until the C2 decision')
    p.add_argument('--excerpt',action='store_true',help='Prepare the CPU-only f1–509 review copy during the first wire turn')
    p.add_argument('--stop-before',help='local HH:MM after which no more turns are submitted')
    o=p.parse_args()
    assert 1<=o.start<=o.end<=720 and o.step>0 and 0<o.seconds<=570
    assert o.lock.replace('_','').replace('-','').isalnum()
    d=snapshot(o.lock,o.master)
    wipe=json.loads((d/'scene.json').read_text())['wipe']
    resolution=o.resolution or ('960x540' if o.preview else '1920x1080')
    shape=tuple(map(int,resolution.split('x')))
    if not o.preview and shape!=(1920,1080): raise ValueError('Sub-native size requires --preview')
    samples=o.samples or (12 if o.preview else None)
    ws=o.wire_samples or (4 if o.preview else 8)
    groups=None
    if o.section:
        from release import phases,verify
        assert not o.preview and o.kind=='both' and o.step==1 and o.start==1 and o.end==720
        verify(wipe)
        groups=phases(o.section,wipe)
        if o.before_tail or o.excerpt:
            assert o.section=='C'
        if o.before_tail:groups=groups[:-1]
    files=ROOT/'frames'
    if o.stage_tail:
        assert not o.preview and not o.section and o.kind=='beauty' and o.start==694 and o.end==720 and o.step==1
        files=d/'staged'
    def missing():
        pending=[]
        if groups:
            for group in groups:
                for kind,f in group:
                    if kind.startswith('seam_'):
                        path=d/'seam'/kind[5:]/('%04d.png'%f)
                    else:
                        path=ROOT/'frames'/kind/('%04d.png'%f)
                    if not valid(path,shape):pending.append((kind,f))
            return pending
        for f in range(o.start,o.end+1,o.step):
            for kind,required in [('beauty',wipe[f-1]<.999999),('wire',56<=f<=109 or 260<=f<=367 or 486<=f<=555)]:
                if o.kind not in (kind,'both') or not required:continue
                path=files/(('preview_' if o.preview else '')+kind)/('%04d.png'%f)
                if not valid(path,shape):pending.append((kind,f))
        return pending
    # Balance real camera costs, including fully covered intervals and 48-sample arrivals.
    section=[108,287,390,485,603,720]
    key='preview' if o.preview else 'final'
    logpath=d/('%s_%03d_%03d.log'%(key,o.start,o.step))
    jobs=d/('%s_jobs_%d.json'%(key,os.getpid()))
    turn=0
    while True:
        pending=missing()
        print(time.strftime('%H:%M:%S'),o.lock,len(pending),'passes remaining',flush=True)
        if not pending or o.audit_only or (o.stop_before and time.strftime('%H:%M')>=o.stop_before):break
        cutoff=next(n for n in section if n>=pending[0][1]) if not o.preview else 720
        if groups:
            lookup=set(pending)
            todo=next([job for job in part if job in lookup] for part in groups if pending[0] in part)
            cutoff=max(f for k,f in todo)
        else:todo=sorted((k,f) for k,f in pending if f<=cutoff)
        jobs.write_text(json.dumps(todo))
        cmd=['node',TURN,'--name','refuge-seat10','--',*flags,str(d/'master.blend'),'-P',str(HERE/'render.py'),'--','--jobs',str(jobs),'--pass','both','--resolution',resolution,'--wire-samples',str(ws),'--seconds',str(o.seconds),'--python',sys.executable]
        if o.stage_tail:cmd.extend(['--data-dir',str(files)])
        if samples:cmd.extend(['--samples',str(samples)])
        if o.bloom is not None:cmd.extend(['--bloom',str(o.bloom)])
        if o.plain_water:cmd.append('--plain-water')
        if o.preview:cmd.append('--preview')
        if o.no_preview_mb:cmd.append('--no-preview-mb')
        if o.animated_seed:cmd.append('--animated-seed')
        if o.excerpt and todo[0][0]=='wire' and todo[0][1]==486:
            # One turn, one Blender, and a low-priority CPU encoder limited to four threads.
            sep=cmd.index('--')+1
            cmd[sep:sep]=[sys.executable,'-B','-u',str(HERE/'review_turn.py')]
        turn+=1
        print('TURN',turn,'jobs',len(todo),'through',cutoff,'log',logpath,flush=True)
        with logpath.open('a',encoding='utf-8') as log:
            log.write('\n'+time.strftime('%H:%M:%S')+' '+str(cmd)+'\n')
            log.flush()
            ret=subprocess.run(cmd,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
        if ret.returncode: raise SystemExit('Queue returned %s. See %s'%(ret.returncode,logpath))
        if len(missing())>=len(pending): raise SystemExit('No progress, see '+str(logpath))
        if o.one_turn:break
    jobs.unlink(missing_ok=True)
if __name__=='__main__': main()
