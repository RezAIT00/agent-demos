"""Publish byte-checked replacement plates without touching any source frames."""
from mine_patch import get,delivery,out,ROOT,HERE,wipe
from qa_frames import Image,ImageDraw,np,verify,font,png,low_priority,clock,atomic_json
import time,os,json,io,hashlib,sys
def chunks(data):
    i=8
    while i<len(data):
        n=int.from_bytes(data[i:i+4],"big")+12
        yield data[i+4:i+8],data[i:i+n]
        i+=n
def encode(original,target):
    # Keep source ancillary chunks including sRGB, gAMA, cHRM and resolution.
    src=original.read_bytes()
    buf=io.BytesIO()
    target.save(buf,format="PNG",compress_level=2)
    decoded=list(chunks(buf.getvalue()))
    assert list(chunks(src))[0]==decoded[0]
    ret=bytearray(src[:8])
    added=False
    for kind,chunk in chunks(src):
        if kind==b'IDAT':
            if not added:
                ret.extend(b"".join(part for k,part in decoded if k==b'IDAT'))
                added=True
        else:ret.extend(chunk)
    return ret
def deliver(f):
    idx=f'{f:04d}'
    src=ROOT/'frames/beauty'/f'{idx}.png'
    name=delivery/src.name
    tmp=delivery/(idx+'.part')
    meta=json.loads((out/f'{idx}.json').read_text())
    raw,patch,info=get(f)
    candidate=encode(src,patch)
    tmp.write_bytes(candidate)
    chk=verify(tmp,(1920,1080))
    assert chk.tobytes()==patch.tobytes()
    nx,ny,ex,ey=info['rect']
    assert nx>=round(wipe[f-1]*1920)
    assert info['mae']<5. and info['pixels']<790 and info['pixels']>=50,info
    diff=np.any(np.asarray(chk)!=np.asarray(raw),axis=-1)
    ix,iy=np.where(diff)[::-1]
    assert len(ix)==info['pixels']
    centre=np.array(meta['center'])
    jac=np.stack((meta['ex']-centre,meta['ez']-centre)).T/10.
    u,v=np.linalg.solve(jac,np.array([ix+.5,iy+.5])-centre[:,None])
    assert np.max(np.hypot((u+.3)/17.7,(v+1.4)/11.5))<=1.
    info['corrected_area']=round(info['brightness']/abs(np.linalg.det(jac)),2)
    info['sha256']=hashlib.sha256(candidate).hexdigest()
    atomic_json(out/(idx+'_diff.json'),info)
    os.replace(tmp,name)
    return info

def main():
    low_priority()
    delivery.mkdir(exist_ok=True)
    wanted=set(range(159,270))
    while wanted and clock()<'15:13:55':
        found=[f for f in sorted(wanted) if (out/f'{f:04d}.json').is_file()]
        if not found:
            time.sleep(1.)
            continue
        for f in found:
            if not (delivery/f'{f:04d}.png').exists():
                result=deliver(f)
                print(clock(),f,result['pixels'],result['mae'],result['corrected_area'],flush=True)
            wanted.remove(f)
        if '--once' in sys.argv:break
    print(clock(),'missing',sorted(wanted))
    if not wanted:
        listing=sorted(int(p.stem) for p in delivery.glob('*.png'))
        assert listing==list(range(159,270))
        (HERE/'mine17_frames.txt').write_text(''.join(f'{f}\n' for f in listing),encoding='ascii')
if __name__=="__main__":main()
