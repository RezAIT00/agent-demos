from ab_sound import *
assert ISFULL
x=decode()
# Measure the buzz in the interval *before* the final piano, avoiding competing harmonics.
t=time(694)
ref=template('A2',.56,1.085,1.16,94,270,.083,.09,.04)
for low,high in [(60,270),(55,350),(75,140),(20,450),(15,800),(30,1700)]:
    so=signal.butter(2,[low,high],btype='bandpass',fs=SR,output='sos')
    lim=n(.12)
    a=signal.sosfilt(so,x,axis=0)
    b=signal.sosfilt(so,ref,axis=0)
    for length in (.18,.25,.30):
        y=b[:n(length)]
        u=n(t)
        obj=a[u-lim:u+len(y)+lim]
        lag,r,scale=xcorr(obj,y,lim)
        direct=np.sum(a[u:u+len(y)]*y)/np.sqrt(np.sum(y*y)*np.sum(a[u:u+len(y)]**2))
        print('Lamp',low,high,length,'lag ms',round(lag/48,3),'r best and zero',round(r,4),round(direct,4))
# Quantify the clicks independently of the other onsets using linear regression
# against each overlapping field recording in the local 23.58 to 23.91 interval.
layers=[(time(557),'flap',.03,1.16,.566,285,13900,.009,.082,.85,.08),
          (time(557),'wings',.48,1.66,.563,110,8700,.012,.071,.69,.15),
          (time(570)-.042,'straw',12.48,1.52,.39,300,9900,.007,.19,.24),
          (time(570)+.02,'creak',.037,1.53,.24,138,3200,.004,.1,.24)]
t=time(570)
ref=template('switch',.002,1.42,.071,1250,9900,.0004,.048,.24)
for low in (1800,4000,6500):
    lim=n(.12)
    a=n(t)-lim
    b=n(t)+len(ref)+lim
    so=signal.butter(2,low,btype='highpass',fs=SR,output='sos')
    def ext(t,z):
        w=np.zeros((b-a,2))
        i=n(t)-a
        w[max(i,0):min(len(z)+i,len(w))]=signal.sosfilt(so,z,axis=0)[max(-i,0):min(len(z),len(w)-i)]
        return w
    other=np.stack([ext(t0,template(*args)).ravel() for t0,*args in layers],axis=1)
    y=signal.sosfilt(so,x[a:b],axis=0)
    r=signal.sosfilt(so,ref,axis=0)
    coeffs=np.linalg.lstsq(other,y.ravel(),rcond=None)[0]
    measure=y-(other@coeffs).reshape((-1,2))
    lag,corr,score=xcorr(measure,r,lim)
    print('Foot',low,'initial',xcorr(y,r,lim),'partial lag ms',round(lag/48,3),'r',round(corr,4))
for tag,t,args in [('first press',time(642)-.037,('straw',12.45,1.38,.29,470,12500,.014,.096,-.16)),
                   ('second press',time(652)-.037,('straw',9.94,1.11,.29,470,12500,.014,.096,-.11)),
                   ('third press',time(664)-.037,('straw',15.50,1.27,.29,470,12500,.014,.096,-.03)),
                   ('final tuck',time(667)-.037,('straw',2.45,1.27,.29,470,12500,.014,.096,-.04)),
                   ('chirp',time(685),('trill',1.564,.58,.29,1100,10600,.012,.061,-.14))]:
    y=template(*args)
    env=group_rms(y,2)
    onset=t+np.where(env>=.1*env.max())[0][0]*.002
    print(tag,'onset',round(onset,4),round(fram(onset),3))
    for j in range(0,145,25):
        s=j*2
        p=j+np.argmax(env[j:j+25])
        z=t+p*.002
        print(s,round(z,4),round(fram(z),3),round(db(env[p]/env.max()),1))
