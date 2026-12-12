from PIL import Image,ImageDraw,ImageFont
import sys,glob,math,os
def sheet(src,dst,cols,w,h,labels=None):
 out=Image.new('RGB',(w*cols,(h+24)*math.ceil(len(src)/cols)),'#101c24')
 d=ImageDraw.Draw(out)
 for i,path in enumerate(src):
  with Image.open(path) as im:
   im.thumbnail((w,h))
   x=i%cols*w;y=i//cols*(h+24)
   out.paste(im,(x,y));d.text((x+6,y+h+3),labels[i] if labels else os.path.basename(path),'#f7e5c5')
 out.save(dst,quality=93)
if __name__=='__main__':
 fs=sys.argv[1:]
 sheet(['qa/'+('s' if x[0].isdigit() else '')+x+'.jpg' for x in fs],'qa/check.jpg',4,384,216)
