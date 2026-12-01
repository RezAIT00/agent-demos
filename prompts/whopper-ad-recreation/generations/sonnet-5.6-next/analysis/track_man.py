import cv2, numpy as np, json
g=lambda f: cv2.imread('frames/f%04d.png'%(f+1),0)
PATCH={'head':(1000,250,1200,420),'hands':(790,640,1010,800),'bg':(200,330,520,500),'shirt':(1480,620,1740,900)}
out={}
for name,(x0,y0,x1,y1) in PATCH.items():
    res={546:(0.0,0.0)}
    for rng_ in (range(547,572), range(545,527,-1)):
        pos=(x0,y0); tmpl=g(546)[y0:y1,x0:x1]; 
        for f in rng_:
            im=g(f); sx,sy=pos; pad=48
            X0=max(0,sx-pad); Y0=max(0,sy-pad); roi=im[Y0:sy+(y1-y0)+pad, X0:sx+(x1-x0)+pad]
            r=cv2.matchTemplate(roi,tmpl,cv2.TM_CCOEFF_NORMED); _,mx,_,loc=cv2.minMaxLoc(r)
            pos=(X0+loc[0],Y0+loc[1]); res[f]=(float(pos[0]-x0),float(pos[1]-y0))
            if abs(f-546)%6==0 and mx>0.5:   # refresh the template to follow slow changes
                x0n,y0n=x0,y0
    out[name]={str(k):res[k] for k in sorted(res)}
    print(name,[(k,res[k]) for k in sorted(res) if k%4==0])
json.dump(out,open('../project/src/data/man.json','w'),separators=(',',':'))
