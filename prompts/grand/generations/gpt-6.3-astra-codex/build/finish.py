from pathlib import Path
import subprocess as sp
sp.run(['ffmpeg','-v','error','-y','-i','build/master.wav','-c:a','aac_mf','-b:a','320k','build/audio_mf.m4a'],check=True)
sp.run(['ffmpeg','-v','error','-y','-i','build/audio_mf.m4a','-c:a','copy','-bsf:a',r'setts=duration=if(gte(PTS\,2399232)\,768\,DURATION)','build/sync.m4a'],check=True)
lst=Path('build/chunks.txt')
lst.write_text(''.join("file '../chunks/c%02d.mp4'\n"%i for i in range(20)))
sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(lst),'-i','build/sync.m4a','-map','0:v','-map','1:a','-c:v','copy','-c:a','copy','-movflags','+faststart','-t','50','grand.mp4'],check=True)
sp.run(['ffprobe','-loglevel','error','-show_format','-show_streams','-count_frames','-of','json','grand.mp4'],stdout=open('build/probe.json','w'),check=True)

