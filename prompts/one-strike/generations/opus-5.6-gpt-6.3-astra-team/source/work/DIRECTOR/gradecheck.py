"""regrade a few raw frames of each shot with today's settings and compare with the graded PNG that will be used"""
import subprocess,sys,os,shutil,cv2,numpy as np
S=sys.argv[1:]; N={"S01":(2,40,70,92,107),"S02":(2,17,30,50,68,71),"S03":(2,33,65),"S04":(2,30,55),"S05":(2,30,49),"S06":(2,54,107),"S07":(12,40,80),"S08":(2,10,40,63),"S09":(2,40,80,100,130,155),"S10":(2,30,60,95)}
for s in S:
    i=f"tmp/gc/{s}_in";o=f"tmp/gc/{s}_out"
    for d in(i,o): shutil.rmtree(d,ignore_errors=True); os.makedirs(d)
    for f in N[s]:
        if os.path.exists(f"render/frames/{s}/{f:04d}.exr"): shutil.copy2(f"render/frames/{s}/{f:04d}.exr",i)
    r=subprocess.run([sys.executable,"post/grade.py","--shot",s,"--in-dir",i,"--out-dir",o,"--jobs","3"],capture_output=True,text=True)
    if r.returncode: print(s,"ERR",r.stderr[-200:])
    out=[]
    for f in N[s]:
        a=cv2.imread(f"{o}/{f:04d}.png");b=cv2.imread(f"render/graded/{s}/{f:04d}.png")
        out.append((f,None if a is None or b is None else round(float(np.abs(a.astype(float)-b).mean()),2)))
    print(s,out,flush=True)
