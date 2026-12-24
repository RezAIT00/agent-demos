import numpy as np; from PIL import Image
im=np.asarray(Image.open('stills/HAIR/inside.png').convert('RGB')).astype('f4'); H,W=im.shape[:2]; n=300; y,x=np.mgrid[1:-1:n*1j,-1:1:n*1j]; r=np.hypot(x,y); ok=r<.999
N=np.stack([x,y,np.sqrt(np.clip(1-r*r,0,1))],-1); I=np.array([0,0,-1.])
def refr(I,N,e): d=(I*N).sum(-1,keepdims=True); k=1-e*e*(1-d*d); return e*I-(e*d+np.sqrt(np.clip(k,0,None)))*N
T=refr(np.broadcast_to(I,N.shape),N,1/1.333); Q=N-2*(N*T).sum(-1,keepdims=True)*T; Q/=np.linalg.norm(Q,axis=-1,keepdims=True); O=refr(T,-Q,1.333); den=np.maximum(1-O[...,2],.05)
out=[]
for z,u0,v0 in((.62,.5,.5),(1.0,.44,.42),(1.3,.44,.42),(1.7,.45,.44)):
    u=np.clip(O[...,0]/den*z+u0,0,.999); v=np.clip(O[...,1]/den*z+v0,0,.999); a=im[((1-v)*H).astype(int).clip(0,H-1),(u*W).astype(int)]*ok[...,None]; big=Image.fromarray(a.astype('u1')); s=Image.new('RGB',(300,400)); s.paste(big); s.paste(big.resize((90,90),1),(105,305)); out.append(s)
w=Image.new('RGB',(1200,400)); [w.paste(s,(300*i,0)) for i,s in enumerate(out)]; w.save('stills/HAIR/_lens.png')
