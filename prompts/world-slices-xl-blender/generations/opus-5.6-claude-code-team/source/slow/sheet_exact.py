import glob,json,cv2,numpy as np
pos=json.load(open("timing.json"))["pos"]; st={int(x["id"][4:]) for x in json.load(open("colab/stretch.json"))}
fs=[f for f in sorted(glob.glob("exact/pic_*.png")) if int(f[-9:-4]) not in st]; pick=[fs[i] for i in np.linspace(0,len(fs)-1,40).astype(int)]; T=[]
for f in pick:
    k=int(f[-9:-4]); im=cv2.resize(cv2.imread(f),(480,270),interpolation=cv2.INTER_AREA); cv2.putText(im,f"{k} f{pos[k]:.1f}",(6,18),0,.5,(0,0,0),3); cv2.putText(im,f"{k} f{pos[k]:.1f}",(6,18),0,.5,(255,255,255),1); T.append(im)
cv2.imwrite("../status/exact_sheet.jpg",np.vstack([np.hstack(T[i:i+5]) for i in range(0,40,5)]),[1,88]); print(len(fs))
