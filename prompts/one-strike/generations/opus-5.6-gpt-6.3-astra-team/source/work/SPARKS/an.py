import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import sys; sys.path.insert(0,'core'); import numpy as np, cam
def q2m(q):
    w,x,y,z=q; return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
def load(sh):
    Z=np.load(f'work/SPARKS/idn_{sh}.npz'); K,FR=Z['K'],Z['FR'].astype(int); P=Z['co'].reshape(-1,9,3); R=Z['ra'].reshape(-1,9)
    X=np.zeros((len(K),9,2)); coc=np.zeros(len(K)); W=np.zeros(len(K)); z0=np.zeros(len(K))
    for f in np.unique(FR):
        m=FR==f; e=cam.data(sh)['f'][f]; q=(P[m]-np.array(e['loc']))@q2m(e['quat']); z=-q[...,2]; k=e['lens']/36*1920; X[m]=np.stack([960+q[...,0]/z*k,540-q[...,1]/z*k],-1); zm=z.mean(1); z0[m]=zm
        coc[m]=e['lens']/e['fstop']/1000*np.abs(zm-e['focus'])/e['focus']/zm*k; W[m]=2*R[m].mean(1)/zm*k
    NP=int(Z['NP']); b=Z['birth']; par={}
    for c in range(NP,len(b)): par.setdefault(b[c],[]).append(c)
    G=[]
    for t,cs in par.items():
        p=np.nonzero(np.abs(Z['death'][:NP]-t)<1e-9)[0]; G.append((t,int(p[0]) if len(p) else -1,cs))
    return Z,K,FR,X,coc,W,z0,G
if __name__=='__main__':
    sh=sys.argv[1]; th=float(sys.argv[2]); Z,K,FR,X,coc,W,z0,G=load(sh); last={'S08':64,'S09':156}[sh]; rows=[]
    for t,p,cs in G:
        m=np.isin(K,cs)&(FR<=last)&(FR>=1)&(z0>0.02)
        if not m.any(): continue
        c=X[m].mean(1); on=(c[:,0]>-60)&(c[:,0]<1980)&(c[:,1]>-60)&(c[:,1]<1140); fr=FR[m][on]
        if not len(fr): continue
        cm=np.median(coc[m][on]); mx=coc[m][on].max()
        if mx<th: continue
        # size of the hand at its largest
        sz=max(np.ptp(X[m][on][fr==f].reshape(-1,2),axis=0).max() for f in np.unique(fr)); n=max((fr==f).sum() for f in np.unique(fr)); cc=c[on]
        pm=(K==p)&(FR<=last)&(FR>=1); pf=FR[pm]
        rows.append((mx,p,len(cs),n,sz,fr.min(),fr.max(),cc[fr==fr.min()].mean(0).round(),cc[fr==fr.max()].mean(0).round(),(pf.min(),pf.max()) if len(pf) else None,round(t*1e3,1)))
    rows.sort(key=lambda r:-r[0]); print(sh,len(rows),'groups: maxcoc px, parent, kids, visible, spanpx, frames, first xy, last xy, parent frames, T ms')
    for r in rows: print('%.0f p%d kids%d vis%d span%.0f f%d-%d'%r[:7],r[7],r[8],r[9],r[10])
