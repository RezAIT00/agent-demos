"""clipsheet.py TAG : contact sheet, mp4 (8 fps, real speed) and brightness-over-time table of a step-3 preview"""
import sys,glob,re,subprocess,os,numpy as np; from PIL import Image,ImageDraw
t=sys.argv[1]; f=sorted(glob.glob(f'stills/HAIR/S03_{t}_[0-9]*.png')); n=[int(re.search(r'_(\d{4})\.png',x)[1]) for x in f]; im=[Image.open(x).convert('RGB') for x in f]
W,H=384,216; c=5; s=Image.new('RGB',(W*c,H*-(-len(f)//c)))
for k,i in enumerate(im): j=i.resize((W,H)); ImageDraw.Draw(j).text((5,4),str(n[k]),fill='yellow'); s.paste(j,((k%c)*W,(k//c)*H))
s.save(f'stills/HAIR/S03_{t}_sheet.png')
ff=re.search(r'FFMPEG\s*=\s*r?"([^"]+)"',open('core/shot.py').read()+open('core/common.py').read()); ff=ff[1] if ff else 'ffmpeg'
fm=[x for x,k in zip(f,n) if k%3==1 or k==66]
l=f'stills/HAIR/_{t}.txt'; open(l,'w').write(''.join(f"file '{os.path.basename(x)}'\nduration 0.125\n" for x in fm)); r=subprocess.run([ff,'-y','-loglevel','error','-f','concat','-safe','0','-i',l,'-vf','fps=24,scale=trunc(iw/2)*2:trunc(ih/2)*2','-c:v','libx264','-crf','16','-pix_fmt','yuv420p',f'stills/HAIR/S03_{t}_motion.mp4'],capture_output=True,text=True); print('mp4',r.returncode,r.stderr[:200]); os.remove(l)
for k,i in enumerate(im):
    a=np.asarray(i).astype('f4'); L=a.max(-1); h,w=L.shape; q=L[int(h*.45):,:int(w*.22)]; print(n[k],'frame %.1f mane %.1f clip%% %.1f'%(L.mean(),q.mean(),(q>=245).mean()*100))
