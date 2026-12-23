"""Re-render into an isolated set. The director's comparison frames go first."""
from launch import HERE,ROOT,flags,TURN,valid
import sys,subprocess,hashlib,time
snapshot=HERE/'out'/'macroA2'/'master.blend'
assert hashlib.sha256(snapshot.read_bytes()).hexdigest()=='eee17d29f4ca57dff1cada2901da9c62bd85b3cf9493981e6a110fdcad4315f1'
d=HERE/'out'/'drops256'
d.mkdir(exist_ok=True)
pick=[42,46]
more='--final' in sys.argv
if more:
    assert all(valid(d/'beauty'/f'{f:04}.png',(1920,1080)) for f in pick)
    pick=[f for f in range(34,53) if f not in pick]
log=d/('final.log' if more else 'test.log')
cmd=['node',TURN,'--name','refuge-seat10','--',*flags,str(snapshot),'-P',str(HERE/'render.py'),'--','--pass','beauty','--frames',','.join(map(str,pick)),'--data-dir',str(d),'--samples','256','--threshold','0.0125','--bloom','0.105','--resolution','1920x1080','--seconds','558']
with log.open('a',encoding='utf8') as out:
    print(time.strftime('%X'),'Samples 256, threshold 0.0125',pick,flush=True)
    subprocess.run(cmd,cwd=ROOT,stdout=out,stderr=subprocess.STDOUT,check=True)
assert all(valid(d/'beauty'/f'{f:04}.png',(1920,1080)) for f in pick)
print(time.strftime('%X'),'Ready',pick,flush=True)
