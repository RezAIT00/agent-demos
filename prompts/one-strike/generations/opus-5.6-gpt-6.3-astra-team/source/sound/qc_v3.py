"""QC of printed WAVs. Run standalone, add --draft to check the working copy."""
import os,sys,subprocess,re,hashlib
os.environ['OPENBLAS_NUM_THREADS']='1'
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np, soundfile as sf
from scipy import signal
ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/'work/SOUND/v3'
WORK.mkdir(exist_ok=True)
OUT=ROOT/'sound' if '--draft' not in sys.argv else WORK
STILLS=ROOT/'stills/SOUND'
sys.path.insert(0,str(ROOT/'core'))
from timing_v3 import spark_cues,shots,R,F,N,frame,start,n,ev
def read(k):
    path=(WORK if k=='phone' else OUT)/('one_strike_'+k+'_v3.wav')
    meta=sf.info(path)
    assert (meta.samplerate,meta.subtype,meta.channels,meta.frames)==(R,'PCM_24',1 if k=='phone' else 2,N)
    return sf.read(path)[0]
def db(x):return 20*np.log10(np.maximum(1e-9,x))
def rms(x):return np.sqrt(np.mean(x*x))
def met(k):
    path=(WORK if k=='phone' else OUT)/('one_strike_'+k+'_v3.wav')
    report=subprocess.run(['ffmpeg','-nostats','-hide_banner','-i',str(path),'-af','ebur128=peak=true:framelog=verbose','-f','null','-'],stderr=subprocess.PIPE,check=True).stderr.decode(errors='replace').split('Summary:')[-1]
    return [float(re.search(key+r':\s*([-\d.]+)',report)[1]) for key in ('I','LRA','Peak')]
mix,rain,hits,tone,phone=[read(k) for k in ('mix','rain','hits','tone','phone')]
assert np.array_equal(mix,rain+hits+tone)
mono=mix.mean(1)
lines=[]
def log(s=''):
    print(s)
    lines.append(s)
log('# ONE STRIKE / v3 print check\n')
log(f'{N:,} samples per channel at 48 kHz. All four stereo PCM24 files match and their stem sum nulls exactly. The last 48,000 samples play over black.\n')
log('| File | LUFS integrated | LRA (LU) | Peak (dBTP) |\n|---|---:|---:|---:|')
for k in ['mix','rain','hits','tone','phone']:
    lu,lra,tp=met(k)
    if k=='mix':assert -14.4<=lu<=-13.6 and tp <= -1.5
    log(f'| {k} | {lu:.1f} | {lra:.1f} | {tp:.1f} |')
log('\nFFmpeg EBU R128, true peak enabled. Phone check uses the mono average through fourth-order 330 Hz high-pass and 4.6 kHz low-pass filters, with no gain recovery.\n')
log('| Shot | Stereo RMS (dBFS) | Mono change (dB) | Phone RMS (dBFS) |\n|---|---:|---:|---:|')
for sid,s in shots.items():
    a=(s['start']+s['used'][0]-2)*F
    b=a+(s['used'][1]-s['used'][0]+1)*F
    stereo=db(rms(mix[a:b]))
    log(f'| {sid} | {stereo:.1f} | {db(rms(mono[a:b]))-stereo:.1f} | {db(rms(phone[a:b])):.1f} |')
log('\nAttack offsets use the first 1 ms block at half of the local peak amplitude, measured on the printed stem within 32 ms either side of the cue. The onset is distinct from the later crest of a splash or sustained ring. The mask contacts use the fractional LEGS bake. The blade slips and glint attacks are measured after master gain on their own layers in hits because they overlap the sustained ring and breath. Continuous moves and gradual swells have no single transient.\n')
log('| Event | Film frame | Seconds | Stem | Attack (ms) | Local crest (dBFS) |\n|---|---:|---:|---|---:|---:|')
markers=[]
checks=[(2,'breath'),(2,'eye_glint'),(3,'tusk_drop'),(4,'tsuba_click'),(4,'blade_out'),(5,'foot_hit'),
        (6,'blade_touches_drop'),(6,'drop_cut_through'),(6,'sheets_tear'),(6,'halves_free'),
        (7,'mask_in_steel'),(8,'contact'),(8,'bloom_peak'),(10,'time_resumes'),
        (10,'mask_crack'),(10,'mask_slip'),(10,'mask_falls'),(10,'mask_splash'),(10,'mask_bounce'),(10,'mask_settle')]
lights=[(3,k) for k in ('lightning','reflash','reflash2','lightning2','front_echo')]+[(10,'temple_flash')]
checks.extend(lights+[(3,'fang_bead'),(7,'ember'),(8,'white_point')])
checks.extend((8,k) for k in spark_cues)
checks.sort(key=lambda pair:ev(*pair))
glint=sf.read(WORK/'glint.wav')[0]
light=sf.read(WORK/'light.wav')[0]
slips=sf.read(WORK/'slips.wav')[0]
errs=[]
for i,k in checks:
    sid=f'S{i:02}'
    f=frame(sid,k)
    a=n(ev(i,k))
    label,y={'time_resumes':('rain',rain),'mask_in_steel':('tone',tone)}.get(k,('hits',hits))
    if (i,k) in lights:label,y='lightning',light
    if k in spark_cues:label,y='slip layer',slips
    if k in ('ember','bloom_peak'):label,y='glint layer',glint
    chunk=np.max(np.abs(y[a-32*48:a+32*48].reshape(-1,48,2)),axis=(1,2))
    pos=int(np.argmax(chunk>=chunk.max()*.5)-32)
    log(f'| {k} | {f:g} | {a/R:.5f} | {label} | {pos:+d} | {db(chunk.max()):.1f} |')
    markers.append(a)
    if k=='white_point':assert not mix[a-5*F:a].any() and mix[a:a+F].any()
    if abs(pos)>8:errs.append((k,pos))
