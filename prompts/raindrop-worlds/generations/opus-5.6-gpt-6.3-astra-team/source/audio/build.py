import os,ctypes
if os.name=='nt':ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(),0x4000)
os.environ['OPENBLAS_NUM_THREADS']='1'
import json,pathlib,subprocess,numpy as np,soundfile as sf
from scipy import signal,ndimage
P=pathlib.Path
os.chdir(P(__file__).resolve().parent)
d=P('../downloads/sound')
ff=r'{{FFMPEG}}'
C=json.loads(P('cues.json').read_text());A=C['anchors']
R=48000;N=60*R
M={};src={}
def db(x):return 20*np.log10(np.maximum(x,1e-10))
def gain(x):return 10**(x/20)
def add(m,y,t):
 a=round(t*R)%N;b=min(N-a,len(y));m[a:a+b]+=y[:b];m[:len(y)-b]+=y[b:]
def event(anchor,offset,stem,k,o,dur,g,s,p,q,h,l,i,f,r):
 if k not in src:
  with sf.SoundFile(next(d.glob(k+'.*'))) as file:
   rate=file.samplerate
   x=file.read(17*rate,always_2d=True,dtype='float32')
   if x.shape[1]==1:x=x.repeat(2,axis=1)
   src[k]=x[:,:2],rate
 x,rate=src[k]
 start=round(rate*o); x=x[start:start+round(dur*abs(s)*rate)]
 if s<0:x=x[::-1]
 assert len(x)>20,k
 n=round(len(x)*R/(abs(s)*rate))
 y=signal.resample(x,n,axis=0)
 y=signal.sosfilt(signal.butter(3,[h,l],fs=R,btype='bandpass',output='sos'),y,axis=0)
 v=np.arange(n)/R
 y*=np.minimum(1,np.minimum(v/i,v[::-1]/f))[:,None]
 b=min(3840,n);level=np.max(np.mean(y[:n//b*b].reshape(-1,b,2)**2,axis=(1,2)))**.5
 assert level>1e-7,k
 y*=gain(g)/level
 pan=np.linspace(p,q,n)
 y*=np.sqrt(1+pan[:,None]*np.array([-1,1]))
 if stem not in M:M[stem]=np.zeros((N,2),np.float32)
 m=M[stem];t=A[anchor]+offset
 add(m,y,t)
 if r:
  for j,dt in enumerate([.069,.113,.189,.272,.365,.483,.641,.798,1.039,1.314]):
   add(m,y[:,::-1]*r*(.75**(j*.72))*([1,.35] if j%2 else [.35,1]),t+dt)
for row in C['events']:event(*row)
assert set(src)==set(json.loads((d/'sources.json').read_text()))
for k,m in M.items():
 if k!='ring':
  a=round(A['stop']*R);b=round(A['crowns']*R)
  m[a-528:a]*=np.linspace(1,0,528)[:,None];m[a:b]=0; m[b:b+300]*=np.linspace(0,1,300)[:,None]
def meter(y):
 p=subprocess.run([ff,'-threads','8','-hide_banner','-nostats','-f','f32le','-ar','48000','-ac','2','-i','pipe:0','-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],input=y.astype('<f4').tobytes(),stderr=subprocess.PIPE,check=True)
 return {k:float(v) for k,v in json.loads(p.stderr[p.stderr.rfind(b'{'):p.stderr.rfind(b'}')+1]).items() if k.startswith('input')}
mix=sum(M.values())
def smooth(x,w):return ndimage.uniform_filter1d(x,w,mode='wrap')
env=np.sqrt(np.maximum(0,smooth(np.mean(mix**2,axis=1),10080)))
ride=sorted((A[key]+dt,v) for key,dt,v in C['ride'])
automation=np.interp(np.arange(N)/R,*zip(*ride))
for key in C['crossings']:
 t=round(A[key]*R)
 offset=np.arange(-R//2,R//2)
 automation[(t+offset)%N]+=np.interp(offset/R,*zip(*C['duck']))
master=gain(automation-.38*np.maximum(0,db(env)+20))
for _ in range(4):
 y=mix*master[:,None]
 stats=meter(y);print(stats,flush=True)
 if abs(stats['input_i']+16)<.06 and stats['input_tp']<=-1.8:break
 master*=gain(-16-stats['input_i'])
 pk=np.max(abs(mix),axis=1)*master
 hold=ndimage.maximum_filter1d(pk,2401,mode='wrap')
 master*=smooth(np.minimum(1,gain(-2.65)/np.maximum(hold,1e-8)),1153)
P('stems').mkdir(exist_ok=True)
for k,m in M.items():sf.write('stems/'+k+'.wav',m*master[:,None],R,'FLOAT')
sf.write('rain_mix.wav',sum(m*master[:,None] for m in M.values()),R,'PCM_24')
z,rate=sf.read('rain_mix.wav')
assert len(z)==N and rate==R
stats=meter(z)
stats['seam_delta']=abs(z[0]-z[-1]).tolist()
stats['per_second_rms']=db(np.sqrt(np.mean(z.reshape(60,R,2)**2,axis=(1,2)))).round(1).tolist()
stats['mono_loss_db']=float(db(np.std(z.mean(1))/np.std(z)))
stats['sum_error']=float(abs(sum(sf.read('stems/'+k+'.wav')[0] for k in M)-z).max())
band=signal.sosfilt(signal.butter(4,[150,400],fs=R,btype='bandpass',output='sos'),z.mean(1))
stats['phone_band_rms']={a:round(float(db(np.std(band[int(A[a]*R)%N:int(A[a]*R)%N+12000]))),1) for a in ['town','sea','web','city','mirror','eye','loop','whale']}
stats['crossings_250ms_dBFS']={}
for key in C['crossings']:
 t=round(A[key]*R)
 v=db(np.sqrt(np.mean(z[(t+np.arange(-12000,12000))%N].reshape(2,-1)**2,axis=1)))
 stats['crossings_250ms_dBFS'][key]=[round(float(x),1) for x in [*v,v[1]-v[0]]]
print(stats['crossings_250ms_dBFS'])
P('measurements.json').write_text(json.dumps(stats,indent=2))
assert stats['input_tp']<=-1.5 and abs(stats['input_i']+16)<.3


