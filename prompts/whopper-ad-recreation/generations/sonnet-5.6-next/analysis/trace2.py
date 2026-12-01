import numpy as np, json
exec(open('trace.py').read().split("if __name__ == '__main__':")[0].replace("HERE = os.path.dirname(os.path.abspath(__file__))","HERE='.'"))
im=load(0)
save('sign', trace(mask_lum(im,88,invert=True,soft=24),(222,36,1482,124),eps=1.6,min_area=6,corner_deg=40), 0)
# embossed lettering on the handle bar: local-contrast mask
L=im@np.array([0.2126,0.7152,0.0722],np.float32)
bg=cv2.medianBlur(L.astype(np.uint8),41).astype(np.float32)
a=np.clip((L-bg-10)/10+0.5,0,1); a[958:965,:]=0
save('panel_text', trace(a,(515,962,890,64),eps=1.5,min_area=14,corner_deg=45), 0)
preview(['sign','panel_text'],'crops/tr_sign.png')
