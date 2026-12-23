"""Launch via turn.mjs. Record Windows GPU Process Memory and NVML telemetry at 10 Hz."""
import sys, os, ctypes as C, subprocess, json, time
from pathlib import Path
here=Path(__file__).resolve().parent
dest=here/'tests'
bl=Path(r'{{BLENDER}}')
d=C.WinDLL("pdh.dll")
n=C.WinDLL("nvml.dll")
assert n.nvmlInit_v2()==0
dev=C.c_void_p()
assert n.nvmlDeviceGetHandleByIndex_v2(0,C.byref(dev))==0
class Entry(C.Structure):
    _fields_=[('name',C.c_wchar_p),('status',C.c_uint32),('bytes',C.c_int64)]

class Counter:
    def __init__(self,name):
        self.query=C.c_void_p()
        self.handle=C.c_void_p()
        assert d.PdhOpenQueryW(None,None,C.byref(self.query))==0
        assert d.PdhAddEnglishCounterW(self.query,r'\GPU Process Memory(*)'+'\\'+name,None,C.byref(self.handle))==0
        self.buf=C.create_string_buffer(1024*500)
    def read(self,pid):
        if d.PdhCollectQueryData(self.query): return -1
        length=C.c_uint32(len(self.buf))
        count=C.c_uint32()
        rc=d.PdhGetFormattedCounterArrayW(self.handle,0x400,C.byref(length),C.byref(count),self.buf)
        if rc:return -1
        items=C.cast(self.buf,C.POINTER(Entry))
        pf='pid_%d_'%pid
        mb=sum(items[i].bytes for i in range(count.value) if items[i].name.startswith(pf) and items[i].status in (0,1))
        return round(mb/1048576,1)
dedicated,shared=Counter('Dedicated Usage'),Counter('Shared Usage')
def gpu():
    m=(C.c_uint64*3)()
    busy=(C.c_uint32*2)()
    n.nvmlDeviceGetMemoryInfo(dev,C.byref(m))
    n.nvmlDeviceGetUtilizationRates(dev,C.byref(busy))
    return int(m[2]/1048576),int(m[1]/1048576),busy[0]

def bench(args):
    engine,ns,tag,*frames=args
    path=dest/(tag+'.log')
    cmd=[str(bl),'-b','--factory-startup','-noaudio',str(dest/'stress.blend'),'--python-exit-code','1','-P',str(here/'bench_render.py'),'--',*args]
    before=gpu()
    print('S10 start',tag,time.strftime('%H:%M:%S'),before,flush=True)
    with open(path,'wb') as log:
        launch=time.perf_counter()
        job=subprocess.Popen(cmd,stdout=log,stderr=subprocess.STDOUT)
        vals=[]
        while job.poll() is None:
            vals.append([time.perf_counter(),*gpu(),dedicated.read(job.pid),shared.read(job.pid)])
            time.sleep(.1)
    elapsed=time.perf_counter()-launch
    log=path.read_text(encoding='utf-8',errors='replace')
    records=[]
    for line in log.splitlines():
        if line.startswith(('S10','REFUGE GPU:')):
            print(line,flush=True)
        if line.startswith('S10 FRAME '):
            r=json.loads(line[len('S10 FRAME '):])
            subset=[v for v in vals if r['start']<=v[0]<=r['finish']]
            if subset:
                r.update(peak_dedicated=max(v[4] for v in subset),peak_shared=max(v[5] for v in subset),min_free=min(v[2] for v in subset))
            records.append(r)
    result=dict(name=tag,before=before,after=gpu(),peak_dedicated=max(v[4] for v in vals),peak_shared=max(v[5] for v in vals),
                peak_total=max(v[1] for v in vals),min_free=min(v[2] for v in vals),wall=elapsed,status=job.returncode,frames=records)
    print('S10 summary', {k:v for k,v in result.items() if k!='frames'},flush=True)
    result['telemetry']=vals
    (dest/(tag+'.json')).write_text(json.dumps(result,indent=1))
    if job.returncode:
        print(log[-1800:],flush=True)
        raise SystemExit(job.returncode)
    assert len(records)==len(frames)
if __name__=='__main__':
    for a in ' '.join(sys.argv[1:]).split('+'):
        bench(a.split())
