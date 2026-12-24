import sys; from PIL import Image
t,v=sys.argv[1],sys.argv[2].split(','); a=[Image.open(f'stills/HAIR/{t}_{x}.png').convert('RGB') for x in v]; W,H=a[0].size; n=2 if len(a)>1 else 1
w=Image.new('RGB',(W*n,H*((len(a)+n-1)//n))); [w.paste(i,((k%n)*W,(k//n)*H)) for k,i in enumerate(a)]; w.save('stills/HAIR/sheet.png')
