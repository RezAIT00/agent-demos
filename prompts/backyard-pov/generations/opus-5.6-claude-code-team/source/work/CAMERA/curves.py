"""Motion curves as a picture (not a video): python curves.py t0 t1 out.png"""
import sys, os, numpy as np, cv2, json
H=os.path.dirname(os.path.abspath(__file__)); d=dict(np.load(os.path.join(H,"last.npz"))); t0,t1=float(sys.argv[1]),float(sys.argv[2]); a,b=int(t0*30),int(t1*30); e=json.load(open(os.path.join(H,"..","..","core","events.json")))
q=d["Q"]; w=np.degrees(2*np.arccos(np.clip(np.abs((q[1:]*q[:-1]).sum(1)),0,1)))*30; w=np.r_[w[:1],w]
s=np.radians(d["torso"]); bx,by=d["bx"],d["by"]; lat=(d["neck"][:,0]-bx)*np.cos(s)+(d["neck"][:,1]-by)*np.sin(s); v=np.linalg.norm(np.gradient(d["neck"][:,:2],axis=0),axis=1)*30
rows=[("eye z (m)",d["eye"][:,2]),("neck z - support",d["neck"][:,2]-d["zs"]),("lateral sway (m)",lat),("neck speed m/s",v),("yaw",d["yaw"]),("pitch",d["pit"]),("roll",d["roll"]),("ang speed deg/s",w),("focus dioptre",1/d["focus"]),("lid",d["lid"])]
W=1800; h=125; im=np.full((h*len(rows),W,3),255,np.uint8)
for i,(n,y) in enumerate(rows):
    y=y[a:b]; lo,hi=y.min(),y.max(); hi=max(hi,lo+1e-6); X=np.linspace(60,W-10,len(y)); Y=h*(i+1)-8-(y-lo)/(hi-lo)*(h-26)
    for f in e["footfalls"]:
        if a<=f["contact"]<b: x=int(60+(f["contact"]-1-a)/(b-a)*(W-70)); cv2.line(im,(x,h*i),(x,h*i+h),(235,205,205) if f["foot"]=="L" else (205,205,235),1)
    for g in e["gaze"]:
        if a<=g["start"]<b and n in("yaw","pitch","ang speed deg/s"): x=int(60+(g["start"]-1-a)/(b-a)*(W-70)); cv2.line(im,(x,h*i),(x,h*i+h),(190,230,190),1)
    cv2.polylines(im,[np.stack([X,Y],1).astype(np.int32)],False,(150,60,20),1,cv2.LINE_AA); cv2.putText(im,"%s  %.3g..%.3g"%(n,lo,hi),(4,h*i+13),0,.42,(0,0,0),1); cv2.line(im,(0,h*(i+1)),(W,h*(i+1)),(200,200,200),1)
cv2.imwrite(sys.argv[3],im)
