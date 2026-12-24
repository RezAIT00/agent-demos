"""encode test: 72 frames 1080p moving picture (slow push + rain streaks redrawn every frame), graded, H.264 at 5 Mbps, decoded again and compared"""
import sys, os, subprocess, json, time, numpy as np, cv2, multiprocessing as mp
sys.path.insert(0,'post'); import grade as G
FF='ffmpeg'; W,H,N=1920,1080,72
V={'g0':dict(grain=0),'now':{},'soft':dict(grain_px=1.7,grain=.0085),'big':dict(grain_px=1.7,grain=.013),'half':dict(grain=.005,grain_px=1.4)}
def frame(a):
    f,v=a; cv2.setNumThreads(1); src,_=G.read('work/LOOK/m1_S01_b_0100.exr'); z=1+.0006*f; h,w=src.shape[:2]; k=W/w*z
    b=cv2.warpAffine(src,np.float32([[k,0,W/2-w/2*k],[0,k,H/2-h/2*k]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0)
    r=np.random.default_rng(1000+f); L=np.zeros((H,W),np.float32)
    for wd,n,lo,hi,am,bl in ((1,900,25,70,.10,.5),(1,350,60,150,.22,.8),(2,60,150,320,.30,2.0)):
        t=np.zeros((H,W),np.float32)
        for i in range(n):
            x,y,l=r.uniform(0,W),r.uniform(-100,H),r.uniform(lo,hi); cv2.line(t,(int(x*16),int(y*16)),(int((x+l*.05)*16),int((y+l)*16)),float(am*r.uniform(.2,1)),wd,cv2.LINE_AA,4)
        L+=cv2.GaussianBlur(t,(0,0),bl)
    b+=L[...,None]*np.float32([.8,.9,1]); return f,v,G.grade(b,None,'S01',f,V[v])
def dec(p): 
    o=subprocess.run([FF,'-v','error','-i',p,'-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout; return np.frombuffer(o,np.uint8).reshape(-1,H,W,3)
if __name__=='__main__':
    t0=time.time(); names=sys.argv[1].split(','); 
    with mp.Pool(6) as P:
        for v in names:
            A=np.stack([x[2] for x in P.imap(frame,[(f,v) for f in range(1,N+1)])]); 
            res=[]
            for tag,vf in (('x',[]),):
                p=f'work/LOOK/enc/{v}.mp4'; c=[FF,'-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-preset','medium','-profile:v','high','-b:v','5M','-maxrate','6M','-bufsize','10M','-pix_fmt','yuv420p',p]
                subprocess.run(c,input=A.tobytes()); D=dec(p); q=[24,47,60]; g=lambda i:cv2.cvtColor(i,cv2.COLOR_BGR2GRAY).astype(np.float32)
                hp=lambda i:i-cv2.GaussianBlur(i,(0,0),2)
                kept=np.mean([hp(g(D[i])).std()/hp(g(A[i])).std() for i in q]); psnr=np.mean([cv2.PSNR(A[i],D[i]) for i in q])
                blk=[]
                for i in q:
                    d=np.abs(np.diff(g(D[i]),axis=1)); e=np.abs(np.diff(g(A[i]),axis=1)); blk.append((d[:,7::8].mean()/d[:,3::8].mean())/(e[:,7::8].mean()/e[:,3::8].mean()))
                print('ENC',v,'kept detail %.2f'%kept,'psnr %.1f'%psnr,'blocking %.3f'%np.mean(blk),'Mbps %.2f'%(os.path.getsize(p)*8/N*24/1e6),'t',round(time.time()-t0),flush=True)
                cv2.imwrite(f'work/LOOK/enc/{v}.png',np.hstack([A[47][380:740,300:1100],D[47][380:740,300:1100]]))
