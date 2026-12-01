# usage: bash ab.sh frame x y w h scale  -> crops/ab.png (original | render)
f=$1; python crop.py $f $2 $3 $4 $5 $6 crops/a.png 0 && python crop.py $f $2 $3 $4 $5 $6 crops/b.png 0 ../render/test/f$(printf %04d $f).png && python -c "
from PIL import Image
a=Image.open('crops/a.png'); b=Image.open('crops/b.png'); s=Image.new('RGB',(a.width*2+10,a.height),(255,0,255)); s.paste(a,(0,0)); s.paste(b,(a.width+10,0)); s.save('crops/ab.png')"
