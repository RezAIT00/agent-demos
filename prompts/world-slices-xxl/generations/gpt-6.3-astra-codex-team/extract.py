from pathlib import Path
import subprocess as sp,sys,math
from sheet import sheet
from PIL import Image, ImageDraw,ImageFont
st=Path('stills');st.mkdir(exist_ok=True)
wide='world-slices-xxl.mp4'
vertical='world-slices-xxl-vertical.mp4'
names='Japan Egypt Iceland Brazil United-States India Australia Kenya Canada France Mexico Peru China Indonesia Norway Italy'.split()
frames=[('01-opening',0),('02-A-disc',9.5),('03-blades',96.25),('04-eclipse',100.65),('05-B-disc',122.35),('06-window',191.92)]
frames+=[(f'{j+7:02d}-'+n,t) for j,(n,t) in enumerate(zip(names,[17.82,21.36,30.25,37.1,47.58,56.45,63.44,71.22,126.25,137.12,143.1,153.18,158.76,168.52,174.58,182.2]))]
def run(args):sp.run(['ffmpeg','-nostdin','-y','-loglevel','error']+list(map(str,args)),check=True)
def grab(f,t,out):
 run(['-ss','%.7f'%(round(t*60)/60),'-i',f,'-frames:v','1','-update','1',out])
def ss(t):return '%02d:%02d.%02d'%(t//60,t%60,round(t*60)%60)
def ones(f,vert):
 d=Path('qa/phone-seconds' if vert else 'qa/seconds');d.mkdir(exist_ok=True)
 run(['-i',f,'-vf','select=not(mod(n\\,60)),scale='+('216:384' if vert else '320:180'),'-fps_mode','vfr','-q:v',2,'-start_number','0',d/'%03d.jpg'])
 files=sorted(d.glob('*.jpg'));assert len(files)==(24 if vert else 192)
 sheet(files,st/('vertical-seconds.jpg' if vert else 'wide-seconds.jpg'),6 if vert else 12,216 if vert else 320,384 if vert else 180,[ss(j) for j in range(len(files))])
def generate(mode):
 if mode=='wide':
  for name,t in frames:grab(wide,t,st/(name+'.png'))
  ones(wide,False)
 else:
  grab(vertical,0,st/'23-portrait-opening.png');grab(vertical,14.83,st/'24-portrait-eclipse.png')
  ones(vertical,True)
def contact():
 out=Image.new('RGB',(2400,1572),'#0d1b26');d=ImageDraw.Draw(out)
 try:
  bold=ImageFont.truetype('C:/Windows/Fonts/segoeuisl.ttf',48);text=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',20);small=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',17)
 except:
  bold=text=small=ImageFont.load_default()
 d.text((42,18),'World Slices XXL    /    The Great Turn',font=bold,fill='#faf1dc')
 d.text((2354,45),'192 S    ·    60 FPS    /    SELECTED FRAMES',font=small,anchor='ra',fill='#b8cfda')
 order=[0,1,*range(6,14),2,3,4,*range(14,22),5]
 labels=['The descent','Eight countries','The hold','The eclipse','The other morning','Two whales']+names
 for j,i in enumerate(order):
  name,t=frames[i];x=42+(j%5)*465;y=106+(j//5)*292
  im=Image.open(st/(name+'.png'));im.thumbnail((450,253),Image.Resampling.LANCZOS);out.paste(im,(x,y));d.text((x,y+256),labels[i].replace('-',' '),font=text,fill='#fff7df');d.text((x+450,y+261),ss(t),font=small,fill='#8cb7cc',anchor='ra')
 for j,s in enumerate(['23-portrait-opening','24-portrait-eclipse']):
  im=Image.open(st/(s+'.png'));im.thumbnail((147,253),Image.Resampling.LANCZOS);out.paste(im,(972+j*156,1274))
 d.text((1313,1281),'The Great Turn',font=bold,fill='#fff1cd');d.text((1315,1356),'Four vertical compositions',font=text,fill='#c1dddf')
 d.text((1315,1390),'24 S    /    1080 × 1920    /    60 FPS',font=small,fill='#b7cdd6')
 out.save(st/'contact-sheet.jpg',quality=95,subsampling=0)
 sheet(sorted(Path('stills/live').glob('*.jpg')),st/'live-contact.jpg',7,352,198)
if __name__=='__main__':
 for m in sys.argv[1:] or ['wide','vertical','contact']:
  if m=='contact':contact()
  else:generate(m)
