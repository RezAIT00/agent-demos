from PIL import Image
a=Image.open('stills/SPARKS/S08_fix_0064.png').convert('RGB'); b=Image.open('stills/SPARKS/S08_fix_0056.png').convert('RGB'); g=Image.open('render/graded/S08/0064.png').convert('RGB')
W=Image.new('RGB',(1500,900))
def c(im,x,y,w=60,h=48): return im.crop((x-w,y-h,x+w,y+h)).resize((500,400),3)
W.paste(c(a,392,102),(0,0)); W.paste(c(a,480,45),(500,0)); W.paste(c(b,465,48),(1000,0))
k=g.width/1920
def d(x,y): X,Y=(x+288)*2*k,(y+108)*2*k; return g.crop((int(X-120*k),int(Y-96*k),int(X+120*k),int(Y+96*k))).resize((500,400),3)
W.paste(d(392,102),(0,450)); W.paste(d(480,45),(500,450)); W.paste(c(a,185,235),(1000,450)); W.save('stills/SPARKS/zoom_fix.png')
