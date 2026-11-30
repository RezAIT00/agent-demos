from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]
items=sorted((root/'.work').glob('frame-*.jpg'), key=lambda p: float(p.stem[6:]))
sheet=Image.new('RGB',(1200, ((len(items)+2)//3)*250), '#182026')
painter=ImageDraw.Draw(sheet)
for i,item in enumerate(items):
    img=Image.open(item).resize((400,225),Image.Resampling.LANCZOS)
    x=(i%3)*400
    y=(i//3)*250
    sheet.paste(img,(x,y))
    painter.text((x+10,y+229),item.stem[6:]+' s',fill='#e5d4b3')
sheet.save(root/'.work'/'contact.jpg',quality=93)