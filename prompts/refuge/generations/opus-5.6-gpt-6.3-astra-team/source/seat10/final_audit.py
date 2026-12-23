"""Verify the specific director releases behind REFUGE and each frame used by the strict cut.
Run with --inputs while rendering. The default checks the published film and contact sheet.
"""
import json,re,sys,hashlib
from pathlib import Path
from collections import Counter
from launch import HERE,ROOT,valid
from release import phases
out=HERE/'out'
final=ROOT/'final'
reports=out/'candidate' if '--candidate' in sys.argv else out
cut=reports if '--candidate' in sys.argv else final
def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as src:
        while chunk:=src.read(1<<20):h.update(chunk)
    return h.hexdigest()
def read(path):return json.loads(path.read_text(encoding='utf-8-sig'))
def sources():
    locks={}
    wipes=[]
    for section,tag in [('A2','macroA2'),('B','wide'),('C','birds'),('C2','birds_end')]:
        folder=out/tag
        expected=re.search(r'(?i)sha256:\s*([0-9a-f]{64})',(ROOT/'master'/('GO_'+section+'.txt')).read_text(encoding='utf-8-sig'))[1].lower()
        assert digest(folder/'master.blend')==expected,tag
        locks[tag]=expected
        wipes.append(read(folder/'scene.json')['wipe'])
    assert all(w==wipes[0] for w in wipes) and len(wipes[0])==720
    curves=digest(out/'birds/curves.json')
    assert curves=='1663ed530e22766ec18e9635fb5d1c26050583ed688dedbb66f12c28457cb9d8'
    rough=digest(final/'refuge_v1.mp4')
    assert rough=='47342f4203b3748b331fb1dd94539e2d7e9c51a35896ba662800ec9b87656fa6'
    credits=(final/'CREDITS.md').read_text(encoding='utf-8')
    for key,item in read(out/'recordings.json').items():
        assert (item['media'] if item['artist']=='Alexander Holm' else item['page']) in credits,key
    assert 'forest_ground_04' in credits and 'aerial_rocks_02' in credits
    print('Release files, curves, original rough cut and credits verified.')
    return wipes[0],dict(releases=locks,curves_sha256=curves,rough_cut_sha256=rough)
def audit():
    wipe,report=sources()
    if '--inputs' in sys.argv:return
    physical=Counter();consumed=Counter()
    for section,tag in [('A','macroA2'),('B','wide'),('C','birds')]:
        qc=read(out/tag/'section_check.json')
        for field in ['missing','corrupt','wrong_settings','duplicates','black']:
            assert not qc[field],(section,field)
        if section=='C':assert qc['tail_lock']=='birds_end'
        for group in phases(section,wipe):
            for kind,f in group:
                if kind.startswith('seam_'):continue
                path=ROOT/'frames'/kind/f'{f:04}.png'
                assert valid(path,(1920,1080)),path
                if f>=694:
                    assert path.samefile(out/'birds_end/staged/beauty'/path.name),f
                physical[kind]+=1
    assert physical=={'beauty':662,'wire':232}
    if (ROOT/'frames/_old_A2/beauty').is_dir():
        for f in range(34,53):
            assert (ROOT/'frames/beauty'/f'{f:04}.png').samefile(out/'drops256/beauty'/f'{f:04}.png'),f
            assert valid(ROOT/'frames/_old_A2/beauty'/f'{f:04}.png',(1920,1080)),f
        report['drops256']=[34,52]
    recs=read(reports/'refuge_frames.json')
    assert len(recs)==720
    for i,r in enumerate(recs,1):
        assert i==r['source']==r['f'],i
        expected='macroA2' if i<=108 else 'wide' if i<=509 else 'birds' if i<=693 else 'birds_end'
        assert r['lock']==expected,i
        active={}
        if wipe[i-1]<.999999:active['beauty']=expected
        if wipe[i-1]>.000001:active['wire']='birds' if i>=486 else expected
        assert r['pass_locks']==active and set(r['paths'])==set(active),i
        for kind,lock in active.items():
            assert Path(r['paths'][kind])==Path('frames')/kind/f'{i:04}.png'
            consumed[lock+'_'+kind]+=1
    qc=read(reports/'refuge_check.json')
    colour=read(reports/'refuge_colour.json')
    assert not colour['changed_yuv'] and not colour['changed_rgb_spots'] and colour['decoded']==720 and colour['nclx']==[1,1,1,0]
    assert qc['passed'] and not qc['held_frames'] and not qc['preview_frames']
    assert qc['decoded']==720 and qc['count']==720
    from PIL import Image
    from make_film import STILLS
    with Image.open(cut/'contact_sheet.jpg') as im:
        im.load();assert im.size==(1920,810)
    assert len(set(STILLS))==12
    report.update(rendered=physical,used_by_cut=consumed,frames=720,contact_sheet_frames=STILLS,
        files={p:digest((final if p=='CREDITS.md' else cut)/p) for p in ('refuge.mp4','contact_sheet.jpg','CREDITS.md')})
    (reports/'refuge_final_audit.json').write_text(json.dumps(report,indent=2))
    print('Checked all 720 composites, 894 full-size PNGs, 27 C2 frames and twelve contact images.')
    print('Final SHA-256',report['files']['refuge.mp4'])
if __name__=='__main__':audit()
