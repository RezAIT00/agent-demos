"""Small, bright, isolated clusters. Include first/last frames using the available neighbours."""
from qa_frames import *
from qa_views import read
out=HERE/"qa/birds"

@lru_cache(6)
def load(f):
    return np.asarray(read("beauty",f).convert("L"))
def bright(f,others,split):
    raw=load(f)
    y,x=np.where(raw>=183)
    sel=(x>=split)
    y,x=y[sel],x[sel]
    # Brighter than the eight immediate neighbours, or a tiny cluster above the surrounding 5x5.
    base=raw[y,x].astype(np.int16)
    def mask(y,x,r):
        j,i=np.mgrid[-r:r+1,-r:r+1]
        return (y[:,None]+j.ravel()).clip(0,1079),(x[:,None]+i.ravel()).clip(0,1919)
    g5=raw[mask(y,x,2)]
    candidate=(base==g5.max(axis=1))&(base-g5.mean(axis=1)>55)&((g5>=base[:,None]-35).sum(axis=1)<=5)
    x,y,base,g5=[v[candidate] for v in (x,y,base,g5)]
    g9=mask(y,x,4)
    max_before_or_after=np.maximum.reduce([load(t)[g9].max(axis=1) for t in others])
    score=np.minimum(base-max_before_or_after,base-g5.mean(axis=1))
    hits=[]
    for i in np.argsort(-score):
        if score[i]<60:break
        if any(abs(h["x"]-x[i])+abs(h["y"]-y[i])<10 for h in hits):continue
        hits.append(dict(f=f,x=int(x[i]),y=int(y[i]),peak=int(base[i]),max_other=int(max_before_or_after[i]),
                 mean5=round(float(g5[i].mean()),2),score=round(float(score[i]),2)))
    return hits

def main():
    low_priority()
    data=json.loads((out/'report.json').read_text())
    scans=[]
    pins=[]
    for f in [1,2]+list(range(539,721)):
        others={1:[2,3],2:[1,3],539:[540,541],720:[718,719]}.get(f,[f-1,f+1])
        split=0 if f<=2 else round(data["spec"]["wipe"][f-486]*1920)
        found=bright(f,others,split)
        scans.append(dict(f=f,adjacent=others,x_start=split,points=found))
        pins+=found
    pins.sort(key=lambda p:-p["score"])
    print(len(pins),pins[:12])
    atomic_json(out/'pins.json',scans)
    for j in range(0,min(72,len(pins)),18):
        board=Image.new("RGB",(3*464,math.ceil(len(pins[j:j+18])/3)*123),"#12171d")
        draw=ImageDraw.Draw(board)
        for i,p in enumerate(pins[j:j+18]):
            f,x,y=p['f'],p['x'],p['y']
            u,v=i%3*464,i//3*123
            draw.text((u+3,v+1),f"f{f} ({x}, {y}) Y {p['peak']}  other {p['max_other']}",font=font(13),fill="#fcda9e")
            for n,t in enumerate([f-1,f,f+1]):
                if 1<=t<=720 and t!=538:
                    board.paste(read("beauty",t).crop((x-76,y-50,x+76,y+50)),(u+n*154,v+19))
        png(board,out/f"pin_sweep{1+j//18}.png")
if __name__=="__main__":main()
