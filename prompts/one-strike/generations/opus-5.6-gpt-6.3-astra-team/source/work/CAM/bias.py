import cv2,numpy as np,subprocess,sys
cv2.setNumThreads(2); fn=sys.argv[1]
def yuv(n):
    b=subprocess.run(['ffmpeg','-v','error','-threads','2','-ss',f'{(n-1)/24:.5f}','-i',f'render/one_strike_{fn}.mp4','-frames:v','1','-pix_fmt','yuv420p','-f','rawvideo','-'],capture_output=True).stdout
    a=np.frombuffer(b,np.uint8).astype(np.float32); Y=a[:1080*1920].reshape(1080,1920); U=a[1080*1920:1080*1920*5//4].reshape(540,960); V=a[1080*1920*5//4:].reshape(540,960)
    y=(cv2.resize(Y,(960,540),interpolation=cv2.INTER_AREA)-16)*255/219; u=(U-128)*255/224; v=(V-128)*255/224
    return np.dstack([y+1.8556*u, y-.187324*u-.468124*v, y+1.5748*v])
for k,s,f in [('S07',454,46),('S10',758,92),('S01',0,60),('S08',538,30),('S05',302,28)]:
    q=cv2.resize(cv2.imread(f'render/graded/{k}/{f:04d}.png').astype(np.float32),(960,540),interpolation=cv2.INTER_AREA); x=yuv(f+s); g=q.mean(2); m=(g>3)&(g<25)
    d=cv2.blur(x,(8,8))-cv2.blur(q,(8,8)); print(fn,k,f,'dark areas: mean shift B %.2f G %.2f R %.2f'%tuple(d[m].mean(0)),'| p95 %.2f'%np.percentile(np.abs(d[m]),95),'| all: B %.2f G %.2f R %.2f'%tuple(d.mean((0,1))))
