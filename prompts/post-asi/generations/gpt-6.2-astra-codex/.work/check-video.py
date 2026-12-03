from pathlib import Path
from subprocess import run
from PIL import Image,ImageChops,ImageStat,ImageDraw
from shutil import copyfile
from re import search
import json
root=Path(__file__).resolve().parent.parent
work=root/'.work'
qa=work/'encoded-frames'
qa.mkdir(exist_ok=True)
movie=root/'post-asi.mp4'
probe=json.loads(run(['ffprobe','-v','error','-count_frames','-show_entries','stream=codec_name,codec_type,profile,pix_fmt,width,height,avg_frame_rate,r_frame_rate,nb_frames,nb_read_frames,duration:format=duration,size','-of','json',str(movie)],check=True,capture_output=True).stdout)
video=probe['streams'][0]
assert len(probe['streams'])==1
assert [video[k] for k in ('codec_name','profile','pix_fmt','width','height','avg_frame_rate','nb_read_frames')]==['h264','High','yuv420p',1920,1080,'30/1','480']
assert float(probe['format']['duration'])==16
atoms={}
with movie.open('rb') as f:
    length=movie.stat().st_size
    while f.tell()<length:
        offset=f.tell()
        header=f.read(8)
        size=int.from_bytes(header[:4],'big');name=header[4:].decode('ascii')
        if size==1:size=int.from_bytes(f.read(8),'big')
        if not size:size=length-offset
        assert size>=8
        atoms[name]=offset
        f.seek(offset+size)
assert atoms['moov']<atoms['mdat']
crf=search(rb'crf=(\d+\.\d+)',movie.read_bytes())
assert crf and float(crf[1])==17.0
indices=[0,1,120,240,360,478,479]
selector='select='+'+'.join(f'eq(n\\,{n})' for n in indices)
run(['ffmpeg','-v','error','-y','-i',str(movie),'-vf',selector,'-fps_mode','vfr','-threads','2',str(qa/'selected-%02d.png')],check=True)
frames={n:qa/f'selected-{i+1:02d}.png' for i,n in enumerate(indices)}
for n,name in [(0,'00-heart'),(120,'04-eastern-orbit'),(240,'08-spiral'),(360,'12-western-orbit')]:
    copyfile(frames[n],root/'stills'/f'{name}.png')
def difference(fr1,fr2):
    im1=Image.open(frames[fr1]).convert('RGB'); im2=Image.open(frames[fr2]).convert('RGB')
    return round(sum(ImageStat.Stat(ImageChops.difference(im1,im2)).mean)/3,4)
report={'ffprobe':probe,'crf':float(crf[1]),'atoms':atoms,'meanAbsoluteRGBDifference':{f'{a} vs {b}':difference(a,b) for a,b in [(0,1),(478,479),(479,0)]}}
print(json.dumps(report,indent=2))
(work/'verification.json').write_text(json.dumps(report,indent=2),'utf8')
for n in indices:
    im=Image.open(frames[n]).convert('RGB')
    im.thumbnail((1120,630)); im.save(qa/f'inspect-{n:03d}.jpg',quality=92)
# Keep lossless review images of the four quadrant views and a 1:1 sample of the districts.
for n in (0,120,240,360,479):
    im=Image.open(frames[n]).convert('RGB')
    im.thumbnail((960,540)); im.save(qa/f'review-{n:03d}.png',optimize=True)
city=Image.open(frames[0]).convert('RGB')
city.crop((425,480,1465,798)).save(qa/'district-detail.png',optimize=True)
seam=Image.new('RGB',(1260,260),'white')
for i,n in enumerate([478,479,0,1]):
    im=Image.open(frames[n]).convert('RGB'); im.thumbnail((315,220));seam.paste(im,(i*315,20))
    ImageDraw.Draw(seam).text((i*315+10,208),f'Frame {n}',fill='#17222c')
seam=seam.crop((0,15,1260,230));seam.save(qa/'seam.jpg',quality=94)
