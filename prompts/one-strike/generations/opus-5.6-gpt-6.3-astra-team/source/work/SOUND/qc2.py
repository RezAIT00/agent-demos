from pathlib import Path
s=Path('work/SOUND/v1/qc.py').read_text(encoding='utf-8-sig')
s=s.replace('import json,sys,subprocess,re',"import os,sys,subprocess,re,hashlib\nos.environ['OPENBLAS_NUM_THREADS']='1'")
s=s[:s.index('import cam')]+'from timing import shots,R,F,N,frame,start,n,ev\n'+s[s.index('def read(k)'):]
s=s.replace('tp < -1','tp <= -1.5')
s=s.replace("a=(s['start']-1)*F\n    b=a+s['frames']*F","a=(s['start']+s['used'][0]-2)*F\n    b=a+(s['used'][1]-s['used'][0]+1)*F")
s=s.replace("x=78+(s['start']-1)*2","x=78+(s['start']+s['used'][0]-2)*2")
s=s[:s.index(r"log('\nAttack test")]+r'''log('\nAttack offsets use the first 1 ms block at half of the local peak amplitude, measured on the printed stem within 32 ms either side of the cue. The onset is distinct from the later crest of a splash or sustained ring. The mask contacts use the fractional LEGS bake. Continuous moves and gradual swells have no single transient.\n')
log('| Event | Film frame | Seconds | Stem | Attack (ms) | Local crest (dBFS) |\n|---|---:|---:|---|---:|---:|')
markers=[]
checks=[(2,'eye_glint'),(3,'tusk_drop'),(4,'tsuba_click'),(4,'blade_out'),(5,'foot_hit'),
        (6,'blade_touches_drop'),(6,'drop_cut_through'),(6,'sheets_tear'),(6,'halves_free'),
        (7,'mask_in_steel'),(8,'contact'),(8,'bloom_peak'),(10,'time_resumes'),
        (10,'mask_crack'),(10,'mask_slip'),(10,'mask_falls'),(10,'mask_splash'),(10,'mask_bounce'),(10,'mask_settle')]
errs=[]
for i,k in checks:
    sid=f'S{i:02}'
    f=frame(sid,k)
    a=n(ev(i,k))
    label,y={'time_resumes':('rain',rain),'mask_in_steel':('tone',tone)}.get(k,('hits',hits))
    if k=='bloom_peak':
        label='hits > 6 kHz'
        y=signal.sosfilt(signal.butter(4,6000,'high',fs=R,output='sos'),hits,axis=0)
    chunk=np.max(np.abs(y[a-32*48:a+32*48].reshape(-1,48,2)),axis=(1,2))
    pos=int(np.argmax(chunk>=chunk.max()*.5)-32)
    log(f'| {k} | {f:g} | {a/R:.5f} | {label} | {pos:+d} | {db(chunk.max()):.1f} |')
    markers.append(a)
    if k=='contact':assert not mix[a-5*F:a].any() and mix[a:a+F].any()
    if abs(pos)>8:errs.append((k,pos))
assert not mix[-1920:].any()
log('\nFive frames of digital silence precede contact. The last 40 ms are also silent. The phone file is in work/SOUND and the frequency plot is in stills/SOUND.\n')
a=n(ev(8,'contact'))
for name,z in [('Stereo',mix),('Phone',phone)]:
    crest=lambda x:db(np.max(np.abs(x)))
    log(f'{name} peak in the first 125 ms of the clash is {crest(z[a:a+6000]):.1f} dBFS. Elsewhere it is {max(crest(z[:a]),crest(z[a+6000:])):.1f} dBFS.\n')
fingerprint=hashlib.sha256((OUT/'one_strike_mix.wav').read_bytes()).hexdigest()
log('Print SHA-256 '+fingerprint+'\n')
review=ROOT/'sound'/'listening.md'
if review.exists() and fingerprint in review.read_text(encoding='utf8'):
    log(review.read_text(encoding='utf8').split('\n',1)[1])
''' +s[s.index('# A log-frequency'):]
s += "\nassert not errs,errs\n"
Path('sound/qc.py').write_text(s,encoding='utf8')

