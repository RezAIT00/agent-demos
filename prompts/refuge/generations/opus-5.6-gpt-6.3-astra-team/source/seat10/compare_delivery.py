"""Compare 720 native decoded pictures to their correct RGB sources, including every transition."""
from film2 import *
from make_film import contact
from shimmer import sheet
from statistics import mean,median
APPROVED='e01a67349ba9948ff321a79cc15bf7b2a4e9a0a836932daafd7c3fd12981e1d7'
def compare():
    assert sha(OUTPUT)==APPROVED and OUTPUT.stat().st_size==121330233
    assert read(OUT/'refuge_v2_check.json')['passed']
    found,records,index=full_sources()
    assert read(OUT/'refuge_v2_frames.json')==records
    joins=[159,270,486,556]
    views=[n for f in joins for n in range(f-2,f+2)]
    pictures={};snap=[];rows=[]
    # Read uncompressed RGB from a limited-range Rec.709 decode. No encoding.
    args=['ffmpeg','-v','error','-xerror','-threads','6','-filter_threads','3','-i',str(OUTPUT),'-map','0:v:0',
          '-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24','-f','rawvideo','-threads','1','pipe:1']
    def error(a,b):return round(sum(cv2.mean(cv2.absdiff(a,b))[:3])/3,5)
    start=time.monotonic()
    with CACHE.open('rb') as cache,subprocess.Popen(args,stdout=subprocess.PIPE,bufsize=8*1024*1024) as proc:
        lookup=supply(index,cache)
        for f in range(1,721):
            buf=proc.stdout.read(FRAME_SIZE)
            assert len(buf)==FRAME_SIZE,f
            rgb=np.frombuffer(buf,np.uint8).reshape((1080,1920,3))
            desired=lookup(f)
            if desired is None:
                model,paths=found[f]
                desired=model.composite(f,*[load_frame(paths[k]) if k in paths else None for k in ('beauty','wire')])
            # Full resolution pixel error and motion continuity against original composites.
            mae=error(rgb,desired)
            psnr=round(cv2.PSNR(rgb,desired),3)
            small=cv2.resize(rgb,(480,270),interpolation=cv2.INTER_AREA)
            ref=cv2.resize(desired,(480,270),interpolation=cv2.INTER_AREA)
            row=dict(f=f,mae=mae,psnr=psnr,small_mae=error(small,ref))
            if f>1:
                row.update(dec_delta=error(small,last),src_delta=error(ref,lastref),vs_prior=error(small,lastref))
                rows[-1]['vs_next']=error(last,ref)
            last=small;lastref=ref
            if f in STILLS:pictures[f]=small
            if f in views:snap.append(cv2.resize(rgb,(354,199),interpolation=cv2.INTER_AREA))
            rows.append(row)
            if f%120==0:print(f,'checked,',round(time.monotonic()-start,2),'s',flush=True)
        assert not proc.stdout.read(1)
        assert proc.wait()==0
    save_rgb(OUT/'refuge_v2_decoded_sheet.jpg',contact(pictures))
    sheet(snap,views,4,D/'joins.jpg')
    bad=[r['f'] for r in rows if r['mae']>6 or r['psnr']<27 or r['small_mae']>3]
    shifted=[r['f'] for r in rows if r['small_mae']>=min(r.get('vs_prior',1.e6),r.get('vs_next',1.e6))]
    transitions=[]
    for f in joins:
        r=rows[f-1]
        transitions.append(dict(r,adjacent_median=median([rows[i-1]['dec_delta'] for i in range(f-4,f+5) if i!=f])))
    result=dict(sha256=sha(OUTPUT),decoded=len(rows),mean_mae=round(mean(r['mae'] for r in rows),5),
        max_mae=max(rows,key=lambda r:r['mae']),min_psnr=min(rows,key=lambda r:r['psnr']),suspicious=bad,
        possibly_shifted=shifted,transitions=transitions,sheet_sha256=sha(OUT/'refuge_v2_decoded_sheet.jpg'))
    print(json.dumps(result,indent=1))
    (D/'all_frames.json').write_text(json.dumps(rows,indent=1))
    (D/'vs_sources.json').write_text(json.dumps(result,indent=1))
    assert not bad and not shifted
    assert all(abs(r['src_delta']-r['dec_delta'])<.5 for r in transitions)
if __name__=='__main__':compare()
