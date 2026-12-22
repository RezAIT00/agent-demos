"""list (or with 'do' delete) downloads the mix does not use; licences, head and room sets stay"""
import os,json,sys; R='../../audio/raw/'; U=set(json.load(open('../../audio/placed.json'))['used']); t=0; k=0
for d in ('sonniss','fsd50k','adobe'):
    for a,_,fs in os.walk(R+d):
        for f in fs:
            p=os.path.join(a,f).replace('\\','/'); n=p[len(R):]
            if f.lower().endswith(('.wav','.flac')) and n not in U:
                s=os.path.getsize(p); t+=s; k+=1
                if 'do' in sys.argv and s>5e6: os.remove(p)
                elif s>20e6: print(round(s/1e6),n)
print(k,'unused files',round(t/1e6),'MB')
