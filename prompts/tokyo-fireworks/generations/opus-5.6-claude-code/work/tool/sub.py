import sys,json
def sub(p,pairs):
    s=open(p,encoding='utf8').read()
    for a,b in pairs:
        if a not in s: print('MISSING in',p,':',a[:100]); continue
        s=s.replace(a,b)
    open(p,'w',encoding='utf8').write(s)
