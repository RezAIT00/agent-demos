import subprocess,numpy as np,cv2
cv2.setNumThreads(2); p=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-ss',f'{535/24:.5f}','-i','render/one_strike_X.mp4','-frames:v','100','-vf','scale=in_color_matrix=bt709:sws_flags=accurate_rnd+full_chroma_int,format=bgr24','-f','rawvideo','-'],stdout=subprocess.PIPE); A={}
for n in range(536,636): A[n]=np.frombuffer(p.stdout.read(1920*1080*3),np.uint8).reshape(1080,1920,3)
def t(n):
    k,l=('S07',n-454) if n<539 else ('S08',n-538) if n<603 else ('S09',n-602); i=cv2.resize(A[n],(640,360),interpolation=cv2.INTER_AREA); cv2.putText(i,f'{n} {k} {l} m{A[n].mean():.0f}',(6,16),0,.5,(0,255,255),1); return i
def sheet(L,o): cv2.imwrite(f'tmp/cam/f/v2_{o}.jpg',np.vstack([np.hstack([t(n) for n in L[i:i+4]]) for i in range(0,len(L),4)]),[1,93])
sheet([537,538]+list(range(539,553)),'a'); sheet([582,590,596,600,601,602,603,604,606,610,616,620],'b'); sheet(list(range(621,633)),'c')
