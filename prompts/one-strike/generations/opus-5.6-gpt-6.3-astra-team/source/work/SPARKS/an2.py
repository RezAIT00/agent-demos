import sys; sys.path.insert(0,'work/SPARKS'); from an import *
def runs(a):
    a=sorted(set(a)); o=[]; 
    for f in a:
        if o and f==o[-1][1]+1: o[-1][1]=f
        else: o.append([f,f])
    return ' '.join(f'{x}-{y}' for x,y in o)
sh,mode=sys.argv[1:3]; Z,K,FR,X,coc,W,z0,G=load(sh); last={'S08':64,'S09':156}[sh]
c=X.mean(1); on=(c[:,0]>-80)&(c[:,0]<2000)&(c[:,1]>-80)&(c[:,1]<1160)&(z0>.02)&(FR>=1)&(FR<=last)
if mode=='sel':
    for t,p,cs in G:
        if p in map(int,sys.argv[3].split(',')) or any(str(p)==q for q in sys.argv[3].split(',')):
            m=np.isin(K,cs)&on; pm=(K==p)&on; print(p,'kids',len(cs),'frames',runs(FR[m]),'maxcoc %.1f'%(coc[m].max() if m.any() else 0),'| parent',runs(FR[pm]), 'xy', [(int(f),c[m&(FR==f)].mean(0).round().astype(int).tolist()) for f in sorted(set(FR[m]))[::12]][:8])
else:
    f=int(sys.argv[3]); 
    for t,p,cs in G:
        m=np.isin(K,cs)&on&(FR==f)
        if m.sum()>=3: print('%d t%.1f n%d xy %s span %.0f coc %.1f'%(p,t*1e3,m.sum(),c[m].mean(0).round(),np.ptp(X[m].reshape(-1,2),axis=0).max(),coc[m].mean()))
