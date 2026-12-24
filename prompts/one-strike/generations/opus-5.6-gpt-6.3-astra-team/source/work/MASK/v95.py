from PIL import Image
im=[Image.open(f'render/graded/S01/{f:04d}.png').convert('RGB').crop((700,0,1100,1080)).resize((300,810)) for f in (94,95,96)]
W=Image.new('RGB',(900,810)); [W.paste(q,(300*i,0)) for i,q in enumerate(im)]; W.save('stills/MASK/s01_95.jpg')
