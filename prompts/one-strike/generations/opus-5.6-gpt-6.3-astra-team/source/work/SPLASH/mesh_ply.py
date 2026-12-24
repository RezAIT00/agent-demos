import numpy as np,os
def ply(path,v,f,vel):
    d=np.empty(len(v),dtype=[('p','<f4',3),('v','<f4',3)]);d['p']=v;d['v']=vel;g=np.empty(len(f),dtype=[('n','u1'),('i','<i4',3)]);g['n']=3;g['i']=f
    with open(path+'.tmp','wb') as o:
        o.write((f'ply\nformat binary_little_endian 1.0\nelement vertex {len(v)}\nproperty float x\nproperty float y\nproperty float z\nproperty float vx\nproperty float vy\nproperty float vz\nelement face {len(f)}\nproperty list uchar int vertex_indices\nend_header\n').encode());o.write(d.tobytes());o.write(g.tobytes())
    os.replace(path+'.tmp',path)
