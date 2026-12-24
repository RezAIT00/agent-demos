import sys; from PIL import Image
n=sys.argv[2:]; I=[Image.open(f'stills/WET/{x}.png').convert('RGB') for x in n]; w,h=I[0].size
o=Image.new('RGB',((w*2+8)*len(I),h*2)); [o.paste(i.resize((w*2,h*2)),(k*(w*2+8),0)) for k,i in enumerate(I)]; o.save(sys.argv[1]); print(o.size)
