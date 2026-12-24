import sys; sys.path[:0]=['post','work/LOOK']; import hz,haze,numpy as np,cv2,time,json
F={'S03':35,'S08':33,'S09':61,'S10':50}
C={'S03':dict(c=[1.6248,.0277,1.4287],az=26,w=5200*.9*2.3,mist=[3,40],flashes=[[8,4.5],[12,1.3],[16,.4]],flash_az=-62),'S08':dict(c=[0,0,1.55],az=14,w=2600,mist=[4,40]),
 'S09':dict(c=[0,0,1.2],az=14,w=2600,orbit=.45,mist=[6,45],water=1.),'S10':dict(c=[0,0,1.1],az=14,w=5200,mist=[6,45],flashes=[[8,.5],[11,.25]],water=1.)}
R=[]
for s,(b,n) in hz.P.items():
    if s in('S03','S10'):
        cm=haze.cams(s)[(66 if s=='S03' else 97)//2]; v=haze.rot(cm['quat'])@np.array([0,0,-1.]); C[s]['va']=round(float(np.degrees(np.arctan2(v[0],v[1]))),2)
    A,m,z=hz.rd(f'tmp/final/{b}.exr'); B,m2,z2=hz.rd(f'tmp/final/{n}.exr'); t=time.time(); H=haze.add(B,m2,z2,s,F[s],C[s]); t=time.time()-t
    q=lambda x:cv2.resize(cv2.GaussianBlur(np.minimum(x,.5),(0,0),5),(480,270),interpolation=cv2.INTER_AREA); D=q(A)-q(B); E=q(H)-q(B); ok=(q(B).max(-1)<.12); g=(D[ok]*E[ok]).sum()/(E[ok]**2).sum()
    print(s,'k %.3f'%g,'corr %.3f'%np.corrcoef(D[ok].ravel(),E[ok].ravel())[0,1],'t %.2f'%t,'far',np.median(D[ok],0).round(4),np.median(E[ok],0).round(4)); C[s]['k']=round(float(g),3)
    v=lambda a:(np.clip(a,0,1)**(1/2.2)*255)[...,::-1].astype(np.uint8); R.append(np.hstack([v(D*8),v(E*8*g),v(np.abs(D-E*g)*8)]))
json.dump(C,open('work/LOOK/hz.json','w')); cv2.imwrite('stills/LOOK/_peek.png',np.vstack(R))
