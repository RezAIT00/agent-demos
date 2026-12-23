import sys,numpy as np;sys.path.insert(0,'countries/us/scripts')
from PIL import Image,ImageDraw
def topo(z,x0,x1,y0,y1,out,paths=(),pts=(),s=3,H=.5,lab=20):
    a=z[int(y0/H):int(y1/H)+1,int((x0+520)/H):int((x1+520)/H)+1];gy,gx=np.gradient(a,H);sh=np.clip((-gx*.6+gy*.3+.7)/np.sqrt(1+gx**2+gy**2)/1.0,0,1)*.75+.2
    lv=[-150,-128,-122,-112,-104,-74,-63,-41,-31,-15,-9,0,10];cl=[(60,52,55),(120,78,50),(118,116,80),(120,90,60),(168,72,40),(150,84,50),(160,82,44),(140,50,34),(205,178,130),(160,130,95),(190,170,140),(150,128,90),(150,128,90)]
    rgb=np.stack([np.interp(a,lv,[c[i] for c in cl]) for i in range(3)],-1)*sh[...,None]*1.3
    con=(np.floor(a/10)!=np.floor(np.roll(a,1,0)/10))|(np.floor(a/10)!=np.floor(np.roll(a,1,1)/10));rgb[con]*=.6
    im=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)[::-1]);k=s*H;im=im.resize((int(im.width*k),int(im.height*k)));d=ImageDraw.Draw(im);f=lambda p:((p[0]-x0)*s,(y1-p[1])*s)
    for x in range(int(np.ceil(x0/lab)*lab),int(x1),lab): d.line([f((x,y0)),f((x,y1))],fill=(255,255,255,40) if x%100==0 else (110,110,110));d.text(f((x+1,y1-1)),str(x),fill='white')
    for y in range(int(np.ceil(y0/lab)*lab),int(y1),lab): d.line([f((x0,y)),f((x1,y))],fill=(255,255,255) if y%100==0 else (110,110,110));d.text(f((x0+1,y+8)),str(y),fill='white')
    for r in(-1,1): d.line([f((r*y*np.tan(np.radians(22.5)),y)) for y in(y0,y1)],fill='cyan',width=3)
    for P,c in paths: d.line([f(p) for p in P],fill=c,width=3)
    for p,t in pts: q=f(p);d.ellipse((q[0]-4,q[1]-4,q[0]+4,q[1]+4),fill='yellow');d.text((q[0]+5,q[1]-5),t,fill='yellow')
    im.save(out);print(im.size)
if __name__=='__main__':
    import us_path as u
    z=np.load('countries/us/cache/height.npy');R=np.load('countries/us/cache/river.npy');pos=u.path('us',u.P,u.V,751)[0]
    topo(z,-340,340,540,900,'countries/us/cache/map.png',[(R,'blue'),(pos,'magenta')],[(pos[i],f'{751+i} {pos[i][2]:.0f}') for i in range(0,151,10)],s=2.6)
