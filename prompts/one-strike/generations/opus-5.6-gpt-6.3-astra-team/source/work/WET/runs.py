"""numbers: how far does each runner head move in each quarter of the shot"""
import sys; sys.path.insert(0,'core'); import wet, numpy as np
orig=wet.runner; R=[]
def spy(path,H,*a,**k): R.append((np.asarray(H).ravel().copy(), path[3][-1])); return orig(path,H,*a,**k)
wet.runner=spy; sys.argv=sys.argv[:sys.argv.index('--')+1]+[sys.argv[sys.argv.index('--')+1],'dry']
exec(compile(open('work/WET/proxy.py').read(),'p','exec'))
Q=np.array([[ (H[min(len(H)-1,(i+1)*len(H)//4)]-H[i*len(H)//4])*1000 for i in range(4)] for H,L in R]); print('RUN n',len(R),'moving per quarter',(Q>.05).sum(0),'mean mm per quarter',Q.mean(0).round(2),'max',Q.max(0).round(1))
