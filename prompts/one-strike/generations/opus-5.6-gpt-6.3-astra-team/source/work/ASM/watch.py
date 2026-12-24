"""watch.py [HH:MM]: returns as soon as something needs me: mail, new save, approval, farm trouble, missing cache files, low memory, or the given time."""
import sys,os,time,json,glob; sys.path.insert(0,'tools'); import qlock
sys.stdout.reconfigure(encoding='utf-8'); T=sys.argv[1] if len(sys.argv)>1 else '99:99'
seen=lambda: set(open('board/mail/.seen_ASM').read().split()) if os.path.exists('board/mail/.seen_ASM') else set()
def mail():
    s=seen(); r=[]
    for p in glob.glob('board/mail/*.json'):
        if os.path.basename(p) in s or '_ASM_' in p: continue
        try: d=json.load(open(p,encoding='utf-8'))
        except Exception: continue
        if {'ASM','ALL'}&set(d.get('to',[])) and (d.get('frm')=='DIRECTOR' or any(w in d.get('text','') for w in ('ASM','URGENT')) or d.get('frm') in ('SPARKS','KATANA','LOOK','SLEEVES')): r.append(p)
    return r
sc=lambda:{p:os.path.getmtime(p) for p in glob.glob('render/scenes/S*.blend') if '_tmp' not in p}
s0=sc(); a0=open('render/APPROVED.json').read(); l0=os.path.getsize('render/log/farm.log'); low=0; t0=time.time()
while time.time()-t0<1500:
    time.sleep(3)
    if mail(): print('MAIL'); break
    s=sc(); n=[p for p in s if s.get(p)!=s0.get(p)]
    if n: print('SAVED',n); break
    if open('render/APPROVED.json').read()!=a0: print('APPROVED',open('render/APPROVED.json').read()); break
    new=open('render/log/farm.log',errors='ignore').read()[l0:]
    if any(k in new for k in ('FAILED','DONE','restart','missing')): print('FARM',new); break
    bad=[p for p in glob.glob('render/log/S*_W*.txt') if time.time()-os.path.getmtime(p)<60 and 'Modifier: ' in (x:=open(p,errors='ignore').read()) and 'No such file' in x]
    if bad and 'nocache' not in sys.argv: print('CACHE MISSING',bad); break
    low=low+1 if qlock.free_gb()<0 else 0
    if low>10: print('MEMORY LOW'); break
    vlow=globals().get('vlow',0)+1 if qlock.vram_free()<2 else 0
    if vlow>60: print('VRAM FULL for a minute'); break
    act=[p for p in glob.glob('render/frames/*/*.lock') if open(p).read()!='HOLD']
    if any(time.time()-os.path.getmtime(p)>240 for p in act): print('FRAME STUCK',act); break
    chk=open('work/ASM/checked.txt').read().split(); new=[d for d in os.listdir('render/frames') if d[0]=='S' and d not in chk and len(glob.glob(f'render/frames/{d}/[0-9]*.exr'))>=3]
    if new: print('FIRST FRAMES',new); break
    if time.strftime('%H:%M')>=T: print('TIME'); break
print(time.strftime('%X'))
