"""Attribute the brightest HF transients to the source using AAC phase correlation."""
from ab_sound import *
x=decode()
def high(y):
    return signal.sosfilt(signal.butter(5,6800,fs=SR,btype='highpass',output='sos'),y,axis=0)
bright=high(x)
def score(t,name,start,ref):
    i=n(t); iv=i-start
    a=bright[i-240:i+336].reshape(-1)
    b=ref[iv-240:iv+336].reshape(-1)
    return round(float(np.dot(a,b)/np.linalg.norm(a)/np.linalg.norm(b)),4)
times=[12.279,14.495,14.618,14.897,15.556,17.097,17.349,18.645,19.364,19.503,19.750,20.429,20.488,20.643]
values={k:{} for k in times}
for name,start,offset,l,h in [('leaves',9.5,.3,170,11600),('grove',11.1,10.91,320,10100)]:
    ref=high(fil(fil(load(name)[n(offset):n(offset+15)],l,h),28,17700))
    for t in times:
        values[t][name]=score(t,name,n(start),ref)
for name,start,ref in [('wing1',time(489),template('wings_b',0,.90,.69,135,11700,.022,.08,-.83,-.11)),('wing2',time(489)+.022,template('wings',.47,1.49,.62,110,7300,.008,.12,-.66,-.06))]:
    ref=high(ref)
    for t in times[-3:]:
        values[t][name]=score(t,name,n(start),ref)
print(values)
# Direct peaks in the encoded mix. Check left wing timing versus first on-screen blue pixels.
for start,end in [(20.33,20.53),(20.53,20.94),(20.94,21.20)]:
    block=x[n(start):n(end)]
    env=group_rms(block,2)
    peaks=signal.find_peaks(env,distance=18,prominence=.005)[0]
    print('AAC peaks',[(round(float(start+i*.002),3),round(float(fram(start+i*.002)),2),round(float(db(env[i])),1)) for i in peaks])
print('first wing from left, L/R dB',np.round(db(np.sqrt(np.mean(x[n(20.35):n(20.51)]**2,axis=0))),1))
