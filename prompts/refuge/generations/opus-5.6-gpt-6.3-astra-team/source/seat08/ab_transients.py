"""Look for one-sample discontinuities and broadband energy spikes versus neighbouring signal."""
from ab_sound import *
x=decode()
sr=48000
def run():
    md=group_rms(x,1)
    # level of a high-frequency event compared with the surrounding 30 ms
    hi=signal.sosfilt(signal.butter(6,7000,btype='highpass',fs=sr,output='sos'),x,axis=0)
    h=group_rms(hi,1)
    dev=db(h)-db(ndimage.median_filter(h,31))
    peaks=signal.find_peaks(dev,distance=21,height=10)[0]
    top=peaks[np.argsort(-h[peaks])[:18]]
    print('high (>7kHz) transients by strength, dB, excess dB, time ms, frames')
    for i in top:
        print('%.1f %.1f %d %.2f'%(db(h[i]),dev[i],i,fram(i*.001)))
    print('maximum first difference dB',db(np.max(np.abs(np.diff(x,axis=0)))))
    # distinguish isolated sample jump from sustained bright sound
    for t in [1.2917,2.2977,10.772,17.0969,20.353,20.419,21.0]:
        k=n(t);i=round(t*1000)
        top= np.argmax(np.max(abs(hi[k-48:k+48]),axis=1))+k-48
        print('sec %.5f local 1ms RMS/channel dB'%t, np.round(db(md[i-4:i+6]),1))
        print('>7 kHz dB 1ms',np.round(db(h[i-4:i+6]),1),'peak window ms %.2f'%((top-k)/48))
    # BC.1770 K-weighted 400 ms blocks, sampled every 100 ms
    m=pyln.Meter(SR)
    y=x.copy()
    for flt in m._filters.values():
        for channel in [0,1]: y[:,channel]=flt.apply_filter(y[:,channel])
    lu=np.array([-.691+10*np.log10(np.sum(np.mean(y[j:j+n(.4)]**2,0))) for j in range(0,len(y)-n(.4)+1,n(.1))])
    print('loudest 400ms start, LUFS',np.argmax(lu)/10,np.max(lu))
    print('steepest 400ms delta excluding f22 and f32',[(i/10,round(float(lu[i+1]-lu[i]),1)) for i in (np.argsort(-np.abs(np.diff(lu[16:])))+16)[:6]])
    print('400ms loudness, LUFS',[(i/10,round(float(lu[i]),1)) for i in range(0,len(lu),10)])
    # Compare high residual frequency with original recording, distinguish intentional texture from encode errors.
    full,_=sf.read(OUT/'mix.wav',always_2d=True)
    d=x-full[:len(x)]
    print('peak decode error',db(abs(d).max()),'dB, time',np.max(abs(d),axis=1).argmax()/SR,'rms dB',db(np.sqrt(np.mean(d*d))))
    quiet=db(group_rms(x,10))
    print('quietest 10ms after 0.1 sec',min(quiet[10:]),np.argmin(quiet[10:])*.01+.1)
    print('final 5 samples',x[-5:])
    t=np.arange(0,min(len(x)//48,21205),1)*.001
    for near in (0.875,1.291667,1.333,1.379,2.298,10.772,20.3533,20.419,20.962,21.0,21.031):
        pre=t[(t>=near-.033)&(t<near)]
        post=t[(t>=near)&(t<near+.033)]
        y=md[np.rint(pre*1000).astype(int)];z=md[np.rint(post*1000).astype(int)]
        print('at',near,'db before/after .033 sec',np.round(db([np.sqrt(np.mean(y**2)),np.sqrt(np.mean(z**2))]),1))
if __name__=='__main__': run()
