import pathlib,subprocess,sys
from PIL import Image,ImageDraw
P=pathlib.Path
ff=r"{{FFMPEG}}"
out=P('audio/inspection');out.mkdir(exist_ok=True)
files=[P('audio/rain_mix.wav')] if 'mix' in sys.argv else sorted(p for p in P('downloads/sound').glob('*') if p.suffix in ['.ogg','.mp3'])
sheet=Image.new('RGB',(1350,((len(files)+2)//3)*175))
for n,p in enumerate(files):
 size='1800x480' if len(files)==1 else '450x150'
 dst=out/(p.stem+'.png')
 subprocess.run([ff,'-v','error','-threads','8','-y','-t','60' if len(files)==1 else '17','-i',str(p),'-lavfi',f'aformat=channel_layouts=mono,aresample=9600,showspectrumpic=s={size}:legend=0:scale=log:color=intensity:drange=75','-threads','8',str(dst)],check=True)
 x,y=n%3*450,n//3*175
 sheet.paste(Image.open(dst),(x,y+20));ImageDraw.Draw(sheet).text((x,y+2),p.stem,fill='white')
if len(files)>1:sheet.save(out/'sources.png')

if 'mix' not in sys.argv:
 import runpy
 sys.argv.append('mix')
 runpy.run_path(__file__)
