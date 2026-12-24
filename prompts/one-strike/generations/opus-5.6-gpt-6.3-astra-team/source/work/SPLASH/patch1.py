p='work/SPLASH/mesh.py';s=open(p).read()
if 'nc,lb=' not in s:
    s=s.replace("    e=np.concatenate([f[:,[0,1]]","""    nc,lb=connected_components(csr_matrix((np.ones(len(f)*2,np.int32),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(len(v),len(v))),directed=False)
    cnt=np.bincount(lb);cen=np.stack([np.bincount(lb,v[:,k],nc)/cnt for k in range(3)],1);w=v-cen[lb]
    tv=np.einsum('ij,ij->i',w[f[:,0]],np.cross(w[f[:,1]],w[f[:,2]]))/6;vol=np.bincount(lb[f[:,0]],tv,nc)*SGN
    big=np.argmax(cnt);cav=(cnt<20000)&(vol<(.45*dx)**3);cav[big]=False
    if fn==fr[0]: print('  comps',nc,'neg',(vol<0).sum(),'pos',(vol>0).sum(),'mean z neg',cen[vol<0,2].mean(),'pos',cen[vol>0,2].mean())
    f=f[~cav[lb[f[:,0]]]]
    if SGN<0:f=f[:,::-1]
    u,inv=np.unique(f,return_inverse=True);v=v[u];f=inv.reshape(-1,3)
    e=np.concatenate([f[:,[0,1]]""",1)
    s=s.replace("import warp as wp,","from scipy.sparse import csr_matrix\nfrom scipy.sparse.csgraph import connected_components\nimport warp as wp,",1).replace("R=3.0*dx;","SGN=1.;R=3.0*dx;").replace("f[:,::-1] if a.iso<0 else f","f")
    open(p,'w').write(s)
