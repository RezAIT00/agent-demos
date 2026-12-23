"""Atomic publish of the specifically approved, checked second cut. Keep the first cut intact."""
from compare_delivery import *
import tempfile,shutil
from PIL import Image
FINAL=ROOT/'final'
CREDIT='14220e16e111bdc408fd9c89ae677fbad36653df8e54447786cbfaacf829d5e8'
FILM=FINAL/'refuge.mp4'
BACKUP=FINAL/'refuge_v1.mp4'
SHEET_SRC=OUT/'refuge_v2_decoded_sheet.jpg'
SHEET_DST=FINAL/'contact_sheet.jpg'
EXPECTED={FILM,BACKUP,SHEET_DST,FINAL/'CREDITS.md'}
def stage(src,check):
    with tempfile.NamedTemporaryFile(prefix='.seat10-',dir=FINAL,suffix='.tmp',delete=False) as dst:
        tmp=Path(dst.name)
    try:
        shutil.copyfile(src,tmp)
        if sha(tmp)!=check:raise IOError('Copy verification failed for '+src.name)
        return tmp
    except BaseException:
        tmp.unlink(missing_ok=True)
        raise
def main():
    assert FINAL.resolve()==Path(r'{{FOLDER}}\final')
    assert set(FINAL.iterdir())==EXPECTED and all(not p.is_symlink() for p in EXPECTED)
    assert sha(FINAL/'CREDITS.md')==CREDIT
    assert sha(FILM)==sha(BACKUP)==OLD and sha(OUTPUT)==APPROVED
    assert OUTPUT.stat().st_size==121330233
    compare=read(D/'vs_sources.json')
    assert compare['sha256']==APPROVED and compare['decoded']==720
    assert not compare['suspicious'] and not compare['possibly_shifted']
    assert all(abs(q['src_delta']-q['dec_delta'])<.5 for q in compare['transitions'])
    assert read(OUT/'refuge_v2_check.json')['passed']
    audit=read(OUT/'refuge_v2_audit.json')
    assert audit['sha256']==APPROVED and audit['aac_same_as_v1'] and not audit['large_changes']
    opening=read(D/'opening_qa.json')
    assert opening['patches']==111 and opening['max_px']==0
    assert len(read(D/'frames_qc/images.json'))==252
    assert sha(SHEET_SRC)==compare['sheet_sha256']
    with Image.open(SHEET_SRC) as im:
        im.load();assert im.size==(1920,810)
    saved=D/'original_sheet.jpg'
    assert sha(SHEET_DST)=='9bdb4d9a176311f739d20d19266840c6bbcc7f1487e8e6fa89504cce3bbb1c14'
    shutil.copyfile(SHEET_DST,saved)
    assert sha(saved)==sha(SHEET_DST)
    movie=contact_tmp=None
    try:
        movie=stage(OUTPUT,APPROVED)
        contact_tmp=stage(SHEET_SRC,compare['sheet_sha256'])
        assert sha(FILM)==sha(BACKUP)==OLD
        os.replace(contact_tmp,SHEET_DST)
        try:os.replace(movie,FILM)
        except BaseException:
            os.replace(stage(saved,sha(saved)),SHEET_DST)
            raise
    finally:
        for p in (movie,contact_tmp):
            if p is not None:p.unlink(missing_ok=True)
    assert set(FINAL.iterdir())==EXPECTED
    expected={BACKUP:OLD,FILM:APPROVED,SHEET_DST:compare['sheet_sha256'],FINAL/'CREDITS.md':CREDIT}
    hashes={p:sha(p) for p in EXPECTED}
    assert hashes==expected
    data=dict(published=time.strftime('%Y-%m-%d %H:%M:%S'),files={p.name:digest for p,digest in hashes.items()})
    print(json.dumps(data,indent=2))
    (OUT/'refuge_v2_delivery.json').write_text(json.dumps(data,indent=2))
if __name__=='__main__': main()
