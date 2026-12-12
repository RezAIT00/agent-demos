from pathlib import Path
import os
import subprocess as sp,json,sys
def run(args):
 print(' '.join(map(str,args)),flush=True)
 sp.run(args,check=True)
def probe(f,full=False):
 opts=['-count_frames','-threads','10'] if full else []
 out=sp.check_output(['ffprobe','-loglevel','error',*opts,'-show_streams','-show_format','-of','json',str(f)])
 return json.loads(out)
def mux(mode):
 vert=mode=='vertical';count=1440 if vert else 11520
 chunks=[]
 for a in range(0,count,480):
  name=f'{mode}-{a:05d}.mp4'
  src=Path('chunks')/name
  assert src.exists(),src
  s=probe(src)['streams'][0]
  assert int(s['nb_frames'])==480 and s['avg_frame_rate']=='60/1',s
  chunks.append("file '../"+src.as_posix()+"'")
 playlist=Path(f'qa/{mode}.txt')
 playlist.write_text('\n'.join(chunks)+'\n')
 out='world-slices-xxl'+('-vertical' if vert else '')+'.mp4'
 out=os.environ.get('MUXDIR','')+out
 run(['ffmpeg','-nostdin','-y','-hide_banner','-loglevel','error','-f','concat','-safe','0','-i',str(playlist),'-i','qa/'+mode+'.wav','-map','0:v','-map','1:a','-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1','-c:a','aac','-aac_coder','fast','-profile:a','aac_low','-b:a','321k' if vert else '320k','-ar','48000','-ac','2','-movflags','+faststart','-video_track_timescale','60000',out])
 data=probe(out);v,a=data['streams']
 Path('qa/'+mode+'-probe.json').write_text(json.dumps(data,indent=2))
 assert (v['width'],v['height'])==((1080,1920) if vert else (2560,1440))
 assert v['nb_frames']==str(count) and float(v['duration'])==count/60 and v['avg_frame_rate']=='60/1'
 assert v['profile']=='High' and v['pix_fmt']=='yuv420p' and v['color_space']==v['color_transfer']==v['color_primaries']=='bt709'
 assert a['sample_rate']=='48000' and a['profile']=='LC' and int(a['channels'])==2
 print(out, v['nb_frames'],v['duration'],data['format']['size'],a['bit_rate'],flush=True)
if __name__=='__main__':
 for m in sys.argv[1:] or ['wide','vertical']:mux(m)
