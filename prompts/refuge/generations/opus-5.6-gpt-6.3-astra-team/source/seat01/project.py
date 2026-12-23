"""where anchors land on screen (0..1 from left / top) from out/camera.json. no Blender needed"""
import json, sys, numpy as np
J=json.load(open(r"{{FOLDER}}/seat01/out/camera.json")); F=J["frames"]
def proj(p,f):
    M=np.array(F[f-1]["matrix"]); q=np.linalg.inv(M)@np.array([*p,1.0]); k=J["lens"]/J["sensor_width"]
    return (0.5+k*q[0]/-q[2], 0.5-k*q[1]/-q[2]*1920/1080, -q[2])
A={"bolt":(-.17,-.02,.96),"impact":(-.17,-.02,.806),"connector":(-.262,.0,.935),"hat top":(-.64,-.01,1.88),"head":(-.64,-.01,1.62),"shoulder L":(-1.31,-.35,1.24),"shoulder R":(-.85,-.35,1.24),"arm ground":(-1.5,-.3,0),
"seedling":(.38,.02,.56),"sapling top":(.38,.02,.96),"nest L rim":(-.095,0,.70),"nest R rim":(.095,0,.70),"nest base":(0,0,.615),"A head":(-.04,-.055,.795),"A tail":(-.16,-.01,.70),"B head":(.045,.03,.795),"B tail":(.165,-.03,.70),"amber":(.02,.2,.75),"strut top":(.9,.15,1.02),"elbow":(-1.42,-.30,.22)}
for grp,fr in ((("bolt","impact","connector"),(1,21,27,33,56,84,108)),(("hat top","head","shoulder L","shoulder R","elbow","arm ground","strut top","seedling","sapling top"),(130,150,165,181,200,216,258,300,366,380,396,430)),
               (("nest L rim","nest R rim","nest base","A head","A tail","B head","B tail","amber"),(486,510,555,570,620,640,694,707,720))):
    print("%-12s"%"", *["%11s"%("f%d"%f) for f in fr])
    for n in grp: print("%-12s"%n, *["%5.2f %5.2f"%proj(A[n],f)[:2] for f in fr])
K={k["f"]:k["co"] for k in J["path_keys"]}
print("caption 2 path seen from:");
for f in (289,300,317,336): print(" f%d"%f, " ".join("%d:(%.2f %.2f d%.1f)"%(k,*proj(F[k-1] and [r[3] for r in F[k-1]["matrix"]][:3],f)) for k in (396,408,414,420,432,444,456,470,486)))

print("drop on screen:", " ".join("%d:%.2f,%.2f"%(f,*proj((-.17,-.02,.957-.154*min(1,max(0,(f-22)/10)**2)),f)[:2]) for f in (1,10,*range(20,36))))
print("reveal order, x y on screen:")
for n,p in (("rib 1",(-.56,-.22,.98)),("collar",(-.45,-.03,1.12)),("chin",(-.60,-.05,1.45)),("lens",(-.50,-.1,1.62)),("shoulder box edge",(-.85,-.35,1.24)),("word REFUGE left",(-1.25,-.35,1.26))):
    print(" %-18s"%n," ".join("%d:(%.2f %.2f)"%(f,*proj(p,f)[:2]) for f in (112,120,128,134,140,146,152,158,164,170,181)), " first in frame f%d"%next(f for f in range(60,200) if 0<proj(p,f)[0]<1 and 0<proj(p,f)[1]<1))
