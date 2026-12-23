from ab_sound import *
assert ISFULL
x=decode()
onset(x,'lamp hum',694,time(694),'A2',.56,1.085,1.16,94,270,.083,.09,.04)
onset(x,'last note',702,29.19,'Ds4',0,2**(-1/12),1.23,34,3875,.0181,1.23*.68,.03,None,True)
print('ending 10ms dBFS',db(group_rms(x[-n(.2):],10)).round(1))
for ms in [200,100,50,20,10,5,1]:
    tail=x[-48*ms:]
    print(ms,'RMS',round(float(db(np.sqrt(np.mean(tail**2)))),2),'peak',round(float(db(np.max(np.abs(tail)))),2))
print('Last sample',x[-1],db(x[-1]))
# Filter between 2.5 and 10.6 kHz to measure the first clear increase in whistle energy.
whistle=fil(x,2500,10600)
for sample,low,high in [(whistle,28.42,28.88),(fil(x,94,270),28.85,29.25)]:
    y=db(group_rms(sample[n(low):n(high)],10))
    print(low,high,y.round(1))
for name, specs in [('foot',('switch',.002,1.42,.071,1250,9900,.0004,.048,.24)),('chirp',('trill',1.564,.58,.29,1100,10600,.012,.061,-.14))]:
    t=time(570 if name=='foot' else 685)
    ref=template(*specs)
    print(name,'peaks')
    for hz in (1800,3500,5500,7000):
        lim=n(.12)
        piece=fil(x[n(t)-lim:n(t)+len(ref)+lim],hz,17700)
        r=fil(ref,hz,17700)
        cc=sum(signal.correlate(piece[:,i],r[:,i],mode='valid',method='fft') for i in range(2))
        print(hz,'max raw xcorr lag',np.round((np.argmax(cc)-lim)/48,2),'zero to max',round(cc[lim]/cc.max(),2),'normalised peak',xcorr(piece,r,lim)[:2])
