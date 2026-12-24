"""sheet.py out.png cols width files..."""
import sys; from PIL import Image
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); im=[Image.open(f).convert("RGB") for f in sys.argv[4:]]; h=round(w*im[0].height/im[0].width)
s=Image.new("RGB",(c*w,-(-len(im)//c)*h)); [s.paste(i.resize((w,h),Image.LANCZOS),((k%c)*w,(k//c)*h)) for k,i in enumerate(im)]; s.save(o)
