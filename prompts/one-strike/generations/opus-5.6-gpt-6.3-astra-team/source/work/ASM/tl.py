# tl.py LOG : per frame, where the wall time goes (from cycles info log)
import re,sys
T=lambda l:int(l[:2])*60+float(l[3:9]); P=None; samp=n=0; ev=[]; last=None; big=[]
for l in open(sys.argv[1],errors='ignore'):
    if not re.match(r"\d\d:\d\d\.\d",l): continue
    t=T(l); 
    if last is not None and t-last[0]>.35 and 'Rendered' not in l: big.append((round(t-last[0],1),last[1][25:75].strip(),'->',l[27:75].strip()))
    m=re.search(r"Rendered (\d+) samples in ([\d.]+)",l)
    if m: n+=int(m[1]); samp+=float(m[2])
    last=(t,l)
    if 'Saved:' in l:
        print("FRAME wall %.1f sampling %.1f (%d spp)"%(t-(P if P is not None else 0),samp,n), "gaps:",sorted(big,reverse=True)[:5]); P=t; samp=n=0; big=[]
