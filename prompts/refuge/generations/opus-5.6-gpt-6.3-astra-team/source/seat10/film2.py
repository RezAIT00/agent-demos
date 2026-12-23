"""Assemble D with approved MINE 17 repairs and the untouched opening.
python -B seat10/film2.py --prepare     # CPU only, compositor through 485
python -B seat10/film2.py --encode      # single queued encode, verify and audit
python -B seat10/film2.py --check       # recheck staged film only
No writes to the delivery tree, production sources or existing reports.
"""
import os,sys,hashlib,json,time,subprocess,argparse,ctypes,re
from pathlib import Path
from collections import Counter
sys.dont_write_bytecode=True
if os.name=='nt':
    kernel=ctypes.windll.kernel32
    kernel.SetPriorityClass(kernel.GetCurrentProcess(),0x4000)
import birds2
from birds2 import sha,D,ROOT,HERE,TURN,valid
from composite import Data,load_frame,save_rgb,read,cv2,np
from make_film import STILLS,assemble
cv2.setNumThreads(2)
OUT=HERE/'out'
NAME='refuge_v2'
OUTPUT=OUT/(NAME+'.mp4')
SHEET=NAME+'_contact_sheet.jpg'
CACHE=D/'first485.rgb'
INDEX=D/'first485.json'
OLD='cdab605ee78a82c0fb91528bdc362faa9bbe70231122fa0e0dfb8fb37899ee51'
MASTER='f8e8369174a989f57fa803e81cb511ad79517ab50fa5b2e484b43aaf9345f605'
FRAME_SIZE=1920*1080*3
def verify_locks():
    assert sha(OUT/'mix.wav')=='980774e8dd5c81ea435b01b1c1900f811d2b8b1cd03c0ccc743be6d090442ba8'
    assert sha(OUT/'refuge_frames.json')=='36f9ba4f8663189fd17c6d1bad11ad7cbd27242456a9eed4ad44884e5466667f'
    assert sha(ROOT/'final/refuge_v1.mp4')==OLD
    receipt=OUT/'refuge_v2_delivery.json'
    delivered=read(receipt)['files']['refuge.mp4'] if receipt.exists() else OLD
    assert sha(ROOT/'final/refuge.mp4')==delivered
    release=read(D/'release.json')
    assert release['master.blend']==release['sha256']==MASTER and release['samples']==24
    assert 'DARK EYES' in (D/'GO_D.txt').read_text(encoding='utf-8-sig')
    for n,h in release.items():
        if n not in {'sha256','samples'}:assert sha(D/n)==h,n
    birds2.controls(D)
    hashes={'D':MASTER}
    for section,folder in [('A2','macroA2'),('B','wide')]:
        text=(ROOT/'master'/('GO_'+section+'.txt')).read_text(encoding='utf-8-sig')
        h=re.search(r'(?i)sha256:\s*([a-f0-9]{64})',text)[1].lower()
        assert sha(OUT/folder/'master.blend')==h
        hashes[section]=h
    for f in range(34,53):
        file=f'{f:04}.png'
        assert (ROOT/'frames/beauty'/file).samefile(OUT/'drops256/beauty'/file)
    return hashes
def plan(early=False):
    a,b,d=(Data(p) for p in ['macroA2','wide','birds2'])
    assert a.wipe==b.wipe==d.wipe and len(d.wipe)==720
    orig=read(OUT/'refuge_frames.json')
    found={};records=[]
    for f in range(1,721):
        model=a if f<=108 else b if f<=509 else d
        frac=model.wipe[f-1]
        paths={};locks={}
        for kind,need in [('beauty',frac<.999999),('wire',frac>.000001)]:
            if not need:continue
            path=ROOT/'frames'/kind/f'{f:04}.png'
            assert orig[f-1]['source']==orig[f-1]['f']==f and str(path.relative_to(ROOT))==orig[f-1]['paths'][kind]
            if (kind,f) in birds2.JOBS:
                path=birds2.output(kind,f)
                lock='birds2'
            elif kind=='beauty' and 159<=f<=269:
                path=ROOT/'frames/mine17'/path.name
                lock='mine17'
                agreed=read(ROOT/'seat06'/'mine'/f'{f:04}_diff.json')
                assert agreed['f']==f and agreed['sha256']==sha(path),f
            else:
                lock=model.d.name
                assert lock==orig[f-1]['pass_locks'][kind] and lock in ('macroA2','wide')
            if not early or lock!='birds2':
                if not valid(path,(1920,1080)):raise IOError(path)
            paths[kind]=path
            locks[kind]=lock
        assert paths and set(paths)==set(orig[f-1]['paths'])
        assert f>485 or 'birds2' not in locks.values()
        found[f]=(model,paths)
        records.append(dict(f=f,source=f,paths={k:str(v.relative_to(ROOT)) for k,v in paths.items()},lock=model.d.name,pass_locks=locks))
    assert sum(r['pass_locks'].get('beauty')=='mine17' for r in records)==111
    assert all(records[f-1]['pass_locks'].get('beauty')=='wide' for f in range(486,510))
    return found,records
def dependencies():
    files=[HERE/'composite.py',OUT/'macroA2/scene.json',OUT/'wide/scene.json',OUT/'wide/camera.json']
    return {str(p.relative_to(ROOT)):sha(p) for p in files}
