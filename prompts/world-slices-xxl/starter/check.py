from pathlib import Path
from mux import probe
import json,subprocess as sp,hashlib
manifest={}
for mode in ('wide','vertical'):
 name='world-slices-xxl'+('-vertical' if mode=='vertical' else '')+'.mp4'
 data=probe(name,True)
 v,a=data['streams']
 expected=11520 if mode=='wide' else 1440
 assert int(v['nb_read_frames'])==expected==int(v['nb_frames'])
 assert v['color_space']==v['color_primaries']==v['color_transfer']=='bt709'
 assert v['codec_name']=='h264' and v['profile']=='High' and v['pix_fmt']=='yuv420p'
 assert v['avg_frame_rate']==v['r_frame_rate']=='60/1'
 assert a['codec_name']=='aac' and a['profile']=='LC' and int(a['channels'])==2 and abs(int(a['bit_rate'])-320000)<1000
 assert all(float(d['duration'])==expected/60 for d in [v,a,data['format']])
 m=json.loads(Path('qa/'+name+'.meter.json').read_text())
 assert abs(float(m['input_i'])+14)<=1 and float(m['input_tp'])<=-1
 timecodes=sp.check_output(['ffprobe','-loglevel','error','-select_streams','v','-show_entries','packet=pts','-of','csv=p=0',name]).decode().splitlines()
 assert sorted(int(s) for s in timecodes)==list(range(0,expected*1000,1000))
 with open(name,'rb') as f:sha=hashlib.file_digest(f,'sha256').hexdigest()
 with open(name,'rb') as f:header=f.read(3000000)
 assert header.find(b'moov')<header.find(b'mdat') and header.find(b'moov')>0
 manifest[name]={'sha256':sha,'bytes':Path(name).stat().st_size,'decodedFrames':expected,'loudness':m['input_i'],'truePeak':m['input_tp'],'aac':a['bit_rate'],'duration':v['duration'],'timing':'consecutive at 60/1'}
 Path('qa/'+mode+'-probe.json').write_text(json.dumps(data,indent=2))
 print(name,manifest[name],flush=True)
manifest['world-slices-xxl.html']=hashlib.sha256(Path('world-slices-xxl.html').read_bytes()).hexdigest()
Path('qa/verified.json').write_text(json.dumps(manifest,indent=2))
