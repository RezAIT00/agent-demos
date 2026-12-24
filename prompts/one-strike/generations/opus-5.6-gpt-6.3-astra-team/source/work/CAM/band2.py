"""chroma + luma banding: own float RGB->YUV420 with TPDF dither (and fine grain) against plain swscale. Low-passed colour error in dark smooth areas."""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import sys,subprocess,numpy as np,cv2; sys.path.insert(0,'post'); import edit as E
cv2.setNumThreads(1); W,H=1920,1080; R=np.random.default_rng(7)
def tile(h,w,ch): return ((R.random((h+64,w+64,ch),np.float32)-R.random((h+64,w+64,ch),np.float32)))
TY,TC=tile(H,W,1),tile(H//2,W//2,2); GR=cv2.GaussianBlur(R.normal(0,1,(H+64,W+64)).astype(np.float32),(0,0),.55); GR/=GR.std()
def yuv(a,dith,grain,f):
    r=np.random.default_rng(f); x,y=r.integers(0,64,2); a=a.astype(np.float32); Y=a@np.float32([.0722,.7152,.2126]); s=cv2.resize(a,(W//2,H//2),interpolation=cv2.INTER_AREA); y2=s@np.float32([.0722,.7152,.2126]); C=np.stack([(s[...,0]-y2)/1.8556,(s[...,2]-y2)/1.5748],-1)*(224/255)+128
    if grain: Y=Y+grain*GR[y:y+H,x:x+W]*np.clip(1.15-Y/140,.25,1)
    Y=Y*(219/255)+16; Y=Y+dith*TY[y:y+H,x:x+W,0]; C=C+dith*TC[y:y+H//2,x:x+W//2]; q=lambda v,lo,hi:np.clip(v+.5,lo,hi).astype(np.uint8); C=q(C,16,240); return q(Y,16,235).tobytes()+C[...,0].tobytes()+C[...,1].tobytes()
def run(ref,x,dith,grain,j,first):
    o=f'tmp/cam/b2_{j}.mp4'; own=dith is not None; c=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','yuv420p' if own else 'bgr24','-s','1920x1080','-r','24','-i','-']+([] if own else ['-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format=yuv420p'])+['-c:v','libx264','-profile:v','high','-threads','3','-preset','slow','-bf','2','-g','48']+x+[o]
    p=subprocess.Popen(c,stdin=subprocess.PIPE)
    for i,a in enumerate(ref): p.stdin.write(yuv(a,dith,grain,first+i) if own else a.tobytes())
    p.stdin.close(); p.wait(); return dec(o),os.path.getsize(o)*8/len(ref)*24/1e6
def dec(o): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',o,'-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int+bicubic,format=bgr24','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,H,W,3)
def meas(a,r):
    L=lambda q:cv2.GaussianBlur(q.astype(np.float32),(0,0),5); l,k=L(a),L(r); y=k@np.float32([.0722,.7152,.2126]); m=(y>2)&(y<45); d=l-k; dy=d@np.float32([.0722,.7152,.2126]); ch=np.abs(d-dy[...,None]).max(-1); return np.percentile(np.abs(dy[m]),95),np.percentile(ch[m],95),np.sqrt((ch[m]**2).mean()),cv2.PSNR(a,r)
if __name__=='__main__':
    j=int(sys.argv[1]); k,r=[('S07',range(44,60)),('S10',range(80,96)),('S01P',range(90,106)),('S06',range(1,17))][j]; ref=[E.rd(f'render/graded/{k}/{f:04d}.png') for f in r]; pic=[ref[8]]; X=['-b:v','22M','-maxrate','25M','-bufsize','40M']; aq=['-tune','film','-aq-mode','3','-aq-strength','0.9']
    for n,x,d,g in (('master now',['-crf','12'],None,0),('master dither',['-crf','12','-chroma_qp_offset','-3'],1.,0),('X now',X,None,0),('X dither',X+aq+['-chroma_qp_offset','-3'],1.,0),('X dither+grain .6',X+aq+['-chroma_qp_offset','-3'],1.,.6)):
        D,mb=run(ref,[('-x264-params' if q=='-chroma_qp_offset' else q) if q!='-3' else 'chroma-qp-offset=-3' for q in x],d,g,j,r[0]); m=np.mean([meas(D[i],ref[i]) for i in (4,8,12)],0); pic.append(D[8]); print(f"B2 {k} {n:20s} {mb:5.1f} Mbit  dark luma err p95 {m[0]:.2f}  dark colour err p95 {m[1]:.2f} rms {m[2]:.2f}  psnr {m[3]:.1f}",flush=True)
        if n in('X now','X dither+grain .6'):
            subprocess.run(['ffmpeg','-y','-v','error','-i',f'tmp/cam/b2_{j}.mp4','-c:v','libx264','-preset','medium','-b:v','5M','-maxrate','6M','-bufsize','10M','-threads','3',f'tmp/cam/b2_{j}p.mp4']); D=dec(f'tmp/cam/b2_{j}p.mp4'); m=np.mean([meas(D[i],ref[i]) for i in (4,8,12)],0); print(f"B2 {k}   after a 5M site re-encode: luma {m[0]:.2f} colour p95 {m[1]:.2f} rms {m[2]:.2f}",flush=True)
    c={'S07':(1000,700),'S10':(60,60),'S01P':(1400,60),'S06':(60,60)}[k]; crop=lambda a:np.clip(a[c[1]:c[1]+360,c[0]:c[0]+640].astype(float)*4,0,255).astype(np.uint8); cv2.imwrite(f'tmp/cam/b2_{k}.png',np.vstack([np.hstack([crop(a) for a in pic[:3]]),np.hstack([crop(a) for a in pic[3:6]])]))
