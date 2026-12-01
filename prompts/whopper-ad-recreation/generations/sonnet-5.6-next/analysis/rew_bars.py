import numpy as np, cv2, json
MAP={304:303,305:302,306:302,307:302,308:301,309:300,310:299,311:298,312:297,313:296,314:295,315:294,316:293,317:292,318:290,319:289,320:287,321:286,322:284,323:282,324:280,325:279,326:277,327:275,328:273,329:272,330:270,331:269,332:267,333:265,334:264,335:262,336:260,337:258,338:257,339:255,340:253,341:251,342:249,343:247,344:247,345:247}
def load(f): return cv2.imread('frames/f%04d.png'%(f+1)).astype(np.float32)
bars={}
for f,s in MAP.items():
    a=load(f); b=load(s)
    # bars are flat grey veils: low saturation, mid luminance, and different from the source
    mx=a.max(2); mn=a.min(2); L=a.mean(2)
    greyish=((mx-mn)<38)&(L>70)&(L<175)
    diff=np.abs(a-b).mean(2)>14
    m=(greyish&diff).astype(np.float32)
    m[60:200,1430:1800]=0
    if f>=338: m[:,1820:]=0
    row=m.mean(1)
    row=np.convolve(row,np.ones(7)/7,'same')
    segs=[];y=0
    while y<1080:
        if row[y]>0.16:
            y0=y
            while y<1080 and row[y]>0.10: y+=1
            if y-y0>=10:
                cols=m[y0:y].mean(0); cols=np.convolve(cols,np.ones(81)/81,'same'); xs=np.where(cols>0.18)[0]
                if len(xs)>150: segs.append([int(y0),int(y),int(xs.min()),int(xs.max()),round(float(row[y0:y].mean()),2)])
        y+=1
    bars[f]={'src':s,'bars':segs}
    print(f,s,segs)
json.dump(bars,open('../project/src/data/rew.json','w'),separators=(',',':'))
