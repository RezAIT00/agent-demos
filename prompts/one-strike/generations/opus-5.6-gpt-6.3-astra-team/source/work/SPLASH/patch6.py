p='work/SPLASH/mesh.py';s=open(p).read()
def R(a,b):
    global s
    assert a in s,a; s=s.replace(a,b,1)
R("bad=(v[:,2]<-dep+m)|(low&((np.abs(v[:,0])>px-m)|(np.abs(v[:,1])>py-m)))","mb=4*dx;hx,hy=px-mb,py-mb;bad=(v[:,2]<-dep+m)|(low&((np.abs(v[:,0])>hx)|(np.abs(v[:,1])>hy)))|((v[:,2]<-.004)&((np.abs(v[:,0])>hx-.006)|(np.abs(v[:,1])>hy-.006)))\n    json.dump(dict(hx=hx-1.5*vox,hy=hy-1.5*vox),open(a.dst+'/meta.json','w'))")
R("    ply(f'","""    V_=vv.numpy();e=np.minimum(hx-np.abs(V_[:,0]),hy-np.abs(V_[:,1]))
    flat=(np.abs(V_[:,2])<.004)&(e<.02)&(e>.008);z0=np.median(V_[flat,2]) if flat.sum()>50 else 0.
    w=np.clip(e/.035,0,1);w=w*w*(3-2*w);k=np.clip((.0075-np.abs(V_[:,2]))/.0035,0,1);V_[:,2]=np.where(e<.035,V_[:,2]*(1-k)+k*((V_[:,2]-z0)*w+.00015),V_[:,2]-z0*k)
    ply(f'""")
R("vv.numpy(),f,vo.numpy()","V_,f,vo.numpy()")
open(p,'w').write(s)
p='shots/S05.py';s=open(p).read()
R("    m = 0.0035; w = [","    fold = P(o.get('mesh', 'publish/splash/S05')); mt = json.load(open(fold + '/meta.json')) if os.path.exists(fold + '/meta.json') else dict(hx=PY, hy=PX); m = 0; PX_, PY_ = mt['hy'], mt['hx']      # sim x = world y\n    w = [")
R("CX - PX + m, CX + PX - m, CY - PY + m, CY + PY - m","CX - PX_, CX + PX_, CY - PY_, CY + PY_")
open(p,'w').write(s)
