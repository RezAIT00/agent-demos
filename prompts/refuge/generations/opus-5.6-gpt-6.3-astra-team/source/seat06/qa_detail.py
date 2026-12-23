"""Review native and nearest-pixel crops of the wide picture check."""
from qa_frames import *
from qa_views import read
out=HERE/"qa/wide"

def strip(name,rows,w=136,h=86,zoom=1,cols=2,k="beauty"):
    tw=w*zoom*3+14
    th=h*zoom+25
    canvas=Image.new("RGB",(tw*cols,th*math.ceil(len(rows)/cols)),"#111518")
    draw=ImageDraw.Draw(canvas)
    for j,item in enumerate(rows):
        x,y,f=item['x'],item['y'],int(item['f'])
        label=item["label"]
        flow=item['flow']
        u,v=(j%cols)*tw,(j//cols)*th
        draw.text((u+4,v+2),f"f{f}  ({x},{y})   {label}   {zoom}x",font=font(14),fill="#f6d09c")
        for i,(g,(dy,dx)) in enumerate(zip([f-1,f,f+1],[flow[0],(0,0),flow[1]])):
            xx,yy=x+dx-w//2,y+dy-h//2
            p=read(k,g).crop((xx,yy,xx+w,yy+h))
            if zoom>1:p=p.resize((w*zoom,h*zoom),Image.Resampling.NEAREST)
            canvas.paste(p,(u+i*(w*zoom+2)+2,v+22))
            if i==1 and k=="beauty":
                lum=np.asarray(p.convert('L'))[::zoom,::zoom]
                core=lum[h//2-2:h//2+3,w//2-2:w//2+3]
                if zoom>1:print(f,x,y,'5x5 at or above Y180 / Y220',int((core>=180).sum()),int((core>=220).sum()),'peak',int(core.max()))
    png(canvas,out/(name+'.png'))
def wide():
    data=json.loads((out/"report.json").read_text())
    rows=[]
    for f in (117,119,121,129,200,373,394,417,420,425,434,205):
        items=data['triples']['beauty'][str(f)]['spots']['points']
        rows.append(dict(f=f,label='RGB '+str(items[0]['rgb']),**items[0]))
    strip("spark_detail",rows,31,21,6)
    foliage=json.loads((out/'foliage.json').read_text())
    rows=[]
    for zone in ('left leaves','right leaves','left grass','centre grass'):
        top=sorted([q[zone] for q in foliage.values() if q[zone]['kept']],key=lambda x:-x['score'])
        for point in top[:3]:rows.append(dict(label=zone,**point))
    strip("foliage_alerts",rows,198,118)
if __name__=="__main__":
    low_priority()
    wide()