def prepare():
    print(time.strftime('%H:%M:%S'),'Validating original production inputs and D',flush=True)
    locks=verify_locks()
    found,records=plan(True)
    (D/'routing.json').write_text(json.dumps(records,indent=1))
    summary=dict(locks=locks,routes=records[:485],dependencies=dependencies(),files={},frames=[])
    temp=CACHE.with_suffix('.tmp')
    with temp.open('wb') as out:
        for f in range(1,486):
            model,paths=found[f]
            for p in paths.values():
                summary['files'][str(p.relative_to(ROOT))]=sha(p)
            imgs=[load_frame(paths[k]) if k in paths else None for k in ['beauty','wire']]
            a=np.ascontiguousarray(model.composite(f,*imgs))
            assert a.shape==(1080,1920,3) and a.dtype==np.uint8
            mem=memoryview(a).cast('B')
            summary['frames'].append(hashlib.sha256(mem).hexdigest())
            out.write(mem)
            if f%100==0: print(time.strftime('%H:%M:%S'),'CPU composited',f,flush=True)
    assert len(set(summary['frames']))==485 and temp.stat().st_size==FRAME_SIZE*485
    os.replace(temp,CACHE)
    INDEX.write_text(json.dumps(summary,indent=1))
    print(time.strftime('%H:%M:%S'),'485 exact RGB composites ready',flush=True)
def supply(index,source):
    def cached(f):
        if f>485:return
        assert source.tell()==FRAME_SIZE*(f-1)
        a=source.read(FRAME_SIZE)
        assert hashlib.sha256(a).hexdigest()==index['frames'][f-1]
        return np.frombuffer(a,np.uint8).reshape((1080,1920,3))
    return cached
def full_sources():
    locks=verify_locks()
    birds2.verify_files(True)
    assert set(birds2.rows())==set(birds2.JOBS)
    lines=[s for s in birds2.LOG.read_text(errors='ignore').splitlines() if 'S10 WIRE HIDDEN' in s]
    assert lines and all(all(tag in s for tag in ['BIRD_A_fuzz','BIRD_B_fuzz','NEST_fine']) for s in lines)
    found,records=plan()
    index=read(INDEX)
    assert index['locks']==locks and index['routes']==records[:485] and index['dependencies']==dependencies()
    assert CACHE.stat().st_size==485*FRAME_SIZE
    for p,h in index['files'].items():assert sha(ROOT/p)==h,p
    return found,records,index
def encode():
    found,records,index=full_sources()
    with CACHE.open('rb') as source:
        made=assemble(name=NAME,strict_final=True,stage_dir=OUT,sheet_name=SHEET,preplanned=(found,records),cached=supply(index,source))
    assert made==OUTPUT
def check():
    from check import inspect
    from PIL import Image
    import av
    found,records,index=full_sources()
    assert records==read(OUT/(NAME+'_frames.json'))
    report=inspect(OUTPUT,True)
    assert report['passed'] and not report['duplicates'] and not report['held_frames'] and not report['preview_frames']
    colour=read(OUT/(NAME+'_colour.json'))
    assert colour['decoded']==720 and not colour['changed_yuv'] and not colour['changed_rgb_spots'] and colour['nclx']==[1,1,1,0]
    subprocess.run([sys.executable,'-B',str(HERE/'caption_check.py'),'--birds2'],cwd=ROOT,check=True)
    with Image.open(OUT/SHEET) as sheet:
        sheet.load()
        assert sheet.size==(1920,810) and len(set(STILLS))==12
    def audio_hash(mp4):
        h=hashlib.sha256()
        with av.open(str(mp4)) as movie:
            for pkt in movie.demux(audio=0):h.update(bytes(pkt))
        return h.hexdigest()
    sound=audio_hash(OUTPUT)
    assert sound==audio_hash(ROOT/'final/refuge_v1.mp4')
    counts=Counter(v+'_'+k for r in records for k,v in r['pass_locks'].items())
    assert counts['birds2_beauty']==182 and counts['mine17_beauty']==111
    physical=Counter()
    for kind,first,last in [('beauty',1,720),('wire',56,109),('wire',260,367),('wire',486,555)]:
        for f in range(first,last+1):
            if kind=='beauty' and kind not in found[f][1]:continue
            p=birds2.output(kind,f) if (kind,f) in birds2.JOBS else found[f][1].get(kind,ROOT/'frames'/kind/f'{f:04}.png')
            assert valid(p,(1920,1080)),p
            physical[kind]+=1
    assert physical=={'beauty':662,'wire':232}
    report=dict(sha256=sha(OUTPUT),old_sha256=OLD,bytes=OUTPUT.stat().st_size,locks=index['locks'],source_count=physical,
            consumed=counts,early_composites=485,contact_frames=STILLS,sheet_sha256=sha(OUT/SHEET),aac_same_as_v1=True,
            aac_sha256=sound,contrast={k:v['res']['0.5'] for k,v in read(D/'type/decoded.json').items()},
            flags=report['potential_flicker'],large_changes=report['large_frame_changes'])
    (OUT/(NAME+'_audit.json')).write_text(json.dumps(report,indent=1))
    print(json.dumps(report,indent=1),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    group=p.add_mutually_exclusive_group(required=True)
    group.add_argument('--prepare',action='store_true')
    group.add_argument('--encode',action='store_true')
    group.add_argument('--check',action='store_true')
    group.add_argument('--in-turn',action='store_true',help=argparse.SUPPRESS)
    o=p.parse_args()
    if o.prepare:prepare()
    elif o.in_turn:encode()
    else:
        if o.encode:
            subprocess.run(['node',TURN,'--name','refuge-seat10','--',sys.executable,'-B','-u',str(Path(__file__).resolve()),'--in-turn'],cwd=ROOT,check=True)
        check()
