p='work/SPLASH/sph.py';s=open(p).read()
def R(a,b):
    global s
    assert a in s,a; s=s.replace(a,b,1)
R("def xf(t):\n","TR=np.load(a.traj) if a.traj else None\ndef xf(t):\n    if TR is not None:\n        q=float(np.clip((t-TR['t'][0])/(TR['t'][1]-TR['t'][0]),0,len(TR['t'])-1.001));i=int(q);u=q-i;return TR['R'][i]*(1-u)+TR['R'][i+1]*u,TR['T'][i]*(1-u)+TR['T'][i+1]*u\n")
R("A('--xs'","A('--traj',default='');A('--foothx',type=float,default=.045);A('--foothy',type=float,default=.13);A('--dm',type=float,default=.05);A('--xs'")
R("dep:float,d0:float,dk:float)","dep:float,d0:float,dk:float,hx:float,hy:float,dm:float)")
R("wp.abs(p[0])-0.045,0.0)","wp.abs(p[0])-hx,0.0)");R("wp.abs(p[1])-0.13,0.0)","wp.abs(p[1])-hy,0.0)");R("-d0)/0.05","-d0)/dm")
R("a.d0,a.dk],device=D)","a.d0,a.dk,a.foothx,a.foothy,a.dm],device=D)")
open(p,'w').write(s)
