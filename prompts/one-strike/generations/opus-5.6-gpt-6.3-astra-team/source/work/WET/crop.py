import sys; from PIL import Image
a=Image.open('stills/SPARKS/S08_v4_0014.png').convert('RGB'); b=Image.open('stills/WET/S08_dry_0014.png').convert('RGB'); print(a.size,b.size)
W,H=a.size; a=a.crop((int(W*.3),0,int(W*.3)+int(W*.38),H)).resize((760,int(760*H/(W*.38)))) ; b=b.resize(a.size)
o=Image.new('RGB',(1530,a.size[1])); o.paste(a,(0,0)); o.paste(b,(770,0)); o.save('tmp/wet/s8cmp.png'); print(o.size)
