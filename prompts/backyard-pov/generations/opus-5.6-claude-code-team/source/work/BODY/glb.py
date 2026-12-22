"""Minimal GLB reader: verts (world, Z up), faces, uv, base colour image (PIL), normal image."""
import json,struct,io,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
def load(p,images=True):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+n]); bn=b[20+n+8:]
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); c=NC[a['type']]; t=np.dtype(CT[a['componentType']]); st=v.get('byteStride') or t.itemsize*c
        if st==t.itemsize*c: return np.frombuffer(bn,t,a['count']*c,o).reshape(-1,c)
        raw=np.lib.stride_tricks.as_strided(np.frombuffer(bn,np.uint8,offset=o)[:(a['count']-1)*st+t.itemsize*c],(a['count'],t.itemsize*c),(st,1)); return np.frombuffer(raw.copy().tobytes(),t).reshape(-1,c)
    parts=[]
    def node(i,M):
        nd=g['nodes'][i]
        if 'matrix' in nd: L=np.array(nd['matrix'],float).reshape(4,4).T
        else:
            L=np.eye(4); q=nd.get('rotation',[0,0,0,1]); x,y,z,w=q; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); L[:3,:3]=R*np.array(nd.get('scale',[1,1,1])); L[:3,3]=nd.get('translation',[0,0,0])
        M=M@L
        if 'mesh' in nd:
            for pr in g['meshes'][nd['mesh']]['primitives']:
                v=acc(pr['attributes']['POSITION']).astype(float); f=acc(pr['indices']).reshape(-1,3).astype(np.int64) if 'indices' in pr else np.arange(len(v)).reshape(-1,3); v=v@M[:3,:3].T+M[:3,3]; v=np.stack((v[:,0],-v[:,2],v[:,1]),1)
                parts.append(dict(v=v,f=f,uv=acc(pr['attributes']['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in pr['attributes'] else None,mat=pr.get('material'),name=nd.get('name')))
        for c in nd.get('children',[]): node(c,M)
    for r in g['scenes'][g.get('scene',0)]['nodes']: node(r,np.eye(4))
    im={}
    if images:
        for i,x in enumerate(g.get('images',[])):
            v=g['bufferViews'][x['bufferView']]; o=v.get('byteOffset',0); im[i]=Image.open(io.BytesIO(bn[o:o+v['byteLength']]))
    mats=[]
    for m in g.get('materials',[]):
        pb=m.get('pbrMetallicRoughness',{}); tx=lambda t: g['textures'][t['index']].get('source') if t else None
        mats.append(dict(name=m.get('name'),base=tx(pb.get('baseColorTexture')),mr=tx(pb.get('metallicRoughnessTexture')),nor=tx(m.get('normalTexture')),occ=tx(m.get('occlusionTexture')),emis=tx(m.get('emissiveTexture'))))
    return parts,mats,im
def vcol(part,mats,im):
    m=mats[part['mat']] if part['mat'] is not None else {}; k=m.get('base'); k=m.get('emis') if k is None else k
    if k is None or part['uv'] is None: return None
    a=np.asarray(im[k].convert('RGB')); h,w=a.shape[:2]; u=part['uv']%1.0; return a[np.minimum((u[:,1]*h).astype(int),h-1),np.minimum((u[:,0]*w).astype(int),w-1)][:,::-1].astype(float)
