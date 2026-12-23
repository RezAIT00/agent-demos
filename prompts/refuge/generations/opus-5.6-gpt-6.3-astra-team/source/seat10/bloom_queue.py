"""Serialized sub-30s test turns, with a fresh ticket when a job is interrupted."""
import os,sys,subprocess,time
sys.dont_write_bytecode=True
from launch import *
d=HERE/'tests/bloom'
d.mkdir(exist_ok=True)
if not (d/'master.blend').exists():
    copy(ROOT/'master/manifest.json',d/'manifest.json')
    copy(ROOT/'master/master.blend',d/'master.blend')
print('Benchmark scene',json.loads((d/'manifest.json').read_text())['time'],flush=True)
for topic,n in [('water',2),('macro',12),('bird',12)]:
    labels={'water':['normal_0050','clamp_0050'],'macro':['open_%04d'%i for i in range(1,13)],'bird':['bird_%04d'%i for i in range(600,612)]}[topic]
    def count():
        return sum(len(list((d/label).glob('*.png')))>=2 for label in labels)
    while count()<n:
        start=count()
        log=d/(topic+'.log')
        print(time.strftime('%H:%M:%S'),'Submitting',topic,start,'of',n,flush=True)
        with log.open('a',encoding='utf8') as file:
            result=subprocess.run(['node',TURN,'--name','refuge-seat10','--',*flags,str(d/'master.blend'),'-P',str(HERE/'bloom_test.py'),'--',topic],stdout=file,stderr=subprocess.STDOUT,cwd=ROOT)
        print(time.strftime('%H:%M:%S'),topic,count(),flush=True)
        if result.returncode or count()<=start:
            print(log.read_text()[-1700:]);raise SystemExit(1)
print('BLOOM TEST COMPLETE')
