from ab_review import *
import hashlib
from fractions import Fraction
assert ISFULL
safe=OUT/'refuge_safe_1448.mp4'
def audio_sig(fn):
    with av.open(str(fn)) as clip:
        a=clip.streams.audio[0]
        sig=hashlib.sha256()
        pos=0
        for fr in clip.decode(a):
            assert fr.pts*fr.time_base==Fraction(pos,48000)
            sig.update(fr.to_ndarray().tobytes())
            pos+=fr.samples
        print('audio',fn.name,sig.hexdigest(),pos,a.duration*a.time_base)
        return sig.hexdigest()
def vid(fn):
    with av.open(str(fn)) as clip:
        v=clip.streams.video[0]
        v.thread_count=3
        for f,fr in enumerate(clip.decode(v),1):
            assert fr.pts*fr.time_base==Fraction(f-1,24)
            yield f,fr
def gethash(fn):
    with fn.open('rb') as fp:
        return hashlib.file_digest(fp,'sha256').hexdigest()
def compare(a,b):
    print(a.name,gethash(a),b.name,gethash(b),flush=True)
    print('equal decoded audio',audio_sig(a)==audio_sig(b),flush=True)
    seq1={};seq2={};deltas=[];hashes=set();prev=None
    for (i,sa),(j,sb) in zip(vid(a),vid(b),strict=True):
        assert i==j
        orig=sa.to_ndarray(format='yuv420p')
        now=sb.to_ndarray(format='yuv420p')
        luma=now[:1080]
        hashes.add(hashlib.blake2b(luma,digest_size=16).digest())
        change=c.absdiff(orig,now)
        diff=0 if prev is None else c.absdiff(prev,luma).mean()
        prev=luma
        deltas.append((i,change[:1080].mean(),change[1080:].mean(),change.max(),diff,luma.mean()))
        if i in (1,32,33,34,35,38,42,46,50,52,53,54,57,68,85,98,99,508,560,567,570,619,640,685,694,701,720):
            for seq,obj in [(seq1,sa),(seq2,sb)]:
                seq[i]=c.resize(obj.to_ndarray(format='bgr24'),(600,338),interpolation=c.INTER_AREA)
    d=np.asarray(deltas)
    print('frames',len(deltas),'unique luma',len(hashes),'minimum successive diff',d[1:,4].min(),'first mean',d[0,-1])
    for i,j in [(1,33),(34,52),(53,99),(100,485),(486,720),(1,720)]:
        sub=d[i-1:j]
        print(i,j,'unchanged',np.sum(sub[:,3]==0),'mean yuv change',sub[:,1:3].mean(0),'maximum per-frame yuv mean change',sub[:,1:3].max(0),'peak at frame',int(sub[:,1].argmax()+i),'max pixel',sub[:,3].max(),'peak motion',sub[:,4].max())
    changed=d[d[:,1]>.5,0]
    print('luma mean absdiff >0.5',len(changed),changed[:40])
    np.savetxt(save/'new_export.csv',d,header='f,delta_Y,delta_C,max_pixel_diff,temporal_delta,new_mean_Y',fmt='%.5f',delimiter=',')
    grid(seq2,'new_drop',[1,32,33,34,35,38,42,46,50,52,53,54],3,410)
    grid(seq2,'new_verify',[57,68,85,98,99,508,560,567,570,619,640,685,694,701,720],3,390)
    print('verified',gethash(b))
compare(safe,source)
