"""Publish a checked candidate by file replacement. Preserve the signed-off rough and locked cut."""
import os,json,sys,hashlib,shutil,time
from pathlib import Path
from final_audit import HERE,ROOT,digest,out,final,read
stage=out/'candidate'
safe=out/'refuge_safe_1448.mp4'
approved='8c01e936fd5c2fec4a318604a7d3aa91e73d1c7fd2b063c08677475b8b614187'
def replace_from(source,target):
    tmp=target.with_name('.'+target.name+'.verified')
    shutil.copyfile(source,tmp)
    assert digest(source)==digest(tmp)
    os.replace(tmp,target)
def publish():
    qc=read(stage/'refuge_check.json')
    data=read(stage/'refuge_final_audit.json')
    assert qc['passed'] and all(qc['checks'].values()) and qc['decoded']==720
    assert data['drops256']==[34,52] and data['frames']==720
    cols=read(stage/'refuge_colour.json')
    assert cols['decoded']==720 and not cols['changed_yuv'] and not cols['changed_rgb_spots']
    assert cols['nclx']==[1,1,1,0]
    caps=read(stage/'type'/'decoded.json')
    assert caps['hose']['res']['0.5'][2]>=36 and caps['flinch']['res']['0.5'][2]>=39
    film=final/'refuge.mp4'
    sheet=final/'contact_sheet.jpg'
    assert digest(safe)==approved==digest(film)
    assert digest(final/'refuge_v1.mp4')==data['rough_cut_sha256']
    assert digest(final/'CREDITS.md')==data['files']['CREDITS.md']
    for key in (film.name,sheet.name):
        assert digest(stage/key)==data['files'][key]
    meta=out/'approved_1448_metadata'
    meta.mkdir(exist_ok=True)
    for name in ('refuge_check.json','refuge_final_audit.json','refuge_frames.json','refuge_ffmpeg.log'):
        if not (meta/name).exists():shutil.copy2(out/name,meta/name)
    if not (meta/sheet.name).exists():shutil.copy2(sheet,meta/sheet.name)
    # All validation completed before making either file visible under final/.
    replace_from(stage/film.name,film)
    try:
        replace_from(stage/sheet.name,sheet)
    except BaseException:
        replace_from(safe,film)
        raise
    for name in ('refuge_check.json','refuge_final_audit.json','refuge_frames.json','refuge_ffmpeg.log','refuge_colour.json'):
        replace_from(stage/name,out/name)
    for p in (stage/'type').glob('decoded*'):
        replace_from(p,out/'type'/p.name)
    assert digest(film)==data['files'][film.name]
    assert digest(sheet)==data['files'][sheet.name]
    assert digest(safe)==approved
    print(time.strftime('%X'),'Verified final film',digest(film),film.stat().st_size)
if __name__=='__main__':publish()
