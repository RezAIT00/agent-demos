import sys, json, numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
def read_wav(p):
    b = open(p,'rb').read(); i = b.find(b'data'); n = int.from_bytes(b[i+4:i+8],'little'); raw = np.frombuffer(b[i+8:i+8+n], np.uint8).reshape(-1,3).astype(np.int32)
    v = raw[:,0] | (raw[:,1]<<8) | (raw[:,2]<<16); v = np.where(v & 0x800000, v - 0x1000000, v)
    return (v.reshape(-1,2) / 8388608.0)
x = read_wav(sys.argv[1]); sr = 48000; mono = x.mean(1)
ev = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else []
if isinstance(ev, dict): ev = ev['hits']
def stft(sig, nfft, hop):
    w = np.hanning(nfft); pad = np.concatenate([np.zeros(nfft//2), sig, np.zeros(nfft)])
    fr = np.array([np.abs(np.fft.rfft(pad[i:i+nfft]*w)) for i in range(0, len(sig), hop)])
    return fr.T * 2 / w.sum()
fbins = np.geomspace(40, 12000, 360)
def logspec(sig):
    out = None
    for nfft, lo, hi in ((8192, 0, 420), (4096, 420, 1500), (2048, 1500, 24000)):
        S = stft(sig, nfft, 256); f = np.fft.rfftfreq(nfft, 1/sr)
        M = np.array([np.interp(fbins, f, S[:,i]) for i in range(S.shape[1])]).T
        if out is None: out = M.copy()
        sel = (fbins >= lo) & (fbins < hi); out[sel] = M[sel]
    return 20*np.log10(out + 1e-7)
cols = {'marimba':'#ffb347','tom':'#7ec8ff','kick':'#ff5555','snare':'#ffffff','hat':'#aaaaaa','crash':'#ffee55','bell':'#7fff7f','glock':'#ff77ff','string':'#55ffee','tongue':'#c9a0ff','gong':'#ff8800'}
lanes = list(cols)
secs = [(0,5,'intro'),(5,15,'theme'),(15,22.5,'groove-a'),(22.5,30,'groove-b'),(30,40,'build-climax'),(40,45,'resolution')]
for a,b,name in secs:
    seg = mono[int(a*sr):int(b*sr)]
    S = logspec(seg)
    fig = plt.figure(figsize=(16,8.2), dpi=100)
    ax = fig.add_axes([0.05,0.26,0.93,0.7])
    ax.imshow(S, origin='lower', aspect='auto', extent=[a,b,0,len(fbins)], vmin=-82, vmax=-14, cmap='magma', interpolation='nearest')
    ticks = [55,110,220,440,880,1760,3520,7040]
    ax.set_yticks([np.searchsorted(fbins,t) for t in ticks]); ax.set_yticklabels(ticks)
    for k in np.arange(0,45.1,0.625):
        if a<=k<=b: ax.axvline(k, color='white', alpha=0.08 if abs((k/2.5)-round(k/2.5))>1e-6 else 0.28, lw=0.6)
    ax.set_title(f'{name}  {a}-{b} s  (log frequency, dB; vertical lines = beats / bars)')
    ax2 = fig.add_axes([0.05,0.04,0.93,0.18]); ax2.set_xlim(a,b); ax2.set_ylim(-0.7, len(lanes)-0.3)
    ax2.set_yticks(range(len(lanes))); ax2.set_yticklabels(lanes, fontsize=7)
    for e in ev:
        if a<=e['t']<b: ax2.plot(e['t'], lanes.index(e['inst']), '|', color=cols[e['inst']], ms=9, mew=2)
    ax2.set_facecolor('#111111')
    fig.savefig(f'../qa/spectrograms/{name}.png'); plt.close(fig)
print('peak', np.abs(x).max(), 'dc', x.mean(0))
