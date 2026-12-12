import json,subprocess as sp
from pathlib import Path
parts=[Path('work/chunks/%04d.mp4'%i) for i in range(0,2400,120)]
assert all(p.exists() for p in parts)
# The final captured image equals the opening by construction. Use the same IDR for those two samples to remove codec drift.
for infile,count,outfile in [(parts[0],1,'loop.mp4'),(parts[-1],119,'last.mp4')]:
 sp.run(['ffmpeg','-v','error','-y','-i',str(infile),'-frames:v',str(count),'-c:v','copy','work/'+outfile],check=True)
Path('work/parts.txt').write_text(''.join("file 'chunks/%s'\n"%p.name for p in parts[:-1])+"file 'last.mp4'\nfile 'loop.mp4'\n")
target='lava-lamp-world.mp4'
sp.run(['ffmpeg','-v','warning','-y','-f','concat','-safe','0','-i','work/parts.txt','-i','work/score.wav','-map','0:v:0','-map','1:a:0','-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-profile:a','aac_low','-ar','48000','-ac','2','-aac_ms','0','-aac_is','0','-aac_pns','0','-b:a','327100','-t','40','-movflags','+faststart',target],check=True)
probe=sp.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',target])
Path('work/probe.json').write_bytes(probe)
info=json.loads(probe)
print({k:[o.get(k) for o in info['streams']] for k in ['codec_name','profile','pix_fmt','width','height','avg_frame_rate','duration','nb_frames','color_range','color_space','color_transfer','color_primaries','sample_rate','channels','bit_rate']},info['format']['size'])
log=sp.run(['ffmpeg','-hide_banner','-nostats','-i',target,'-vn','-af','ebur128=peak=true','-f','null','-'],capture_output=True,check=True).stderr
Path('work/loudness.log').write_bytes(log);print(log.decode(errors='ignore').split('Summary:')[-1])

