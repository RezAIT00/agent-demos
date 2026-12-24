# rate.py SECONDS : work done by the farm in the last SECONDS, per shot, plus "shot-normalised" total (frames weighted by that shot's own seconds alone, ref below)
import glob,sys,time,os
S=int(sys.argv[1]); now=time.localtime(); n=now.tm_hour*3600+now.tm_min*60+now.tm_sec; tot=0
for p in glob.glob('render/log/S*.csv'):
    r=[l.strip().split(',') for l in open(p)]; f=lambda h:int(h[:2])*3600+int(h[3:5])*60+int(h[6:8])
    w=[min(1,max(0,(f(x[0])-(n-S)))/float(x[3])) for x in r if f(x[0])>n-S]
    if w: print(os.path.basename(p)[:-4],"frames %.1f"%sum(w),"mean s %.1f"%(sum(float(x[3]) for x in r if f(x[0])>n-S)/len(w)),end=' | '); tot+=sum(w)
print("all %.2f frames/min"%(tot*60/S))
