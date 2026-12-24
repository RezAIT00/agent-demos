from PIL import Image
S='stills/SPARKS/'; a=Image.open(S+'S08_fix_0064.png').convert('RGB'); t=Image.open(S+'S08_fix_0004.png').convert('RGB'); g=Image.open('render/graded/S08/0004.png').convert('RGB'); k=g.width/1920
W=Image.new('RGB',(1500,1130)); W.paste(a.resize((1000,482),3),(0,0))
def c(im,x,y,w=60,h=48): return im.crop((x-w,y-h,x+w,y+h)).resize((500,400),3)
W.paste(c(a,392,102),(1000,0)); W.paste(c(a,480,50),(1000,402))
# tip: crop origin full px (960,0)
tw,th=t.size; W.paste(t.crop((150,40,290,210)).resize((500,607),3),(0,500)); W.paste(g.crop((int((960+300)*k),int(80*k),int((960+580)*k),int(420*k))).resize((500,607),3),(500,500)); W.save(S+'zoom_fix2.png')
