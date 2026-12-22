"""re-reads PLANTS' flower heads into points.json"""
import json; p='work/LIFE/points.json'; d=json.load(open(p)); f=json.load(open('work/PLANTS/flowers.json')); g={}
for n,q,_ in f: g.setdefault(n.replace('lavender ',''),[]).append(q)
print({k:len(v) for k,v in g.items()}); hb=sorted((v for k,v in g.items() if 'house bed' in k),key=lambda v:-sum(q[0] for q in v)/len(v)); lb=sorted((v for k,v in g.items() if 'house bed' not in k),key=lambda v:-sum(q[1] for q in v)/len(v)); h2,h3,h1=hb[:3]; b2,b0=lb[0],lb[-1]
d['bees']=[dict(kind='bee',centres=h2,t0=40.8,t1=60),dict(kind='bee',centres=h3,t0=40.8,t1=47.5),dict(kind='bee',centres=h1,t0=40.8,t1=46),dict(kind='hoverfly',centres=h2[2:]+h3[:3],t0=40.8,t1=60),dict(kind='bee',centres=b2,t0=14.6,t1=24),dict(kind='bee',centres=b2+b0[:2],t0=14.6,t1=24),dict(kind='hoverfly',centres=b0,t0=14.6,t1=24)]
json.dump(d,open(p,'w'),indent=1)
