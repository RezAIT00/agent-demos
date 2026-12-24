import sys,os
from PIL import Image
t=sys.argv[1]; ns=sys.argv[2:]; ims=[Image.open(f"stills/COURT/{t}_{n}.png").convert("RGB") for n in ns if os.path.exists(f"stills/COURT/{t}_{n}.png")]
c=3 if len(ims)>4 else 2; w=1920//c; h=w*9//16; W=Image.new("RGB",(w*c,h*((len(ims)+c-1)//c)))
for k,m in enumerate(ims): W.paste(m.resize((w,h),Image.LANCZOS),(k%c*w,k//c*h))
W.save(f"stills/COURT/{t}_sheet.png")
