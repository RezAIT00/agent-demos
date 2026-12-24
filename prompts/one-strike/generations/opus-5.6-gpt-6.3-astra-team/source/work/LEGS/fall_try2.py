from fall import *
land=np.array(json.load(open('core/shots.json'))['S10']['points']['mask_land']); c,q,l=cam(90); yaw=math.degrees(math.atan2(c[0]-land[0],-(c[1]-land[1])))
out=[]; near=.97
for e in ((-6,17,-35),(-6,17,-18),(-6,17,2),(-6,17,20),(-6,17,35),(-16,17,20),(8,17,-20),(8,17,20),(-6,-17,10)):
    R=Ro.from_euler('z',yaw,degrees=True)*Ro.from_euler('xyz',e,degrees=True); lo=R.apply(V)[:,2].min(); p=c+(land-c)*near; p[2]=-.026-lo; im=view(92,R,p,960,540)[180:,420:]; cv2.putText(im,f'{e}',(5,15),0,.45,(0,255,255)); out.append(im)
cv2.imwrite('stills/LEGS/fall_try2.png',np.vstack([np.hstack(out[i:i+3]) for i in (0,3,6)]))
