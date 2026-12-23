"""Review the upgraded opening after compression, with and without the replacement."""
from drop_compare import *
from drop_joins import properties
def gather(path):
    c=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,2])
    assert c.isOpened()
    data={}
    for f in range(1,56):
        ok,bgr=c.read()
        assert ok
        if f>=32:data[f]=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB)
    c.release()
    return data
def main():
    old=gather(HERE/'out'/'refuge_safe_1448.mp4')
    new=gather(HERE/'out'/'candidate'/'refuge.mp4')
    frames=list(new.keys());report=[]
    for f in frames:
        a=properties(old[f]);b=properties(new[f])
        report.append(dict(f=f,before=a,after=b,drift=round(b['frame']-a['frame'],4)))
    (d/'encoded_joins.json').write_text(json.dumps(report,indent=1))
    print('Max mean drift',max(abs(r['drift']) for r in report))
    sheet([cv2.resize(new[f],(278,156),interpolation=cv2.INTER_AREA) for f in frames],frames,6,d/'decoded.jpg')
    sel=[33,34,52,53]
    sheet([new[f][132:552,765:1385] for f in sel],sel,2,d/'encoded_boundary.png')
    sel=[42,46]
    sheet([a[f][65:555,1210:1830] for f in sel for a in (old,new)],[42,42,46,46],2,d/'encoded_center.png')
if __name__=='__main__':main()
