from pathlib import Path
from grid import sheet
from PIL import Image,ImageDraw,ImageFont
import sys,json
root=Path('review')
base=root/(sys.argv[1] if len(sys.argv)>1 else 'integrated')
out=base/'comparison'
out.mkdir(exist_ok=True)
original=root/'comparisons'
refs=sorted(original.glob('??_*.png'))
names='Japan Egypt Iceland Brazil United-States India Australia Kenya Italy Norway Indonesia China Peru Mexico France Canada'.split(' ')
equal=(base/'eye').is_dir() and len(list((base/'eye').glob('*.png')))==32
def f(n,pose):
 dest=base/'eye' if equal and pose in ['street','inside'] else base
 return dest/f'{n}-{pose}.png'
font=ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf",22)
def pair(name,a,b,notes):
 with Image.open(a) as p,Image.open(b) as q:
  assert p.size==q.size==(1920,1080)
  dst=Image.new('RGB',(3840,1126),'#102027')
  dst.paste(p,(0,46));dst.paste(q,(1920,46))
  d=ImageDraw.Draw(dst)
  for i,txt in enumerate(notes):d.text((22+1920*i,8),txt,'#e5ebe6',font=font)
  dst.save(out/(name+'.png'),compress_level=3)
for i,n in enumerate([2,3,5,6,7,8,9,10]):
 if not f(i,'match').exists():continue
 pair(f'{i+1}-{names[i]}',refs[n-1],f(i,'match'),['XL    /    Sonnet 5.6    /    '+names[i],'XXL   /    The Great Turn    /    '+names[i]])
 if f(i,'street').exists():
  for k in ['street','inside']:
   note='    /    1.62 m' if equal else ''
   pair(f'{i+1}-{k}',f(i,k),f(i+8,k),['A    /    '+names[i]+'    /    '+k+note,'B    /    '+names[i+8]+'    /    '+k+note])
for n,key in [(1,'9.7'),(4,'s1-tomb'),(11,'s3-reef'),(12,'100.1')]:
 if (base/(key+'.png')).exists():pair(f'XL-{n:02}',refs[n-1],base/(key+'.png'),['XL    /    '+refs[n-1].stem,'XXL    /    '+key])
for k in ['street','inside','match','action','back','macro']:
 for start in [0,8]:
  sheet(out/f'{start}-{k}.jpg',[f(i,k) for i in range(start,start+8)],2,683,384)
sheet(out/'sections.jpg',[f('s'+str(i),'section') for i in range(8)],2,683,384)
for i in range(8):
 sheet(out/f'pair-{i}.jpg',[f(j,k) for k in ['street','inside','action','macro','back'] for j in [i,i+8]],2,560,315)
print(out)
