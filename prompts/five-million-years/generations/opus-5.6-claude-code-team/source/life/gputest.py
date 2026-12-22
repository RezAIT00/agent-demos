import warp as wp, cupy as cp, time, numpy as np
wp.init()
a=cp.random.rand(512,384,512,dtype=cp.float32)
import cupy.fft as f
for i in range(3):
    t=time.time(); b=cp.fft.irfftn(cp.fft.rfftn(a),s=a.shape); cp.cuda.Device().synchronize(); print("fft roundtrip",time.time()-t)
print(cp.get_default_memory_pool().total_bytes()/1e9)
