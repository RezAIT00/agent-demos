"""full.py frames,.. : full-resolution stills from the main reference (looking only)"""
import cv2,sys
fr=sorted(int(x) for x in sys.argv[1].split(',')); c=cv2.VideoCapture('reference/X0QgqzJuhMo.mkv')
for f in fr:
    c.set(cv2.CAP_PROP_POS_FRAMES,int(f/24*60+.5)); ok,im=c.read(); cv2.imwrite(f'work/ref/full/{f}.png',im)
