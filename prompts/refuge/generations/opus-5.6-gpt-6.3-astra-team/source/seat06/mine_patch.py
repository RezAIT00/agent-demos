"""Masked signed correction only. No replacement of the native beauty or wire assets."""
from qa_frames import *
from qa_views import read
out=HERE/'mine'
delivery=ROOT/'frames/mine17'
wipe=json.loads((ROOT/'seat10/out/wide/scene.json').read_text())["wipe"]
def get(f):
    d=json.loads((out/f'{f:04d}.json').read_text())
    x,y=d['origin']
    a,b=[np.array(Image.open(out/f'{f:04d}{t}.png').convert('RGB'),dtype=float) for t in 'ab']
    center=np.array(d['center'])
    xy=np.stack((d['ex']-center,d['ez']-center)).T/10.
    yy,xx=np.mgrid[y:y+80,x:x+96]
    u,v=np.linalg.solve(xy,(np.array([xx,yy]).reshape(2,-1)+.5-center[:,None])).reshape(2,80,96)
    rad=np.hypot((u+.3)/17.7,(v+1.4)/11.5)
    q=np.clip((1.-rad)/.35,0,1)
    t=max(0.,min(1.,(f-158)/7.))
    weight=t*t*(3-2*t)
    mask=q*q*(3-2*q)*weight
    mask[xx<round(wipe[f-1]*1920)]=0
    raw=read("beauty",f)
    src=np.array(raw.crop((x,y,x+96,y+80)),float)
    adj=np.clip(np.rint(src+(b-a)*mask[:,:,None]),0,255).astype('uint8')
    result=raw.copy()
    result.paste(Image.fromarray(adj),(x,y))
    diff=adj-src
    ny,nx=np.where(np.any(diff!=0,axis=2))
    info=dict(f=f,strength=round(weight,5),x=round(float(center[0]),2),y=round(float(center[1]),2),pixels=len(nx),peak=float(abs(diff).max()),brightness=round(float(diff.mean(axis=2).sum()),2),mae=round(float(abs(src-a).mean()),2))
    if len(nx):info['rect']=[int(nx.min()+x),int(ny.min()+y),int(nx.max()+x),int(ny.max()+y)]
    return raw,result,info
def compare(frames,name,dim=(406,215),scale=1):
    w,h=dim
    board=Image.new("RGB",(2*w*scale+10,(h*scale+26)*len(frames)),"#12171e")
    draw=ImageDraw.Draw(board)
    for i,f in enumerate(frames):
        orig,fixed,d=get(f);print(d)
        for j,im in enumerate((orig,fixed)):
            x=max(0,min(1920-w,int(d['x']-.45*w)));y=int(d['y']-.77*h)
            tile=im.crop((x,y,x+w,y+h))
            dx,dy=j*(5+w*scale),(h*scale+26)*i
            draw.text((dx+7,dy+3),f"f{f}   "+["Original","Repaired"][j]+f"    {scale}x",font=font(15),fill="#e8d9ac")
            board.paste(tile.resize((w*scale,h*scale),Image.Resampling.NEAREST),(dx,dy+23))
    png(board,out/f'{name}.png')
def publish(frames):
    delivery.mkdir(exist_ok=True)
    for f in frames:
        name=f'{f:04d}.png'
        if (delivery/name).is_file():continue
        original,output,info=get(f)
        if info['pixels']<1:continue
        png(output,delivery/name)
        atomic_json(out/f'{f:04d}_diff.json',info)
        print(info,flush=True)
if __name__=="__main__":
    low_priority()
    compare([181,240],'test')
    compare([181,240],'test4',(240,76),4)
