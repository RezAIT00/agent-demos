"""Verify the handoff where the wire view covers the first digit."""
from mine_patch import *
import sys
sys.path.insert(0,str(ROOT/'seat10'))
from composite import wipe_image
low_priority()
board=Image.new('RGB',(936,430),'#14191e')
draw=ImageDraw.Draw(board)
for i,f in enumerate(range(267,273)):
    w=wipe[f-1]
    img=read('mine17' if f<=269 else 'beauty',f)
    im=Image.fromarray(wipe_image(np.asarray(img),np.asarray(read('wire',f)),w))
    x,y=(i%3)*312,(i//3)*215
    draw.text((x+4,y+1),f"f{f}   boundary x={round(w*1920)}",font=font(14),fill='#ddd8c8')
    board.paste(im.crop((338,399,648,592)),(x,y+19))
    print(f,round(w*1920))
last=json.loads((out/'0269_diff.json').read_text())
assert last['rect'][0]>round(wipe[268]*1920)+24
assert last['rect'][2]+6<round(wipe[269]*1920)
png(board,out/'wipe.png')
