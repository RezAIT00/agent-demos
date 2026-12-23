"""Return wipe and source audit. Use after the private scanner and delta manifests are complete."""
from qa_d_boards import *
import ast
from qa_d_scan import make
import qa_frames as base
def controls(index):
    store=ROOT/"seat10/out/birds2"
    release=json.loads((store/"release.json").read_text())
    assert release['sha256']==release['master.blend'] and release['sha256'].startswith('f8e83691')
    for name,sha in release.items():
        if name in ('samples','sha256'):continue
        with (store/name).open('rb') as handle:
            assert hashlib.file_digest(handle,"sha256").hexdigest()==sha
    file_log=(store/'render.log').read_text(encoding='utf8',errors='replace').splitlines()
    hidden=[ast.literal_eval(t.split('S10 WIRE HIDDEN ')[1]) for t in file_log if 'S10 WIRE HIDDEN [' in t]
    assert hidden and all(all(any(p.startswith(k) for p in v) for k in ('NEST_fine','BIRD_A_fuzz','BIRD_B_fuzz')) for v in hidden),hidden
    records=[json.loads(t.split('S10 FRAME ')[1]) for t in file_log if 'S10 FRAME {' in t]
    checks={}
    for q in records:
        k=q['kind']; f=q['f']
        assert q['samples']==(release['samples'] if k=='beauty' else 8)
        assert q['bloom']==(k=='beauty') and not q['clamp']
        p=ROOT/'frames/birds2'/k/f"{f:04d}.png"
        assert Path(q['path'])==p
        checks[(k,f)]=q
    expected={(k,int(f)) for k,d in index['frames'].items() for f in d}
    assert expected==set(checks) and len(expected)==252
    prev=jread('../birds/report.json')
    for k,f in expected:
        p=ROOT/'frames'/k/f'{f:04d}.png'
        assert prev['stamps'][k][str(f)]==[p.stat().st_size,p.stat().st_mtime_ns]
    for name in ['camera.json','curves.json','light.py']:
        assert all((store.parent/tag/name).read_bytes()==(store/name).read_bytes() for tag in ('birds','birds_end'))
    scene=json.loads((store/'scene.json').read_text())
    for tag in ('birds','birds_end'):
        baseline=json.loads((store.parent/tag/'scene.json').read_text())
        assert all(baseline[n]==scene[n] for n in ('wipe','pull'))
    d=open_set()
    assert d['stamps']==index['stamps'] and len(d['spark'])==182 and len(d['wire'])==70 and len(d['pairs'])==181
    assert jread("fine.json")['stamps']==d['stamps']['beauty']
    assert len(jread("fine.json")['pairs'])==181
    assert not any(index['summary']['identical'].values())
    assert not any(index['summary']['invalid'].values())
    assert not any(index['summary']['suspect_frames'].values())
    assert not any(t['freeze'] for k in KINDS for t in index['pairs'][k].values())
    audit=dict(master=release,hidden=hidden,verified=len(expected),summary=index['summary'],matches_old_controls=True)
    atomic_json(out/'verification.json',audit)
    print('Verified',len(expected),'logged sources and controls. Excluded',hidden)
def strips():
    r=manifest()
    for a,b in [(539,546),(547,555)]:
        width=164
        board=Image.new('RGB',((width+3)*(b-a+1),1104),'#151921')
        draw=ImageDraw.Draw(board)
        for i,f in enumerate(range(a,b+1)):
            seam=round(r['spec']['wipe'][f-486]*1920)
            left=max(0,min(1920-width,seam-width//2))
            im=nread('beauty',f).crop((left,0,left+width,1080))
            if seam>left:im.paste(nread('wire',f).crop((left,0,seam,1080)),(0,0))
            u=(width+3)*i
            board.paste(im,(u,24))
            draw.text((u+3,1),f"f{f}   x{seam}",font=font(13),fill='#f8dbba')
            draw.line((u+seam-left,17,u+seam-left,23),fill="white",width=2)
        png(board,out/f"seam{a}.png")
    ink={}
    fn=base.landmarks
    for f in range(546,552):
        frac=r['spec']['wipe'][f-486]
        def bird_marks(frame):
            yy,xx,weights,ori=fn(frame)
            reg=regions(f)['bird']
            valid=reg[yy//4,xx//4].astype(bool)
            return yy[valid],xx[valid],weights[valid],ori[valid]
        base.landmarks=bird_marks
        try:ink[f]=align(Frame(nread('beauty',f)),Frame(nread('wire',f)),frac)
        finally:base.landmarks=fn
    atomic_json(out/'marks.json',ink)
    print("Bird alignment",[(f,d.get('global_fit'),d.get('seam_fit')) for f,d in ink.items()])
    grid('wirefold',[*range(486,516,2),521,526,532,537,540],4,'wire')
    eyes('wireEyes',486,555,'wire')
    group('wireRim',[(f,1030,859) for f in [495,509,518,530,542,549]],(404,154),3,k='wire',both=True)
    track('wireCrest',range(544,550),'A','crest',(260,136),3,k='wire',both=True)
if __name__=='__main__':
    low_priority()
    if '--visual' not in sys.argv:controls(manifest())
    if '--checks' not in sys.argv:strips()
    print(clock())
