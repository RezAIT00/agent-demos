import sys
from PIL import Image, ImageDraw, ImageFont
# usage: crop.py frame x y w h scale out [grid]
f=int(sys.argv[1]); x,y,w,h=map(int,sys.argv[2:6]); s=float(sys.argv[6]); out=sys.argv[7]
src=sys.argv[9] if len(sys.argv)>9 else 'frames/f%04d.png'%(f+1)
im=Image.open(src).convert('RGB').crop((x,y,x+w,y+h)).resize((int(w*s),int(h*s)),Image.LANCZOS)
g=int(sys.argv[8]) if len(sys.argv)>8 else 0
if g:
    d=ImageDraw.Draw(im); font=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',13)
    for gx in range((x//g+1)*g, x+w, g):
        d.line([((gx-x)*s,0),((gx-x)*s,8)],fill=(0,255,255),width=2); d.text(((gx-x)*s+2,8),str(gx),fill=(0,255,255),font=font)
    for gy in range((y//g+1)*g, y+h, g):
        d.line([(0,(gy-y)*s),(8,(gy-y)*s)],fill=(0,255,255),width=2); d.text((10,(gy-y)*s-7),str(gy),fill=(0,255,255),font=font)
im.save(out)
