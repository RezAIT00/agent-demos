#!/bin/bash
# look.sh name "views" ... pairs: workbench stills in parallel (cpu slots) + one sheet
rm -f stills/CLOTH/r2/*.png
while [ $# -gt 0 ]; do ( EV=wb timeout 100 venv/Scripts/python.exe tools/q.py cpu --timeout 80 -- --python work/CLOTH/still.py -- stills/CLOTH/r2/$1.png $1 $2 > work/CLOTH/data/v_$1.txt 2>&1; grep -E "Error:|line " work/CLOTH/data/v_$1.txt ) & shift 2; done; wait
venv/Scripts/python.exe -c "
from PIL import Image; import glob
f=sorted(glob.glob('stills/CLOTH/r2/*.png')); W=Image.new('RGB',(1500,375*((len(f)+2)//3)))
for i,p in enumerate(f): W.paste(Image.open(p).convert('RGB').resize((500,375)),((i%3)*500,(i//3)*375)); print(i,p[-14:])
W.save('stills/CLOTH/r2_sheet.png')"
