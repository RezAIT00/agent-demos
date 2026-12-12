"""Small unabridged audio audition blocks paired with regular stills from each encoded file."""
from pathlib import Path
import subprocess as sp,sys,wave
from PIL import Image
for mode in sys.argv[1:]:
 vert=mode=='vertical'; groups=4 if vert else 32
 master='world-slices-xxl'+('-vertical' if vert else '')+'.mp4'
 index=Path('qa/phone-seconds' if vert else 'qa/seconds')
 dest=Path('qa')/('audition-'+mode)
 dest.mkdir(exist_ok=True,parents=True)
 samples=sp.check_output(['ffmpeg','-v','error','-i',master,'-map','0:a','-ar','24000','-ac','1','-f','s16le','pipe:1'])
 step=6*24000*2
 assert len(samples)>=step*groups
 w,h=(117,208) if vert else (176,99)
 for j in range(groups):
  with wave.open(str(dest/f'{j:02}.wav'),'wb') as f:
   f.setparams((1,2,24000,144000,'NONE','not compressed'))
   f.writeframes(samples[step*j:step*(j+1)])
  sheet=Image.new('RGB',(6*w,h))
  for i in range(6):
   with Image.open(index/f'{6*j+i:03}.jpg') as im:sheet.paste(im.resize((w,h),Image.Resampling.LANCZOS),(i*w,0))
  sheet.save(dest/f'{j:02}.jpg',quality=91)
 print(mode,groups,'blocks')
