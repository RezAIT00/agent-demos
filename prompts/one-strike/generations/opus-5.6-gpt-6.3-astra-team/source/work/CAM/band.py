"""banding test: real finals -> x264 at the delivery settings -> decode; measure how much grain survives in the darkest smooth areas and how many 16x16 blocks go flat"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import sys,subprocess,numpy as np,cv2; sys.path.insert(0,'post'); import edit as E
cv2.setNumThreads(1); W,H=1920,1080
def enc(files,x,dith=0,seed=0):
    o=f'tmp/cam/band_{seed}.mp4'; c=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','24','-i','-','-vf',E.VF if hasattr(E,'VF') else 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format=yuv420p','-c:v','libx264','-profile:v','high','-threads','3']+x+[o]
    p=subprocess.Popen(c,stdin=subprocess.PIPE); r=np.random.default_rng(5)
    for f in files:
        a=E.rd(f)
        if dith: g=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),.55); g*=dith/g.std(); y=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32); a=np.clip(a+(g*np.clip(1.15-y/140,.25,1))[...,None]+.5,0,255).astype(np.uint8)
        p.stdin.write(a.tobytes())
    p.stdin.close(); p.wait(); d=subprocess.run(['ffmpeg','-v','error','-i',o,'-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=bgr24','-f','rawvideo','-'],capture_output=True).stdout
    return np.frombuffer(d,np.uint8).reshape(-1,H,W,3),os.path.getsize(o)*8/len(files)*24/1e6
def meas(a,ref):
    y=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32); z=cv2.cvtColor(ref,cv2.COLOR_BGR2GRAY).astype(np.float32)
    B=lambda q:q[:1072].reshape(67,16,120,16).transpose(0,2,1,3).reshape(67*120,256); b,r=B(y),B(z); m=r.mean(1); s=r.std(1); k=(m>3)&(m<60)&(s<np.percentile(s[(m>3)&(m<60)],35))    # dark smooth blocks of the source
    return b[k].std(1).mean(),r[k].std(1).mean(),((b[k].max(1)-b[k].min(1))<=1).mean()*100,((r[k].max(1)-r[k].min(1))<=1).mean()*100,k.sum()
if __name__=='__main__':
    j=int(sys.argv[1]); k,r=[('S07',range(40,64)),('S10',range(70,94)),('S01P',range(82,106)),('S06',range(1,25))][j]; F=[f'render/graded/{k}/{f:04d}.png' for f in r]; ref=[E.rd(f) for f in F]; pic=[]
    M=['-preset','slow','-bf','2','-g','48']; X=['-b:v','22M','-maxrate','25M','-bufsize','40M']
    for n,x,d in (('master crf12',M+['-crf','12'],0),('X 22M',M+X,0),('X 22M film aq',M+X+['-tune','film','-aq-mode','3','-aq-strength','0.9'],0),('X 22M aq3 +grain .7',M+X+['-tune','film','-aq-mode','3','-aq-strength','0.9'],.7),('phone: X re-encoded 5M',None,0)):
        if x: D,mb=enc(F,x,d,j)
        else:
            q=f'tmp/cam/band_{j}'; subprocess.run(['ffmpeg','-y','-v','error','-i',q+'.mp4','-c:v','libx264','-preset','medium','-b:v','5M','-maxrate','6M','-bufsize','10M','-threads','3',q+'b.mp4']); D=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',q+'b.mp4','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=bgr24','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,H,W,3); mb=5
        m=np.mean([meas(D[i],ref[i]) for i in (8,12,16)],0); print(f"BAND {k} {n:24s} {mb:5.1f} Mbit  dark grain std {m[0]:.2f} (source {m[1]:.2f})  flat blocks {m[2]:.1f} % (source {m[3]:.1f} %)  psnr {cv2.PSNR(D[12],ref[12]):.1f}",flush=True); pic.append((n,D[12]))
    y=cv2.cvtColor(ref[12],cv2.COLOR_BGR2GRAY).astype(np.float32); g=cv2.GaussianBlur(np.abs(y-cv2.GaussianBlur(y,(0,0),12))+(y>70)*40,(0,0),60); q=g[180:900,320:1600]; cy,cx=np.unravel_index(np.argmin(q),q.shape); cy+=180-180; cx+=320-320
    cv2.imwrite(f'tmp/cam/band_{k}.png',np.hstack([np.clip(a[cy:cy+360,cx:cx+480].astype(float)*5,0,255).astype(np.uint8) for a in [ref[12]]+[p[1] for p in pic]][:6]))
