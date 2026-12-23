"""D only. Run after director release with --sha256 <approved master_D SHA-256>.
The only production PNG tree is frames/birds2. No fallbacks or pilot frames.
"""
import sys,time,json,hashlib,argparse,subprocess,datetime
from pathlib import Path
sys.dont_write_bytecode=True
from launch import ROOT,HERE,TURN,valid,snapshot,flags
D=HERE/'out'/'birds2'
FILES=ROOT/'frames'/'birds2'
MASTER=ROOT/'master'/'master_D.blend'
LOG=D/'render.log'
STOP=D/'STOP'
JOBS=[('beauty',n) for n in (620,716,*[f for f in range(539,721) if f not in (620,716)])]+[('wire',n) for n in range(486,556)]
CUTOFF=datetime.datetime(2026,12,23,15,38).timestamp()
def sha(path):
    with path.open('rb') as src:return hashlib.file_digest(src,'sha256').hexdigest()
def output(k,n):return FILES/k/f'{n:04}.png'
def rows():
    records={}
    if LOG.is_file():
        for line in LOG.read_text(errors='ignore').splitlines():
            if 'S10 FRAME {' not in line:continue
            try:r=json.loads(line.split('S10 FRAME ',1)[1])
            except json.JSONDecodeError:continue
            records[(r['kind'],r['f'])]=r
    return records
def verify_files(complete=False):
    records=rows()
    selected=json.loads((D/'release.json').read_text())['samples']
    pending=[]
    for k,n in JOBS:
        p=output(k,n)
        if not valid(p,(1920,1080)):
            pending.append((k,n))
            continue
        r=records.get((k,n))
        if not r or Path(r['path'])!=p or r['samples']!=(selected if k=='beauty' else 8) or r['bloom']!=(k=='beauty') or r['clamp']:
            raise RuntimeError(f'Unverified D image {p}')
    if complete and pending:raise RuntimeError(f'Incomplete D, first missing {pending[0]}')
    return pending
def show():
    import statistics
    a=rows()
    print(time.strftime('%H:%M:%S'),len(a),'of',len(JOBS),flush=True)
    total=0
    for kind,count in [('beauty',182),('wire',70)]:
        r=[v for (k,n),v in a.items() if k==kind]
        t=[v['seconds'] for v in r]
        if not t:
            total+=count*(1.04 if kind=='wire' else 5.65)
            continue
        avg=statistics.mean(t)
        recent=statistics.mean(t[-20:])
        estimate=max(avg,recent)
        print(kind,len(t),'last',r[-1]['f'],'first20',round(statistics.mean(t[:20]),3),'mean',round(avg,3),'last20',round(recent,3),'seconds',round(sum(t),2),flush=True)
        total+=estimate*(count-len(t))
    if total:
        now=time.time()
        end=now+total+int(total/550)*5
        print('Estimate at current rate',time.strftime('%H:%M:%S',time.localtime(end)), 'headroom',round(CUTOFF-end),'seconds',flush=True)
def controls(d):
    c2=HERE/'out'/'birds_end'
    for k in ['curves.json','camera.json','light.py']:
        if (d/k).read_bytes()!=(c2/k).read_bytes():raise RuntimeError(f'Control changed in D {k}')
    if json.loads((d/'scene.json').read_text())['wipe']!=json.loads((c2/'scene.json').read_text())['wipe']:
        raise RuntimeError('D wipe changed')
def freeze(approved,samples):
    if len(approved)!=64 or sha(MASTER)!=approved:raise RuntimeError('D hash mismatch before freeze')
    d=snapshot('birds2',MASTER.name)
    if sha(d/'master.blend')!=approved:raise RuntimeError('D frozen copy hash mismatch')
    controls(d)
    receipt={name:sha(d/name) for name in ['master.blend','manifest.json','camera.json','curves.json','light.py','scene.json']}
    receipt['sha256']=approved
    receipt['samples']=samples
    saved=d/'release.json'
    if saved.exists() and json.loads(saved.read_text())!=receipt:raise RuntimeError('D changed')
    saved.write_text(json.dumps(receipt,indent=1))
    print('D frozen',approved,flush=True)
def release():
    import re
    p=ROOT/'master'/'GO_D.txt'
    try:msg=p.read_text(encoding='utf-8-sig')
    except OSError:return
    digest=re.search(r'(?i)sha[- ]?256\s*[:=]\s*([a-f0-9]{64})',msg)
    if 'DARK EYES' in msg and digest and MASTER.exists():
        value=digest[1].lower()
        if value!='2519a741f0765a58d15f5e96d8ac1f449e4d86119a9ad9979c91b5355f206bea' and value==sha(MASTER):
            return value
def run(approved,samples):
    if approved!=release():raise RuntimeError('DARK EYES release required')
    freeze(approved,samples)
    (D/'GO_D.txt').write_bytes((ROOT/'master'/'GO_D.txt').read_bytes())
    jobs=D/'jobs.json'
    while True:
        pending=verify_files()
        if not pending:break
        if STOP.exists() or time.time()>=CUTOFF-8:raise SystemExit('D stopped before '+str(pending[0]))
        jobs.write_text(json.dumps(pending))
        cmd=['node',TURN,'--name','refuge-seat10','--',*flags,str(D/'master.blend'),'-P',str(HERE/'render.py'),'--','--pass','both','--jobs',str(jobs),'--data-dir',str(FILES),'--resolution','1920x1080','--samples',str(samples),'--wire-samples','8','--bloom','0.105','--seconds','558','--stop-file',str(STOP),'--stop-epoch',str(CUTOFF-8),'--python',sys.executable]
        print(time.strftime('%H:%M:%S'),'D TURN',len(pending),'starting',pending[0],flush=True)
        with LOG.open('a',encoding='utf-8') as dst:
            dst.write('\n'+time.strftime('%H:%M:%S')+' '+str(cmd)+'\n')
            dst.flush()
            ret=subprocess.run(cmd,cwd=ROOT,stdout=dst,stderr=subprocess.STDOUT)
        show()
        if ret.returncode or len(verify_files())>=len(pending):raise SystemExit('D turn failed. See '+str(LOG))
    verify_files(True)
    print('VERIFIED 182 beauty + 70 wire',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--sha256')
    g.add_argument('--status',action='store_true')
    g.add_argument('--watch-go',action='store_true')
    g.add_argument('--dry',action='store_true')
    p.add_argument('--samples',type=int,choices=(24,32),default=32)
    o=p.parse_args()
    if o.status:show()
    elif o.dry:
        draft=HERE/'out'/'birds2_draft'
        controls(draft)
        print(json.loads((draft/'wire_test.json').read_text()),len(JOBS),JOBS[0],JOBS[-71:-69],JOBS[-1])
    elif o.watch_go:
        print(time.strftime('%H:%M:%S'),'Awaiting DARK EYES, samples',o.samples,flush=True)
        while not STOP.exists() and time.strftime('%H:%M:%S')<'15:13:00':
            approved=release()
            if approved:
                run(approved,o.samples)
                break
            time.sleep(.65)
        else:raise SystemExit('No DARK EYES release by 15:13')
    else:run(o.sha256.lower(),o.samples)
