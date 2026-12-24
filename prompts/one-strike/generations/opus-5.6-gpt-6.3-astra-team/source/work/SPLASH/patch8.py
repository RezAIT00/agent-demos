p='work/SPLASH/sheet.py';s=open(p).read()
def R(a,b,n=1):
    global s
    assert a in s,a; s=s.replace(a,b,n)
R("q=np.clip(1+.34*Nq(s),.35,2);return dict(","rt=np.clip(1.05+.38*N1(s+.21)+.16*N2(s+.4)+.25*side,.35,2.0);q=np.clip(1+.34*Nq(s),.35,2);return dict(rt=rt,")
R("r0=.007+.55*tau;","r0=.006+C['rt'][:,None]*(tau-.35*tau**2/TE);")
R("root=.007+.55*min(t,TE);","rtg=np.interp(sr,np.r_[sx,1],np.r_[fields(sx)['rt'],fields(sx)['rt'][:1]]);dlg=np.interp(sr,np.r_[sx,1],np.r_[fields(sx)['dl'],fields(sx)['dl'][:1]]);te=np.clip(t-dlg,0,TE);root=.006+rtg*(te-.35*te**2/TE);")
R("el=np.radians(66-13*side+6*Na(s))","el=np.radians(63-14*side+7*Na(s))")
R("# ligaments: born","""if a.mode=='mist':
    pass
# ligaments: born""")
i=s.index("fr=[]\nfor q in a.frames");
s=s[:i]+"""if a.mode=='mist':
    M=6500;ms=rg.random(M);mt=TE*.75*rg.beta(1.0,1.9,M);tp=passtime(ms,mt);k=(tp>.003)&(tp<.047);ms,mt,tp=ms[k],mt[k],tp[k];x=np.zeros((len(ms),3));v=np.zeros_like(x)
    for q in np.unique(tp): j=tp==q;x[j],v[j],_=one(ms[j],mt[j],q)
    sp_=np.linalg.norm(v,axis=1);v=v+rg.normal(size=v.shape)*(.12+.07*sp_)[:,None];r=.00011+.00042*rg.random(len(x))**2.4;b=tp*1000+3+rg.uniform(-.5,.5,len(x))
    m=30;c=np.array([.215,-.56,.045]);s_=rg.random(4000);F_=fields(s_);s_=s_[F_['side']>.6][:m];X_,V_,_=one(s_,np.full(m,.002),.008);tg=c+rg.normal(size=(m,3))*[.10,.10,.05]+[0,0,.06];T=rg.uniform(.016,.052,m);v2=(tg-X_)/T[:,None];v2[:,2]+=4.905*T
    np.savez('work/SPLASH/mist05.npz',p=np.r_[x,X_].astype(np.float32),v=np.r_[v,v2].astype(np.float32),b=np.r_[b,11+rg.uniform(-2,14,m)].astype(np.float32),r=np.r_[r,rg.uniform(.0006,.0021,m)].astype(np.float32),w=rg.uniform(0,6.28,len(x)+m).astype(np.float32),world=1);print('mist',len(x));sys.exit()
"""+s[i:]
R("PHI=np.load(a.sim)['phi'].astype(np.float32);ns0,nt0=PHI.shape[1:];os.makedirs(a.dst,exist_ok=True)","PHI=np.load(a.sim)['phi'].astype(np.float32);ns0,nt0=PHI.shape[1:]\nif a.dst: os.makedirs(a.dst,exist_ok=True)")
open(p,'w').write(s)
p='work/SPLASH/sq.py';open(p,'w').write('''import subprocess as sp,sys
fr,vox,out,png=sys.argv[1:5];extra=sys.argv[5:]
R=lambda *c:sp.run([sys.executable,*c]).returncode
r=R('work/SPLASH/sheet.py','sim',*extra) or R('work/SPLASH/sheet.py','mist',*extra) or R('work/SPLASH/sheet.py','mesh',out,'--vox',vox,'--frames',fr,*extra)
if not r: R('work/SPLASH/rayw.py',png,*[f'{out}/m{int(f):03d}.ply' for f in fr.split(',')])
''')
p='shots/S05.py';s=open(p).read()
R("sp.rotation_euler = (0, 0, math.pi / 2)","sp.rotation_euler = (0, 0, 0 if mt.get('world') else math.pi / 2)")
R("q.rotation_euler = sp.rotation_euler","q.rotation_euler = (0, 0, 0 if 'world' in np.load(mp) else math.pi / 2)")
open(p,'w').write(s)
s=open('work/SPLASH/sheet.py').read();s=s.replace("json.dump(dict(hx=HY,hy=HX)","json.dump(dict(hx=HY,hy=HX,world=1)");open('work/SPLASH/sheet.py','w').write(s)
