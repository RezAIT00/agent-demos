"""Keep only what BODY needs from the MHR (Apache-2.0) assets: template, shape space, skinning, uvs, rig, body+hand pose correctives as float16."""
import numpy as np,sys,os
lod=sys.argv[1]; d="assets/other/mhr/"; a=np.load(d+f"lod{lod}.npz",allow_pickle=False)
out={k:a[k] for k in ("base_shape","faces","skin_indices","skin_weights","texcoord_faces","texcoords")}
out["shape_vectors"]=a["shape_vectors"][:45].astype(np.float32)
print({k:v.shape for k,v in out.items()}, out["base_shape"].min(0),out["base_shape"].max(0))
if lod=="1":
    c=a["corrective_blendshapes"]; out["corrective_blendshapes"]=c.astype(np.float16); print("corr max",np.abs(c).max())
np.savez_compressed(f"assets/other/mhr/mhr_lod{lod}_compact.npz",**out)
