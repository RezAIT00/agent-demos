from PIL import Image,ImageDraw
from pathlib import Path
import sys
shots=[(3,[7,9,13,17,28,30,38,40,46,52,59,66]),(5,[1,5,7,9]),(6,[22,24,41,60,75,88,95,108]),(7,[12,20,43,75,78,79,80,81,82,83,84]),(8,[12,16,24,40,64]),(9,[1,17,33,65,89,121,153]),(10,[1,9,17,41,49,53,56,57,58,60,62,65,66,69,72,81,89,96])]
for table,group in enumerate([shots[:3],shots[3:5],shots[5:]]):
 pics=[]
 for i,frames in group:
  for f in frames:
   path=Path(f'render/graded/S{i:02}/{f:04}.png'); mark='final'
   if not path.exists():
    mark='preview'
    names={8:'SPARKS',10:'LEGS'}
    if i in names:
     path=next(iter(sorted(Path('stills/'+names[i]).glob(f'S{i:02}_v*_{f:04}.png'),reverse=True)),None)
    if not path or not path.exists(): continue
   x=Image.open(path).convert('RGB').resize((304,171))
   ImageDraw.Draw(x).text((4,3),f'S{i:02} {f} {mark}',fill='#ffff33',stroke_fill='black',stroke_width=1)
   pics.append(x)
 out=Image.new('RGB',(1216,171*((len(pics)+3)//4)))
 for j,img in enumerate(pics):out.paste(img,(304*(j%4),171*(j//4)))
 out.save(f'work/SOUND/frames{table}.jpg',quality=93)

