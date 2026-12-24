s=open('work/MASK/sculpt.py').read()
s=s.replace("""def eyecut(cx,cz,a,b,tilt):
    out=np.empty(D.shape,np.float32)
    for sg in (1,-1):
        pass
""","""def fold(pts,k=5,gr=1.5,gd=2.2,side=1,off=.95,jit=.9,mirror=True):
    \"\"\"forged fold: broad soft roll that fades out at both ends, crisp crease chased along one side\"\"\"
    global rng
    p=np.array(pts,float); st=rng.bit_generator.state; S(p,k=k,jit=jit,mirror=mirror); en=rng.bit_generator.state; rng.bit_generator.state=st
    t=np.gradient(p[:,:2],axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); nrm=np.column_stack([-t[:,1],t[:,0]])*side
    q=p.copy(); q[:,:2]+=nrm*(p[:,2]*off)[:,None]; e=np.sin(np.linspace(.12,np.pi-.12,len(p)))**.6
    q[:,3]=-(p[:,3]*.42)+gd*e; q[:,2]=gr*(.5+.5*e)     # depth measured from base; raised by the fold's own shoulder
    S(q,k=2.2,mode=1,jit=jit,mirror=mirror); rng.bit_generator.state=en
def soften(sig):
    global D
    D[:]=gaussian_filter(D,sig/VX)
""")
s=s.replace("D=sm(D,(-(gz+104)[:,None,:]+0*yy).astype(np.float32),1.5)","")
s=s.replace("np.clip(-(gz+40)/60,0,1)*34)","np.clip(-(gz+35)/62,0,1.2)**1.3*62)")
open('work/MASK/sculpt.py','w').write(s)
