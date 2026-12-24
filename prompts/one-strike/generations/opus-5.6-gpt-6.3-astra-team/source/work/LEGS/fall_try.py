from fall import *
land=np.array(json.load(open('core/shots.json'))['S10']['points']['mask_land']); c,q,l=cam(90); yaw=math.degrees(math.atan2(c[0]-land[0],-(c[1]-land[1])))
out=[]; near=.97
for e in ((-5,20,0),(-5,20,-20),(-5,20,20),(-15,20,25),(5,20,15),(-10,-20,15),(-5,28,30),(-15,28,10),(-12,24,40)):
    R=Ro.from_euler('z',yaw,degrees=True)*Ro.from_euler('xyz',e,degrees=True); lo=R.apply(V)[:,2].min(); p=c+(land-c)*near; p[2]=-.05-lo; im=view(92,R,p,960,540)[180:,420:]; cv2.putText(im,f'{e}',(5,15),0,.45,(0,255,255)); out.append(im)
cv2.imwrite('stills/LEGS/fall_try.png',np.vstack([np.hstack(out[i:i+3]) for i in (0,3,6)]))
