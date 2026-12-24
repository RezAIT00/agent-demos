import numpy as np, bpy, armour_kit as K, lmats
sst=K.sst
def fweights(side):
    def fn(V):
        x=V[:,0]*(1 if side=='L' else -1); q=np.stack([x-.184,V[:,1]-.108],1); u=q@np.array([.050,-.243])/.2481; v=q@np.array([.243,.050])/.2481; w=V[:,2]
        toe=sst(.122,.196,u+.25*v-.12*np.maximum(w-.02,0)); sh=sst(.072,.122,w+.25*np.clip(.05-u,-.03,.05))*(1-toe)
        return {f'shin.{side}':sh,f'foot.{side}':1-toe-sh,f'toe.{side}':toe}
    return fn
def foot(col,suit,side,seed,lite=''):
    d=np.load(K.__file__.replace('\\','/').split('/core/')[0]+f'/work/LEGS/geo/foot{seed}{lite}.npz'); mir=np.array([1 if side=='L' else -1,1,1.]); out=[]
    # sock
    v=d['tv']*mir; f=d['tf']; f=f if side=='L' else f[:,::-1]; mb=K.MB(); mb.add(v,np.c_[f,f[:,2]],lmats.tabi(suit)); nt=len(v)
    a=v[f]; nr=np.zeros_like(v); fn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); [np.add.at(nr,f[:,i],fn) for i in range(3)]; nr=K.nz(nr)
    def quads(p,mat):
        F=d[p+'f']; F=F if side=='L' else F[:,::-1]; mb.add(d[p+'v']*mir,F,mat,d[p+'uv'],d[p+'w'],d[p+'r'])
    quads('t_',lmats.thread(suit)); o=mb.object(f'LEGS_{suit}_tabi.{side}',col,weights=fweights(side)); me=o.data; N=len(me.vertices)
    for nm,x in (('cav',d['cav']),('cord',d['cord'])): y=np.zeros(N,'f'); y[:nt]=x; y[nt:]=.05; me.attributes.new(nm,'FLOAT','POINT').data.foreach_set('value',y)
    y=np.zeros((N,3),'f'); y[:nt]=nr; y[nt:,2]=1; me.attributes.new('rno','FLOAT_VECTOR','POINT').data.foreach_set('vector',y.ravel()); out.append(o)
    mb=K.MB(); quads('s_',lmats.straw(suit)); out.append(mb.object(f'LEGS_{suit}_waraji.{side}',col,weights=fweights(side))); return out
