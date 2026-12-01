import json, re, numpy as np, cv2
exec(open('trace.py').read().split("if __name__ == '__main__':")[0].replace("HERE = os.path.dirname(os.path.abspath(__file__))","HERE='.'"))
def contours(d): return [c+'Z' for c in d.split('Z') if c.strip()]
def cbox(c):
    v=[float(x) for x in re.findall(r'-?\d+\.?\d*',c)]; xs=v[0::2]; ys=v[1::2]; return min(xs),min(ys),max(xs),max(ys)
db=json.load(open(OUT))
for w in ['junior','double','whopper']:
    boxes=sorted([cbox(c) for c in contours(db[w]['d'])]); print(w,[tuple(int(v) for v in b) for b in boxes])
def pick(word,x0,x1,name):
    cs=[c for c in contours(db[word]['d']) if x0<=(cbox(c)[0]+cbox(c)[2])/2<=x1]
    bx=[cbox(c) for c in cs]
    box=[min(b[0] for b in bx),min(b[1] for b in bx),max(b[2] for b in bx),max(b[3] for b in bx)]
    save(name,{'d':''.join(cs),'box':[round(v,1) for v in box],'n':len(cs)},db[word]['frame'])
pick('whopper',1550,1780,'g_R'); pick('whopper',935,1140,'g_P'); pick('double',1194,1368,'g_L')
# T and E interiors from the outlined TRIPLE rows (frame 116): flood the cream region bounded by the red line
im=load(116)
red=((im[...,0]-im[...,1]>45)&(im[...,0]-im[...,2]>45)).astype(np.uint8)
red=cv2.dilate(red,np.ones((3,3),np.uint8))
for name,seed in [('g_Tline',(270,420)),('g_Eline',(1650,500))]:
    m=(1-red).astype(np.uint8)*255
    ff=m.copy(); msk=np.zeros((1082,1922),np.uint8)
    cv2.floodFill(ff,msk,seed,128)
    reg=(ff==128).astype(np.uint8)
    reg=cv2.dilate(reg,np.ones((5,5),np.uint8))
    ys,xs=np.where(reg); x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1
    print(name,x0,y0,x1,y1,reg.sum())
    r=trace(reg.astype(np.float32),(max(0,x0-6),max(0,y0-6),x1-x0+12,y1-y0+12),eps=2.0,corner_deg=48,min_area=2000)
    save(name,r,116)
preview(['g_Tline','g_Eline','g_R','g_P','g_L'],'crops/tr_gl.png')
pick('junior',1000,1087,'g_I')
# outline T: left half read from the visible outline, mirrored about its stem centre x=258
L=[('M',(258,356)),('L',(112,356)),('C',(92,356),(82,368),(82,388)),('L',(82,476)),('C',(82,498),(102,511),(126,510)),
   ('C',(150,509),(166,494),(168,474)),('C',(169,463),(174,458),(180,459)),('C',(186,460),(188,466),(188,476)),
   ('C',(190,560),(184,640),(171,690)),('C',(164,716),(172,729),(196,729)),('L',(258,729))]
def fmt(p): return '%.1f %.1f'%p
d='M'+fmt(L[0][1]); segs=[]; cur=L[0][1]
for s in L[1:]:
    if s[0]=='L': segs.append(('L',cur,s[1])); cur=s[1]
    else: segs.append(('C',cur,s[1],s[2],s[3])); cur=s[3]
for s in segs:
    d+= ('L'+fmt(s[2])) if s[0]=='L' else ('C%s %s %s'%(fmt(s[2]),fmt(s[3]),fmt(s[4])))
mir=lambda p:(516-p[0],p[1])
for s in reversed(segs):
    d+= ('L'+fmt(mir(s[1]))) if s[0]=='L' else ('C%s %s %s'%(fmt(mir(s[3])),fmt(mir(s[2])),fmt(mir(s[1]))))
d+='Z'
save('g_T',{'d':d,'box':[82,356,434,729],'n':1},116)
preview(['g_T','g_Eline','g_R','g_P','g_I'],'crops/tr_gl.png')
