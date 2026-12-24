"""the fall of the half mask, baked per quarter frame -> work/LEGS/fall.json   (pure function of the film frame)"""
from fall import *
HIT,HIT2,HIT3,G=57.6,65.4,68.6,9.81; STONE=-.022
land=np.array(json.load(open('core/shots.json'))['S10']['points']['mask_land']); c,q,l=cam(90); yaw=math.atan2(c[0]-land[0],-(c[1]-land[1])); Y=Ro.from_euler('z',yaw)
REST=Y*Ro.from_euler('xyz',(-5,16,17),degrees=True); P2=c+(land-c)*.97; low=lambda R:R.apply(V[::7])[:,2].min()
to=np.array([-(P2-c)[1],(P2-c)[0],0]); to/=np.linalg.norm(to)      # sideways in the picture
back=(P2-c)*[1,1,0]; back/=np.linalg.norm(back)
ax=np.array([(P2-c)[0],(P2-c)[1],0.])/np.linalg.norm((P2-c)[:2])*.93+to*.34+np.array([0,0,.10]); ax/=np.linalg.norm(ax)      # rolls like a wheel, the face stays on the lens, with a wobble
rv=lambda a,x=ax:Ro.from_rotvec(np.array(x)*math.radians(a))
P1=P2+back*.12-to*.07                    # first strike a little behind and to the side, then it hops towards the lens
OVER=26.; SPIN=(360-20)                 # degrees in the air between the hits
Rh2=rv(-OVER,(1,.15,.25))*REST; ax=Rh2.apply([-.15,-1.,.05]); ax=ax/np.linalg.norm(ax)*.9+(c-P2)/np.linalg.norm(c-P2)*.35; ax/=np.linalg.norm(ax); rv=lambda a,x=ax:Ro.from_rotvec(np.array(x)*math.radians(a)); Rh1=rv(-SPIN)*Rh2
z1=STONE-low(Rh1); z2=STONE-low(Rh2)
def motion(f):
    if f<HIT:
        t=(f-HIT)/24; p=P1+back*.35*t-to*.25*t; p[2]=z1-5.4*t-.5*G*t*t; R=rv(SPIN*1.1*t)*Rh1          # one lazy turn on the way down
    elif f<HIT2:
        T=(HIT2-HIT)/24; t=(f-HIT)/24; u=t/T; p=P1*(1-u)+P2*u; p[2]=z1*(1-u)+z2*u+.5*G*t*(T-t); R=rv(SPIN*u)*Rh1
    else:
        t=(f-HIT2)/24; e=math.exp(-5.2*t); a=-OVER*e*math.cos(2*math.pi*2.6*t); b=9*math.exp(-4.2*t)*math.sin(2*math.pi*3.3*t); R=rv(a,(1,.15,.25))*rv(b,(0,1,0))*REST; p=P2.copy(); h=max(0,.62*t-.5*G*t*t); p[2]=STONE-low(R)+h; p+=to*.012*(1-math.exp(-6*t))*np.array([1,1,0])
    return p,R
if __name__=='__main__':
    K=[]; bad=0
    for i in range(48*4,97*4+1):
        f=i/4; p,R=motion(f); R=Y*R if False else R; K.append([f,*[round(float(x),5) for x in p],*[round(float(x),6) for x in np.roll(R.as_quat(),1)]]); bad=min(bad,p[2]+low(R)-STONE)
    json.dump(dict(HIT=HIT,HIT2=HIT2,HIT3=HIT3,p1=P1.tolist(),p2=P2.tolist(),keys=K),open('work/LEGS/fall.json','w')); print('deepest into the stone',round(bad*1000,1),'mm  z1',z1,'z2',z2)
    fr=[56,57,58,59,60,61,62,63,64,65,66,67,68,70,72,76,82,94]; ims=[]
    for f in fr:
        p,R=motion(f); im=view(f,R,p,480,270); cv2.putText(im,str(f),(5,15),0,.45,(0,255,255)); ims.append(im)
    cv2.imwrite('stills/LEGS/fall_sheet.png',np.vstack([np.hstack(ims[i:i+6]) for i in (0,6,12)]))
