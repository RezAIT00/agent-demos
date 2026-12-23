"""Check native opening substitutions against same-frame references and their neighbors."""
from drop_compare import *
import json
from launch import valid
def properties(rgb):
    gray=luma(rgb).astype('float32')
    blur=cv2.GaussianBlur(gray,(0,0),1.25)
    sample=gray[580:1020,1440:1870]
    return dict(frame=round(float(gray.mean()),4),dark=round(float(sample.mean()),4),grain_dark=round(float((sample-blur[580:1020,1440:1870]).std()),3))
def main():
    old=[];new=[];small=[];crops=[];seq=[];report=[]
    for f in range(32,55):
        a=source(f,False);b=source(f,True) if 34<=f<=52 else a
        qa,qb=map(properties,(a,b))
        delta=luma(b).astype('float32')-luma(a)
        rec=dict(f=f,old=qa,new=qb,mean_change=round(float(delta.mean()),4),median_abs=round(float(np.median(np.abs(delta))),4),p99=round(float(np.percentile(np.abs(delta),99)),3))
        report.append(rec)
        if f in (32,33,34,35,51,52,53,54):
            seq.append(f)
            crops.append(b[83:405,782:1480])
            print(rec)
        small.append(cv2.resize(b,(292,164),interpolation=cv2.INTER_AREA))
        if f in (34,52):
            old.extend([a[145:565,810:1440],b[145:565,810:1440]])
    print('Largest same-frame absolute drift',max(abs(r['mean_change']) for r in report))
    sheet(old,[34,34,52,52],2,d/'joins_compare.png')
    sheet(crops,seq,2,d/'joins.png')
    sheet(small,list(range(32,55)),5,d/'sequence.jpg')
    (d/'joins.json').write_text(json.dumps(report,indent=1))
if __name__=='__main__': main()
