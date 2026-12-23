"""Time-align field recordings and the master WAV against the decoded AAC. CPU measurements only."""
import os
os.environ.update(OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',MKL_NUM_THREADS='1')
from ab_review import *
import soundfile as sf
from scipy import signal,ndimage
import pyloudnorm as pyln
from fractions import Fraction
from functools import lru_cache
SR=48000
def n(t):return int(round(t*SR))
def db(x): return 20*np.log10(np.maximum(1.e-12,np.abs(x)))
def time(f):return (f-1)/24
def fram(t):return 1+t*24
def fil(x,low,hi):
    for cutoff,band in [(low,'highpass'),(hi,'lowpass')]:
        x=signal.sosfilt(signal.butter(2,cutoff,band,fs=SR,output='sos'),x,axis=0)
    return x
def shape(y,attack,release):
    a=min(n(attack),len(y));b=min(n(release),len(y))
    if a:y[:a]*=np.sin(np.linspace(0,np.pi/2,a))[:,None]**2
    if b:y[-b:]*=np.cos(np.linspace(0,np.pi/2,b))[:,None]**2
    return y
def decode():
    with av.open(str(source)) as clip:
        a=clip.streams.audio[0]
        assert a.codec_context.sample_rate==SR
        duration=round(float(a.duration*a.time_base)*SR)
        parts=[]; i=0;maxgap=0
        for packet in clip.decode(a):
            if packet.pts is None: raise RuntimeError
            p=round(float(packet.pts*packet.time_base)*SR)
            maxgap=max(maxgap,abs(p-i))
            data=packet.to_ndarray().T.copy()
            parts.append(data)
            i+=len(data)
        print('AAC samples decoded',i,'presented',duration,'max PTS discontinuity in samples',maxgap)
    return np.vstack(parts)[:duration].astype('f8')
def group_rms(a,ms):
    span=round(ms*48)
    return np.sqrt(np.mean(a[:len(a)//span*span].reshape(-1,span,2)**2,axis=(1,2)))
def xcorr(x,y,limit):
    # x = longer mixture, y = shorter excerpt. Return location of y in x by summed stereo correlation.
    corr=sum(signal.correlate(x[:,i],y[:,i],mode='valid',method='fft') for i in range(2))
    power=np.r_[0.,np.cumsum(np.sum(x*x,axis=1))]
    denom=np.sqrt(np.maximum((power[len(y):]-power[:-len(y)])*np.sum(y*y),1.e-30))
    lag=(corr/denom).argmax()
    if lag>2*limit: raise AssertionError(lag)
    best=x[lag:lag+len(y)]
    return lag-limit,corr[lag]/np.sqrt(np.sum(best*best)*np.sum(y*y)),corr[lag]/np.sum(y*y)
def levels(x):
    true_db=db(np.max(np.abs(signal.resample_poly(x,4,1,axis=0))))
    print('Sample peak / dBTP / integrated LUFS',np.round([db(np.max(abs(x))),true_db,pyln.Meter(SR).integrated_loudness(x)],3),'clips',np.sum(abs(x)>=1))
    xx,r=sf.read(OUT/'mix.wav',always_2d=True)
    assert r==SR
    for t in np.arange(.25,len(x)/SR-.6,2):
        i=n(t); w=n(.5);lim=n(.1)
        lag,corr,_=xcorr(x[i-lim:i+w+lim],xx[i:i+w],lim)
        print('wav vs AAC @',t,'lag samples',lag,'r',round(corr,6))
    t=np.where((np.max(abs(x),axis=1))>1.e-8)[0]
    print('head zero samples',t[0],'max nil run ms interior',np.max(np.diff(t)-1)/48,'tail zero',len(x)-1-t[-1])
    for ms in [10,50,100]:
        y=db(group_rms(x,ms)); quiet=np.where(y<-70)[0]
        jumps=np.diff(y); indices=np.where((np.arange(len(jumps))>200/ms)&(np.maximum(y[1:],y[:-1])>-37))[0]
        keys=indices[np.argsort(-abs(jumps[indices]))[:10]]
        print(ms,'ms below -70dB s', (quiet*ms/1000).tolist()[:28],'n',len(quiet))
        print('large dB changes (sec, before, after)',[(round((int(i)+1)*ms/1000,3),round(float(y[i]),1),round(float(y[i+1]),1)) for i in sorted(keys)])
    # Isolated needle check: difference of a sample from a 4-point local polynomial interpolant.
    resid=np.max(np.abs(np.diff(x,n=4,axis=0)),axis=1)/6
    neighbours=np.sqrt(np.maximum(ndimage.uniform_filter1d(resid**2,240),1.e-20))
    rare=signal.find_peaks(resid/np.maximum(neighbours,.0001),height=7,distance=480)[0]
    loud=rare[resid[rare]>.004]
    print('isolated >7 local RMS >-48 dB count',len(loud),[(round(float(i)/SR,5),round(float(db(resid[i])),1)) for i in loud[:24]])
    print('highest 4th-order residual',np.round([np.argmax(resid)/SR,db(resid.max())],4))
    y=db(group_rms(x,1))
    bands=[('raw',y),('low',db(group_rms(fil(x,29,148),1))),('mid',db(group_rms(fil(x,150,900),1))),('high',db(group_rms(fil(x,2400,15000),1)))]
    np.savetxt(save/'AAC_1ms.csv',np.column_stack((np.arange(len(y))/1000,*[v for name,v in bands])),header='seconds,full,low,mid,high',delimiter=',',fmt='%.3f')
    print('RMS peaks, start (s) to end (s) / raw,low,mid,high each time, dB')
    for a,b in [(.81,.875),(.875,.986),(1.292,1.37),(1.37,1.45),(2.22,2.43),(10.67,10.95),(20.1,20.333),(20.333,20.55),(20.94,21),(21,21.06),(21.06,21.2),(23.16,23.32),(23.65,23.83),(28.46,28.8),(28.865,29.04),(29.04,29.2)]:
        if b>len(x)/SR:continue
        p,q=round(a*1000),round(b*1000)
        print(a,b,[(round((int(np.argmax(v[p:q]))+p)/1000,3),round(float(np.max(v[p:q])),1)) for _,v in bands])
@lru_cache(None)
def load(name):
    media=OUT.parent/'sources'
    path=media/read(media/(name+'.json'))['file']
    z,r=sf.read(path,always_2d=True)
    if z.shape[1]==1:z=np.repeat(z,2,axis=1)
    return signal.resample_poly(z,SR,r,axis=0) if r!=SR else z
def template(nm,ofs,rate,dur,lo,hi,att,rel,pan,move=None):
    z=load(nm)[n(ofs):n(ofs+dur*rate+.03)]
    factor=Fraction(1/rate).limit_denominator(300)
    z=signal.resample_poly(z,factor.numerator,factor.denominator,axis=0)[:n(dur)]
    z=shape(fil(z,lo,hi),att,rel)
    p=pan if move is None else np.linspace(pan,move,len(z))
    z*=np.stack((np.sqrt(1-p),np.sqrt(1+p)),axis=-1)
    return fil(z,28,17700)
def onset(x,tag,frame,t,nm,ofs,rate,dur,lo,hi,att,rel,pan,move=None,score=False):
    # Find the start by matching an excerpt from an independent original recording to the AAC,
    # allowing ±120 ms of shift. Ignore the tail when a clip continues beyond this preview.
    ref=template(nm,ofs,rate,dur,lo,hi,att,rel,pan,move)
    idx=n(t)
    margin=n(.12)
    z=ref[:min(len(ref),n(1.35 if score else .55),len(x)-idx-margin)]
    if len(z)<n(.04): return
    # Whitening suppresses unrelated sustained score pitches when matching effects.
    if score: cutoff=390
    elif hi<600: cutoff=60
    elif hi<3500:cutoff=620
    else: cutoff=1800
    piece=x[idx-margin:idx+len(z)+margin]
    s=signal.butter(2,cutoff,fs=SR,output='sos',btype='highpass')
    lag,r,scale=xcorr(signal.sosfilt(s,piece,axis=0),signal.sosfilt(s,z,axis=0),margin)
    start=idx+lag
    obj=ref*scale
    env=group_rms(obj,2)
    top=np.max(env[:125])
    times=[int(np.where(env>=top*val)[0][0])*2 for val in (.0562,.1,.1778,.3162,.5012)]
    peak=int(np.argmax(env[:125]))*2
    on=start/SR+times[1]/1000
    # Confirm by measuring onset region in AAC (2ms RMS/1-ms steps), matched polarity kept.
    present=x[start:start+min(len(obj),n(.25))]
    a=group_rms(present,2)
    lev=a[min(len(a)-1,times[1]//2)]
    print(f'{tag:19s} target f{frame:3} {(frame-1)/24:7.4f}s ref {t:8.5f} lag {lag:5} r {r:.4f} onset {on:.5f}s f{fram(on):6.2f} offset {(on-time(frame))*1000:+7.1f}ms onset thresholds {times} peak {peak} src pk {db(top):.1f} AAC on {db(lev):.1f}')
    return tag,frame,time(frame),t,lag,r,on,fram(on),(on-time(frame))*1000,peak,db(top),db(lev)
def analyse(x):
    specs=[
        ('release gap',23,time(22),'drip',.024,.82,.112,600,8800,.001,.036,.12),
        ('impact',32,time(32),'drip',0,.76,.16,150,13900,.0004,.041,-.08),
        ('splash main',33,time(32)+.016,'drip',0,.28,.43,84,2800,.002,.21,.07),
        ('impact bass',32,time(32)+.008,'drip',0,.102,.96,27,124,.008,.66,0),
        ('splash jets',34,time(34)+.004,'drip',.01,1.1,.098,390,11000,.0006,.031,.29),
        ('wipe 1 creak',57,time(56),'creak',.041,1.88,.49,128,3200,.009,.16,-.05),
        ('wipe 2 note E4',261,10.76,'Ds4',0,2**(1/12),4.28,34,3875,.0181,1.44,-.19,None,True),
        ('wipe 3 wings',487,time(489),'wings_b',0,.90,.69,135,11700,.022,.08,-.83,-.11),
        ('wings extra',491,time(489)+.022,'wings',.47,1.49,.62,110,7300,.008,.12,-.66,-.06),
        ('A straw',505,time(505)-.042,'straw',2.38,1.52,.39,300,9900,.007,.19,-.17),
        ('A foot',505,time(505),'switch',.002,1.42,.071,1250,9900,.0004,.048,-.17),
        ('A dip',506,time(505)+.02,'creak',.037,1.53,.24,138,3200,.004,.1,-.17)
    ]
    if ISFULL:
        specs=[
          ('B wings',557,time(557),'flap',.03,1.16,.566,285,13900,.009,.082,.85,.08),
          ('B wings extra',557,time(557),'wings',.48,1.66,.563,110,8700,.012,.071,.69,.15),
          ('B straw',570,time(570)-.042,'straw',12.48,1.52,.39,300,9900,.007,.19,.24),
          ('B foot',570,time(570),'switch',.002,1.42,.071,1250,9900,.0004,.048,.24),
          ('B dip',571,time(570)+.02,'creak',.037,1.53,.24,138,3200,.004,.1,.24),
          *[(f'straw {f}',f,time(f)-.037,'straw',ofs,rate,.29,470,12500,.014,.096,pan)
            for f,ofs,rate,pan in [(609,7.56,1.1,.22),(619,3.20,1.4,0),(627,18.,1.13,-.12),(642,12.45,1.38,-.16),(652,9.94,1.11,-.25),(664,15.50,1.27,-.03),(667,2.45,1.27,-.04),(677,7.63,.93,-.18)]],
          ('chirp',685,time(685),'trill',1.564,.58,.29,1100,10600,.012,.061,-.14),
          ('light flicker',694,time(694),'switch',0,.87,.135,510,8700,.0004,.049,.06),
          ('light hold',699,time(699),'switch',0,1.08,.082,330,6100,.0002,.027,.05)
        ]
    with (save/'sync.csv').open('w',newline='') as fp:
        wr=csv.writer(fp)
        wr.writerow(['tag','frame','picture','cueStart','lagSamples','correlation','onset','soundFrame','deltaMs','peakMs','dBSource','dBAACatOn'])
        for spec in specs: wr.writerow(onset(x,*spec))
if __name__=='__main__':
    x=decode()
    analyse(x)
    levels(x)
