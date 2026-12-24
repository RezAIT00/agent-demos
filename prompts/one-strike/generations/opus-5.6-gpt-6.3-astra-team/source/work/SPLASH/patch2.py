p='work/SPLASH/mesh.py';s=open(p).read();s=s.replace("SGN=1.;","SGN=-1.;");open(p,'w').write(s)
p='work/SPLASH/sph.py';s=open(p).read()
a=s.index("        if inside and p[2]<0.004:");b=s.index("        p=p+u*dt\n")
s=s[:a]+"""        if inside and p[2]<0.0035:       # the slap's pressure wave must not turn the far puddle into froth
            qx=wp.max(wp.abs(p[0])-0.045,0.0);qy=wp.max(wp.abs(p[1])-0.13,0.0);e=(wp.sqrt(qx*qx+qy*qy)-d0)/0.05
            if e>0.0: e=wp.min(e,1.0);u=u/(1.0+dk*e*e*dt)
"""+s[b:]
s=s.replace("px:float,py:float,dep:float)","px:float,py:float,dep:float,d0:float,dk:float)").replace("a.px,a.py,a.depth],device=D)","a.px,a.py,a.depth,a.d0,a.dk],device=D)")
s=s.replace("A('--px',type=float,default=.15); A('--py',type=float,default=.25);","A('--d0',type=float,default=.02);A('--dk',type=float,default=3000.);A('--pitch',type=float,default=9.);A('--px',type=float,default=.17); A('--py',type=float,default=.26);").replace("np.radians(9)","np.radians(a.pitch)")
open(p,'w').write(s)
