"""One short GPU turn at a time. Do not start this while a previous seat06 job runs."""
import os,subprocess,sys,time
from pathlib import Path
here=Path(__file__).resolve().parent
folder=here/'mine'
root=here.parent
queue=['node','{{RENDER_QUEUE}}']
blender=r'{{BLENDER}}'
def missing():
    return [f for f in range(159,270) if not (folder/f'{f:04d}.json').is_file()]
def clock():return time.strftime('%H:%M:%S')
if __name__=='__main__':
    while (todo:=missing()) and clock()<'15:13:10':
        batch=todo[:21]
        log=here/f'mine_{batch[0]}.log'
        status=subprocess.check_output(queue+['--status'],stderr=subprocess.STDOUT,cwd=root,encoding="utf-8",errors="replace")
        if any('refuge-seat06' in line or ('waiting' in line.lower() and any(k in line for k in ('seat07','seat09'))) for line in status.splitlines()):
            print(clock(),"yielding",status,flush=True)
            time.sleep(3)
            continue
        print(clock(),"next",batch[0],batch[-1],"pending",len(todo),flush=True)
        with open(log,'w',encoding="utf8") as stream:
            subprocess.run(queue+['--name','refuge-seat06','--',blender,'-b','--factory-startup','-noaudio','--enable-autoexec',str(here/'mine_B.blend'),'--python-exit-code','1','-P',str(here/'mine_render.py'),'--',','.join(map(str,batch)),'26'],cwd=root,stdout=stream,stderr=subprocess.STDOUT,check=True)
        if len(missing())>=len(todo):break
        print(clock(),"remaining",len(missing()),flush=True)
    print(clock(),'still needed',missing())
