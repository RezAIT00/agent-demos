"""Read Cycles data PNGs. Shade the sampled edges, attenuate subpixel detail and pick silhouettes."""
import sys,os,json
from pathlib import Path
import cv2,numpy as np
cv2.setNumThreads(3)
# Palette is RGB in display space.
BASE=np.float32([
[14,19,27],[22,33,46],[40,39,36],[44,32,30],[22,37,34],[21,33,36],[21,57,93],[106,54,25],
[15,25,36],[39,54,67],[18,27,37],[34,31,29],[31,43,55]])
LINE=np.float32([
[14,19,27],[151,182,205],[215,196,134],[231,157,105],[141,190,146],[123,155,149],[91,182,255],[255,168,73],
[137,160,180],[200,222,236],[85,109,127],[194,166,121],[199,219,232]])
outline=np.float32([[154,179,199],[196,218,232],[245,222,163],[247,181,126],[172,221,171],[155,185,185],[121,214,255],[255,196,109],[152,194,221],[219,234,242],[102,127,146],[211,187,152],[217,235,243]])
def clamp(a):return np.clip(a,0,1)
def ink(source,dst,frame):
    data=cv2.imread(str(source),cv2.IMREAD_UNCHANGED)
    if data is None or data.dtype!=np.uint16:raise RuntimeError('Expected Raw 16-bit PNG')
    h,w=data.shape[:2]
    code,dep,wire=cv2.split(data.astype('float32')*(1/65535.))
    tags=np.clip(np.rint(code*15),0,len(BASE)-1).astype('uint8')
    # At silhouette samples Cycles mixes two tags. Resist spurious colours between families.
    med=cv2.medianBlur(tags,3)
    mixed=np.abs(code*15-tags)>.018
    unstable=(tags!=med) & ((np.abs(code*15-med)>1.7)|mixed)
    tags[unstable]=med[unstable]
    tags[(tags==0)&(code>.01)]=1
    # Legacy raw stills predate the neutral-first encoding. Use their original mapping.
    if frame:
        tags=np.uint8([0,10,5,1,4,12,11,2,3,8,9,6,7])[tags]
    # Isolated warm/azure pixels can only be mixed samples without a matching solid surface.
    for pair in ((6,7),(2,3),(8,9),(11,11)):
        chroma=(tags==pair[0])|(tags==pair[1])
        support=cv2.boxFilter((chroma&(~mixed)).astype('float32'),-1,(7,7))
        tags[chroma & (support<.24)]=5
    fg=(tags>0).astype('float32')
    # A depth step measured in log space approximates a relative distance change.
    dep=cv2.medianBlur(dep,3)
    hi=cv2.dilate(dep,None)
    lo=cv2.erode(dep,None)
    # The near side gets the strongest line. This avoids a bright fringe outside objects.
    edge=clamp((hi-dep-.00075)*375)*.92+clamp((dep-lo-.0013)*300)*.23
    edge*=fg
    # Approximate the amount of image space occupied by contours and triangle edges.
    density=cv2.boxFilter(wire,-1,(9,9))
    many=cv2.boxFilter(edge,-1,(13,13))
    crowded=clamp((density-.125)*1.58)
    # Far geometry should retain its silhouettes and recede into the navy sky.
    far=clamp((dep-.49)*4.8)
    fac=(1.-.78*far)*(1.-.83*crowded**.78)*(1.-.38*clamp(many*2.4))
    # Preserve visible variation within dense moss instead of raising the whole surface.
    relief=np.maximum(0,wire-density)*crowded**2
    intensity=clamp(wire*fac*1.08+relief*.59*(1.-far*.68))*fg
    silhouettes=clamp(edge*(1.-.8*clamp((many-.09)*2.25))*(1.-.72*far))
    silhouettes=clamp(silhouettes*.82+cv2.GaussianBlur(silhouettes,(3,3),.71)*.33)
    ground=tags==10
    intensity[ground]*=.60
    silhouettes[ground]*=.54
    result=np.empty_like(data,dtype='uint8')
    for i in range(3):
        base=BASE[:,i][tags]
        shade=base+(LINE[:,i][tags]-base)*intensity
        shade+=(outline[:,i][tags]-shade)*silhouettes
        result[:,:,2-i]=np.clip(shade+.5,0,255).astype('uint8')
    if not cv2.imwrite(str(dst),result,[cv2.IMWRITE_PNG_COMPRESSION,1]):raise IOError(str(dst))
    if os.environ.get('REFUGE_SAVE_RAW')=='1' or ('seed' in Path(dst).parts and frame in (85,300,345,520)):
        import shutil
        shutil.copyfile(source,Path(__file__).resolve().parent/'tests'/('verified_raw_%04d.png'%frame))

if __name__=='__main__':
    if len(sys.argv)>1:
        for f in map(int,sys.argv[1:]):
            d=Path(__file__).resolve().parent/'tests'
            ink(d/('raw_%04d.png'%f),d/('ink_%04d.png'%f),0)
    else:
        for line in sys.stdin:
            ink(*json.loads(line))
            print('ok',flush=True)
