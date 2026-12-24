"""v5 steel maps, small and calm: hamon 8192x1024 (512 rows = 32 mm per side). u = z/0.72, v = side/2 + d/0.064"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, cv2
W,H=8192,512; x=np.linspace(0,720,W,dtype=np.float32); d=((np.arange(H)+.5)/H*32).astype(np.float32)[:,None]
ss=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
def n1(r,mm):
    g=cv2.GaussianBlur(r.standard_normal((1,W)).astype(np.float32),(0,0),mm*W/720); return (g/g.std())[0]
def n2(r,a,b):
    g=cv2.GaussianBlur(r.standard_normal((H//2,W//2)).astype(np.float32),(0,0),a*W/720/2,sigmaY=b*H/32/2); return cv2.resize(g/g.std(),(W,H),interpolation=cv2.INTER_CUBIC)
for sw,seed,mean,L,A in (('A',5,5.6,27,1.0),('B',9,5.4,15,1.25)):
    base=np.random.default_rng(seed); ph=np.cumsum(1/(L*(1+.22*n1(base,30)).clip(.5,1.6)))*720/W; bl=n1(base,16); out=[]
    for s in (0,1):
        r=np.random.default_rng(seed*10+s); h=mean+A*np.sin(2*np.pi*ph)*(.75+.25*np.tanh(bl))+.28*bl+.16*n1(r,5)
        if sw=='B': h+=.45*(np.abs(np.sin(2*np.pi*ph))**1.6-.5)
        ys=ss(670,684,x); h=h*(1-ys)+ys*4.4; h=h*(.35+.65*ss(0,45,x))
        soft=1.75+.25*np.tanh(n1(r,20)); sg=(h[None]-d)+.13*n2(r,1.6,.9)
        w=ss(-.5,.5,sg/soft[None])                                      # 1.5-2 mm of mist
        w=w*(.80+.05*n2(r,9,2.5)*.6)+.07*np.exp(-((sg-.7)/.7)**2)       # hardly brighter where the crystals sit
        out.append(np.clip(w,0,1))
    a=np.vstack(out)*255+np.random.default_rng(1).random((2*H,W))*.99; a=a.clip(0,255).astype(np.uint8)[::-1]
    for t in ('','_lite'): cv2.imwrite(f'publish/tex/KATANA/{sw}_hamon{t}.png',a)
    ha=cv2.resize(cv2.imread(f'tmp/KAT_old/{sw}_hada.png',0),(W,2*H),interpolation=cv2.INTER_AREA)
    for t in ('','_lite'): cv2.imwrite(f'publish/tex/KATANA/{sw}_hada{t}.png',ha)
    cv2.imwrite(f'tmp/KAT2_{sw}.jpg',cv2.resize(a[H:,3000:4500],(1800,614)))
