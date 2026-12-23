"""One split per finished frame in diagnostic copies of the Blender render log."""
from pathlib import Path
import re,sys,statistics,json
for folder in sys.argv[1:]:
    path=Path(__file__).parent/'out'/folder
    s=(path/'speed.log').read_text(errors='ignore')
    splits=[]
    for t in re.split('S10 FRAME ',s)[:-1]:
        def find(pattern):return float(re.findall(pattern+'([.0-9]+)',t)[-1])
        path_time=find(r'\|[ ]+Path Tracing +')
        dn=find(r'\|[ ]+Denoiser +')
        render=find(r'\| Total render time: ')
        no_sync=find(r'\| Render time \(without synchronization\): ')
        sync=render-no_sync
        splits.append((sync,path_time,dn,no_sync-dn-path_time,render))
    frames=[json.loads(x) for x in re.findall(r'S10 FRAME ([^\n]+)',s)]
    report=[]
    for r,(sync,trace,dn,buff,render) in zip(frames,splits):
        parts=[r['seconds'],sync,trace,dn,buff,r['seconds']-render]
        report.append(dict(f=r['f'],**{k:round(x,4) for k,x in zip(['total','sync','trace','denoise','buffer','other'],parts)}))
    print(folder,*report,sep='\n')
    if len(report)>1:
        print('warm average',round(statistics.mean(r['total'] for r in report[1:]),3))
    (path/'timing.json').write_text(json.dumps(report,indent=1))
