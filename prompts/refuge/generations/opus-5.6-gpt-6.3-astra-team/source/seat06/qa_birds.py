"""Follow-up checks on REFUGE final bird plates. No scene, GPU, video or editing."""
from qa_frames import *
from qa_views import read
import qa_detail
out=HERE/"qa/birds"
qa_detail.out=out

def verify_inputs(report):
    runs={}
    wanted=set()
    for tag,kind,a,b in (('macroA2','beauty',1,1),('wide','beauty',486,509),('birds','wire',486,555),('birds','beauty',539,693),('birds_end','beauty',694,720)):
        c=ROOT/'seat10/out'/tag
        entries=[json.loads(t.split("S10 FRAME ")[1]) for file in c.glob("final_*.log") for t in file.read_text(encoding="utf-8-sig",errors="replace").splitlines() if t.startswith("S10 FRAME ")]
        chunk=[p for p in entries if a<=p['f']<=b and p['kind']==kind]
        assert sorted(p['f'] for p in chunk)==list(range(a,b+1))
        camera=json.loads((c/'camera.json').read_text(encoding='utf-8-sig'))
        wipe=json.loads((c/'scene.json').read_text(encoding='utf-8-sig'))['wipe']
        same={}
        for p in chunk:
            f=p['f']
            final=ROOT/f'frames/{kind}/{f:04d}.png'
            src=Path(p['path'])
            if src!=final:
                assert tag=='birds_end' and src==c/'staged'/kind/f'{f:04d}.png'
                digest=hashlib.sha256(src.read_bytes()).hexdigest()
                assert digest==hashlib.sha256(final.read_bytes()).hexdigest()
                same[f]=digest
            if f==1:
                prior=json.loads((HERE/'qa/opening/report.json').read_text())
                assert Frame(verify(final,(1920,1080))).stats()==prior['frames'][kind]['1']
            else:
                assert report['stamps'][kind][str(f)]==[final.stat().st_size,final.stat().st_mtime_ns]
                assert report['spec']['wipe'][f-486]==wipe[f-1]
                wanted.add((kind,f))
        runs[tag+' '+kind]=dict(start=a,end=b,count=len(chunk),logged_seconds=round(sum(p['seconds'] for p in chunk),2),staged_sha256=same)
    assert wanted==set((k,int(f)) for k in KINDS for f in report['stamps'][k])
    cam0,cam1=[json.loads((ROOT/'seat10/out'/t/'camera.json').read_text(encoding='utf-8-sig')) for t in ['birds','birds_end']]
    assert cam0['frames'][538:]==cam1['frames'][538:]
    print("Validated",len(wanted),"plates and opening. Staged matches",len(same),"camera matches.")
    atomic_json(out/'sources.json',runs)

def by_region(name,start,stop,regions):
    stats={}
    for f in range(start,stop+1):
        y=np.asarray(read("beauty",f).convert("L"))
        stats[f]={"full":round(float(y.mean()),3)}
        for k,(x0,y0,x1,y1) in regions.items():
            crop=y[y0:y1,x0:x1]
            stats[f][k]=round(float(crop.mean()),3)
    print(name, list(stats[start]))
    for f in stats:print(f,*stats[f].values())
    atomic_json(out/(name+'.json'),dict(rectangles=regions,stats=stats))

def pinpoints(report):
    rows=[]
    for f,entry in report['triples']['beauty'].items():
        if int(f)<539:continue
        data=[]
        for key in ['sparks','spots']:
            for p in entry[key]['points']:
                if p['score']<(85 if key=='sparks' else 115):continue
                if p['x']<report['spec']['wipe'][int(f)-486]*1920:continue
                if any((p['x']-x)**2+(p['y']-y)**2<25 for x,y in data):continue
                data.append((p['x'],p['y']))
                rows.append(dict(f=int(f),label="RGB "+str(p['rgb']),**p))
    rows.sort(key=lambda p:p['f'])
    atomic_json(out/'points.json',rows)
    print('SPOT COUNT',len(rows))
    for j in range(0,len(rows),18):
        qa_detail.strip("spotcheck"+str(1+j//18),rows[j:j+18],147,91,1,3)
    strong=[p for p in rows if max(p["rgb"])>=200]
    if strong:qa_detail.strip("bright",strong,35,25,5,2)

if __name__=="__main__":
    low_priority()
    d=json.loads((out/'report.json').read_text())
    verify_inputs(d)
    if "--verify" not in sys.argv:
        by_region("light",689,720,dict(lamp=(1010,421,1035,458),glass=(975,360,1080,505),left=(20,40,233,300),nest=(873,748,1095,958),gear=(361,45,665,276)))
        by_region("burst",555,580,dict(left=(30,40,314,340),nest=(819,805,1037,935),lower_right=(1590,837,1900,1050),gear=(429,46,637,293)))
        if "--spots" in sys.argv:pinpoints(d)
