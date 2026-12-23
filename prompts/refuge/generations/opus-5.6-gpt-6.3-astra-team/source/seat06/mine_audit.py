"""CPU-only final continuity check for the tracked MINE 17 repair."""
from mine_patch import *
import hashlib
def audit():
    low_priority()
    expected=list(range(159,270))
    names=sorted(delivery.glob("*.png"))
    frames=[int(p.stem) for p in names]
    if not frames:raise ValueError("no frames")
    memo=[]
    w,h=188,66
    board=Image.new("RGB",(8*w,14*h),"#111820")
    draw=ImageDraw.Draw(board)
    for f,p in zip(frames,names):
        d=json.loads((out/f"{f:04d}_diff.json").read_text())
        assert d['f']==f and d['sha256']==hashlib.sha256(p.read_bytes()).hexdigest(), f
        assert 0<=d['mae']<5 and d["rect"][0]>=round(1920*wipe[f-1]), f
        z=max(0.,min(1.,(f-158)/7.))
        assert round(z*z*(3.-2.*z),5)==d['strength'], f
        memo.append(d)
        x=max(0,int(d['x'])-141)
        y=int(d['y'])-32
        tile=read('mine17',f).crop((x,y,x+w-2,y+h-2))
        l,t=(f-159)%8*w,(f-159)//8*h
        board.paste(tile,(l,t))
        draw.rectangle((l,t+h-17,l+30,t+h-2),fill="#10161c")
        draw.text((l+3,t+h-17),str(f),font=font(12),fill="#e9d198")
    png(board,out/'audit.png')
    fully=[d for d in memo if d['f']>=165]
    for key in ('pixels','peak','mae','corrected_area'):
        q=[d[key] for d in fully]
        print(key,'minimum mean maximum',min(q),round(np.mean(q),2),max(q))
    ratios=[(abs(b['corrected_area']/a['corrected_area']-1),b['f']) for a,b in zip(fully,fully[1:]) if a['f']+1==b['f']]
    print('Largest differences in area', sorted(ratios, reverse=True)[:5])
    print('Visibility ramp',[(d['f'],d['strength'],d['corrected_area']) for d in memo[:7]])
    print('Last exposed frame',memo[-1])
    if frames==expected:
        assert [int(v) for v in (HERE/'mine17_frames.txt').read_text().splitlines()]==expected
        assert len(list(delivery.iterdir()))==len(frames)
        print('Checked',len(frames),'frames against delivery list and hashes')
    else:print("Missing",sorted(set(expected)-set(frames)))
if __name__=="__main__":audit()