assert not mix[-1920:].any()
assert np.array_equal(mix[n(ev(10,'rest')):],rain[n(ev(10,'rest')):])
log('\nFrom S10 frame 72 through the end over black, the master matches the rain stem sample for sample. The lightning check isolates the post-gain cracks within rain so earlier rolls do not trigger later measurements.\n')
log('\nFive frames of digital silence precede the white point. The main strike follows on local frame 12. The last 40 ms are also silent. The phone file is in work/SOUND/v3 and the frequency plot is in stills/SOUND.\n')
a=n(ev(8,'contact'))
for name,z in [('Stereo',mix),('Phone',phone)]:
    crest=lambda x:db(np.max(np.abs(x)))
    log(f'{name} peak in the first 125 ms of the clash is {crest(z[a:a+6000]):.1f} dBFS. Elsewhere it is {max(crest(z[:a]),crest(z[a+6000:])):.1f} dBFS.\n')
a,b=[n(ev(10,k)) for k in ('mask_splash','mask_bounce')]
for label,y in [('Hits stem',hits),('Full mix',mix),('Phone',phone)]:
    difference=db(rms(y[a:a+4800]))-db(rms(y[b:b+4800]))
    log(f'{label} first landing exceeds the bounce by {difference:.1f} dB RMS over the first 100 ms.\n')
ranks=[]
for t in start[2:]:
    a=n(t)
    step=np.max(np.abs(mix[a]-mix[a-1]))
    nearby=np.max(np.abs(np.diff(mix[a-2400:a+2400],axis=0)),axis=1)
    ranks.append(100*np.mean(nearby<step))
log(f'Checked all nine shot boundaries and the cut to black for discontinuities. The largest percentile rank of any boundary sample step was {max(ranks):.1f}% within the surrounding 100 ms.\n')
fingerprint=hashlib.sha256((OUT/'one_strike_mix_v3.wav').read_bytes()).hexdigest()
log('Print SHA-256 '+fingerprint+'\n')
review=ROOT/'sound'/'listening_v3.md'
if review.exists() and fingerprint in review.read_text(encoding='utf8'):
    log(review.read_text(encoding='utf8').split('\n',1)[1])
# A log-frequency spectrogram and stereo + phone envelopes, aligned to film frames.
W=N//F*2
H=376
hz=np.geomspace(20000,28,H)
def spectrum(x):
    out=[]
    window=np.hanning(4096)
    z=np.pad(x,2048)
    for j in range(W):
        p=j*F//2
        v=np.abs(np.fft.rfft(z[p:p+4096]*window))*2/window.sum()
        out.append(np.interp(hz,np.arange(len(v))*R/4096,v))
    return np.asarray(out).T
spec=db(spectrum(mono))
palette=np.array([[8,12,24],[16,30,56],[38,89,120],[45,153,157],[199,219,165],[254,182,99],[255,243,218]])
rgb=np.stack([np.interp(spec,[-94,-81,-70,-60,-47,-34,-17],p) for p in palette.T],axis=-1)
im=Image.new('RGB',(W+110,H+272),(8,12,24))
im.paste(Image.fromarray(rgb.astype('uint8')),(78,65))
d=ImageDraw.Draw(im)
font=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',17)
def label(x,y,t,c='#cbddeb'):d.text((x,y),t,fill=c,font=font)
label(78,7,'ONE STRIKE     |     Mono spectrum (28 Hz to 20 kHz)     |     short-window RMS, stereo in teal and phone in amber')
for h in [32,64,125,250,500,1000,2000,4000,8000,16000]:
    label(12,55+int(np.argmin(abs(hz-h))),str(h))
for sid,s in shots.items():
    x=78+(s['start']+s['used'][0]-2)*2
    d.line((x,42,x,H+213),'#679098')
    label(x+6,37,sid)
for pos in markers:
    x=pos*2//F+78
    d.line((x,56,x,66),'#ffb457',3)
    d.line((x,65+H,x,H+77),'#ffb457',3)
for v in [0,-20,-40,-60]:
    y=H+87-v*2
    d.line((78,y,W+78,y),'#2a3842')
    label(18,y-8,str(v))
for arr,col in [(mix,'#4bbab7'),(phone,'#f9b160')]:
    vals=db(np.mean(arr.reshape(W,-1)**2,1)**.5)
    d.line([(78+j,int(H+87-2*max(-65,v))) for j,v in enumerate(vals)],fill=col,width=2)
for t in range(0,int(N/R)+1,2): label(78+t*48,H+225,str(t)+'s')
im.save(STILLS/'spectrogram_v3.png')
(OUT/'QC_v3.md').write_text('\n'.join(lines),encoding='utf8')


assert not errs,errs
