# eta.py : end time with 2 workers. s/frame = mean of the last 10 farm frames of a shot (M) or my guess per worker (E)
import csv,glob,os,time,json
G={"S10":19,"S09":9,"S01":13,"S02":12,"S08":15,"S05":17,"S04":7,"S03":12,"S01P":16.5}
u=json.load(open('core/shots.json')); tot=0
for s in ("S01P","S03","S10","S09","S01","S02","S08","S05","S04"):
    a,b=u[s]['used'] if s in u else (1,108); n=sum(1 for f in range(a,b+1) if not os.path.exists(f'render/frames/{s}/{f:04d}.exr'))
    p=f'render/log/{s}.csv'; r=[l.split(',') for l in open(p)][-6:] if os.path.exists(p) else []; r=[float(x[3]) for x in r if time.time()-os.path.getmtime(p)<900 and float(x[3])<40]
    v,k=(sorted(r)[len(r)//2],"M") if len(r)>=4 else (G[s],"E"); tot+=n*v; print(f"{s} {n} left x {v:.1f} {k}",end=' | ')
print("\nend about",time.strftime('%H:%M',time.localtime(time.time()+tot/2*1.03)),"(%.0f min)"%(tot/120*1.03))
