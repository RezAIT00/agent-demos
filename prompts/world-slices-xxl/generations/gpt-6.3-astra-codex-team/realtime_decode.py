"""Test a second playback path at source speed, with hardware video decode and stereo audio.
This validates frame delivery to a null output. It does not simulate presentation to a physical screen.
"""
import subprocess as sp, json, time, hashlib,sys
from pathlib import Path
for mode in sys.argv[1:] or ('vertical','wide'):
 vert=mode=='vertical'
 name=Path('world-slices-xxl'+('-vertical' if vert else '')+'.mp4')
 count=1440 if vert else 11520
 args=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-xerror','-nostats','-stats_period','1','-progress','pipe:1','-readrate','1','-readrate_initial_burst','0','-hwaccel','d3d11va','-hwaccel_output_format','d3d11','-i',str(name),'-map','0:v:0','-map','0:a:0','-fps_mode','passthrough','-f','null','-']
 now=time.monotonic()
 with sp.Popen(args,stdout=sp.PIPE,text=True) as p:
  samples=[];d={}
  for l in p.stdout:
   k,s=l.strip().split('=',1)
   d[k]=s
   if k=='progress':
    d['elapsed']=round(time.monotonic()-now,4);samples.append(d);d={}
  assert p.wait()==0
 elapsed=time.monotonic()-now
 end=samples[-1]
 with name.open('rb') as handle:sha=hashlib.file_digest(handle,'sha256').hexdigest()
 r={'file':str(name),'sha256':sha,'sourceRate':1,'method':'Direct3D 11 VA with audio decoded to a null output. No display.','elapsed':round(elapsed,3),'frames':int(end['frame']),'discarded':int(end['drop_frames']),'duplicated':int(end['dup_frames']),'seconds':int(end['out_time_us'])/1e6}
 print(r,flush=True)
 assert end['progress']=='end' and r['frames']==count and not r['discarded'] and not r['duplicated']
 assert abs(r['seconds']-count/60)<.025
 r['samples']=samples
 Path('qa/'+mode+'-realtime.json').write_text(json.dumps(r,indent=1))
