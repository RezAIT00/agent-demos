"""Native-resolution CPU crops from already checked sources."""
from qa_d_deltas import *
def group(title,seq,wh,cols,k='beauty',scale=1,both=False):
    if not seq:return
    w,h=wh
    S=w*scale+3;T=h*scale*(2 if both else 1)+21
    board=Image.new("RGB",(cols*S,math.ceil(len(seq)/cols)*T),"#121923")
    dr=ImageDraw.Draw(board)
    for i,rec in enumerate(seq):
        f,x,y=rec[:3]
        text=f"{f}"+(str(rec[3]) if len(rec)>3 else "")
        u,v=(i%cols)*S,(i//cols)*T
        dx=max(0,min(1920-w,x-w//2));dy=max(0,min(1080-h,y-h//2))
        dr.text((u+3,v+1),text,font=font(13),fill="#f9d78d")
        for j,path in enumerate(([k,'birds2/'+k] if both else ['birds2/'+k])):
            tile=read(path,f).crop((dx,dy,dx+w,dy+h))
            if scale!=1:tile=tile.resize((w*scale,h*scale),Image.Resampling.NEAREST)
            board.paste(tile,(u,v+18+j*h*scale))
    png(board,out/(title+'.png'))
def track(title,ids,w,part,wh=(226,136),cols=6,**kw):
    group(title,[(f,*pose[f][w][part]) for f in ids if w in pose[f]],wh,cols,**kw)
def eyes(title,a,b,k="beauty"):
    # One row per blink. Use the driven values from the evaluated birds2 rig.
    rows=[]
    w,h=124,84
    for which in "AB":
        bl=[f for f,x in pose.items() if which in x and x[which]['blink']>.04]
        for f in bl:
            if f-1 in bl or f<a or f>b:continue
            n=f
            while n+1 in bl:n+=1
            rows.append((f,which,list(range(f-1,min(n+2,b+1)))))
    if not rows:return
    block=7*(w+2)+30
    cols=2 if len(rows)>5 else 1
    board=Image.new("RGB",(block*cols,math.ceil(len(rows)/cols)*(h+22)),"#111921")
    dr=ImageDraw.Draw(board)
    for i,(start,which,frames) in enumerate(sorted(rows)):
        u,v=i%cols*block,i//cols*(h+22)
        dr.text((u+4,v+39),which,font=font(17),fill='#e6d2a2')
        for j,f in enumerate(frames):
            q=pose[f][which]
            x,y=q['eye']
            u0=u+23+j*(w+2)
            dr.text((u0,v+1),f"{f}    {q['blink']:.2f}",font=font(13),fill='#b7dceb' if q['blink']<.95 else '#e1b749')
            im=nread(k,f).crop((x-w//2,y-h//2,x+w//2,y+h//2))
            board.paste(im,(u0,v+19))
    png(board,out/f'{title}.png')
def grid(title,ids,cols=4,kind='beauty'):
    w=1440//cols
    h=round(w*9/16)
    board=Image.new("RGB",(w*cols,math.ceil(len(ids)/cols)*h),"#111921");dr=ImageDraw.Draw(board)
    for i,f in enumerate(ids):
        x=i%cols*w;y=i//cols*h
        board.paste(nread(kind,f).resize((w,h),Image.Resampling.LANCZOS),(x,y))
        dr.text((x+4,y+2),str(f),font=font(13),stroke_width=2,stroke_fill="#0b1019",fill='#f7dab3')
    png(board,out/f'{title}.png')
def sweep(name,hits,width=200,height=112,cols=2,both=False,k='beauty'):
    seq=[]
    for p in hits:
        for t in (p['f']-1,p['f'],p['f']+1):seq.append((t,p['x'],p['y'],f"   ({p['x']}, {p['y']})" if t==p['f'] else ""))
    group(name,seq,(width,height),cols*3,k,both=both)
def spots(name,a,b,threshold=65,**kwargs):
    d=open_set()
    hits=sorted([p for j,items in d['spark'].items() if a<=int(j)<=b for p in items if p['score']>=threshold and 539<p['f']<720],key=lambda p:-p['score'])
    sweep(name,hits[:18],**kwargs)
if __name__=='__main__':low_priority()
