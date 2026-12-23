"""Copy AVC and AAC packets, retag AVC VUI and MP4 metadata, check decoded YUV and RGB."""
import argparse,json,subprocess,sys,hashlib,struct
from pathlib import Path
import av,numpy as np
def probe(p):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=codec_name,color_range,color_space,color_transfer,color_primaries,width,height,nb_frames','-of','json',str(p)]))
    return info['streams'][0]
def colour(src,dst,report,verify_only=False):
    assert src.resolve()!=dst.resolve()
    if not verify_only:
        subprocess.run(['ffmpeg','-v','error','-threads','4','-y','-i',str(src),'-map','0:v:0','-map','0:a:0','-c','copy',
            '-bsf:v','h264_metadata=video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
            '-colorspace','bt709','-color_range','tv','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart+write_colr',str(dst)],check=True)
    metadata=probe(dst)
    print('AVC and colour tags',metadata,flush=True)
    assert metadata['color_range']=='tv' and all(metadata[k]=='bt709' for k in ('color_primaries','color_transfer','color_space'))
    with dst.open('rb') as f:head=f.read(256*1024)
    k=head.index(b'colrnclx')
    nclx=struct.unpack_from('>HHHB',head,k+8)
    print('MP4 nclx',nclx,flush=True)
    assert nclx==(1,1,1,0),nclx
    count=0;errors=[];rgb=[];h=hashlib.sha256()
    with av.open(str(src)) as a,av.open(str(dst)) as b:
        a.streams.video[0].thread_count=3;b.streams.video[0].thread_count=3
        va=a.decode(video=0);vb=b.decode(video=0)
        from itertools import zip_longest
        for count,(x,y) in enumerate(zip_longest(va,vb),1):
            assert x is not None and y is not None and x.time==y.time
            left=x.to_ndarray(format='yuv420p')
            right=y.to_ndarray(format='yuv420p')
            if not np.array_equal(left,right):errors.append(count)
            h.update(right)
            if count in (1,32,34,42,46,52,85,181,311,380,485,520,545,568,689,694,712,720):
                if not np.array_equal(x.to_ndarray(format='rgb24'),y.to_ndarray(format='rgb24')):rgb.append(count)
    data=dict(before=probe(src),after=metadata,nclx=nclx,decoded=count,changed_yuv=errors,changed_rgb_spots=rgb,picture_digest=h.hexdigest())
    report.write_text(json.dumps(data,indent=2))
    print('Compared',count,'native decoded YUV frames. Changed frames',len(errors),'RGB spot mismatches',rgb,flush=True)
    assert count==720 and not errors and not rgb
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('src',type=Path);p.add_argument('dst',type=Path);p.add_argument('report',type=Path);p.add_argument('--verify-only',action='store_true')
    colour(**vars(p.parse_args()))
