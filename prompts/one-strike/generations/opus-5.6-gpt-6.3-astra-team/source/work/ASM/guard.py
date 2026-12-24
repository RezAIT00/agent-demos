"""guard.py (ASM): DIRECTOR's rule 11:28. Video memory over 30 GB for more than a minute -> farm goes to one worker (W1 leaves after its frame); back to two when 9 GB stay free for 30 s. Only talks to my own farm."""
import sys,time,json,os,subprocess; sys.path.insert(0,'tools'); import qlock
def farm(*a): subprocess.run([sys.executable,'render/farm.py',*a],capture_output=True)
def say(t): open('render/log/guard.log','a').write(f"[{time.strftime('%X')}] {t}\n")
def shot(who):          # what this worker renders now, from farm.log
    s=None
    for l in open('render/log/farm.log',errors='ignore'):
        if f"] {who} starts " in l: s=l.split(' starts ')[1].split(',')[0]
        if f"] {who} left " in l: s=None
    return s
sys.path.insert(0,'render'); import farm as F
def shared():           # GB of my workers' data that sits in slow shared GPU memory: {who: (pid, GB)}
    ps=r'''$w=@{}; Get-CimInstance Win32_Process -Filter "Name='blender.exe'" | ?{ $_.CommandLine -match 'worker\.py -- \S+ \S+ (W\d)' } | %{ $w["$($_.ProcessId)"]=$Matches[1] }; (Get-Counter '\GPU Process Memory(*)\Shared Usage' -EA SilentlyContinue).CounterSamples | %{ if($_.InstanceName -match 'pid_(\d+)_' -and $w[$Matches[1]]){ "$($w[$Matches[1]]) $($Matches[1]) $([math]::Round($_.CookedValue/1GB,2))" } }'''
    try: r=subprocess.run(['powershell','-NoProfile','-Command',ps],capture_output=True,text=True,timeout=25).stdout.split('\n')
    except Exception: return {}
    return {x[0]:(int(x[1]),float(x[2].replace(',','.'))) for x in (l.split() for l in r) if len(x)==3}
def recycle(who,pid):   # leave after the current frame and start the same shot afresh; if that takes over 150 s, stop the process (my own worker)
    n=open('render/log/farm.log',errors='ignore').read().count(f'{who} left '); F.setctl(recycle=[who]); t=time.time()
    while open('render/log/farm.log',errors='ignore').read().count(f'{who} left ')==n:
        if time.time()-t>150: subprocess.run(['taskkill','/F','/PID',str(pid)],capture_output=True); say(f'{who} did not leave in time, stopped pid {pid}'); break
        time.sleep(1)
    F.setctl(recycle=[])
if '--test' in sys.argv: print('shared',shared()); sys.exit()
full=ok=0; one=False; k=0; say('GUARD up')
while time.strftime('%H%M')<'1355':
    v=qlock.vram_free()+0; full=full+3 if v<2 else 0; ok=ok+3 if v>9 else 0
    if not one and full>60:
        s=shot('W1'); say(f'video memory full for a minute ({v:.1f} GB free): one worker, W1 leaves {s}'); farm('procs','1'); one=True
        if s:
            farm('hold',s); t=time.time()
            while shot('W1') and time.time()-t<240: time.sleep(2)
            farm('release',s)
    elif one and ok>30: say(f'{v:.1f} GB free again: two workers'); farm('procs','2'); one=False; full=0
    k+=1
    if k%10==0 and v>4:
        for who,(pid,g) in shared().items():
            if g>.3: say(f'{who} {shot(who)} has {g} GB in shared memory while {v:.1f} GB are free: restarting it after its frame'); recycle(who,pid)
    time.sleep(3)
