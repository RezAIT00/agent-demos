"""auto.py [--once] : every 45 s grades new or re-rendered farm frames of every shot (3 workers); a changed setting or grade code re-grades the whole shot. S01P is a plate for S01, not graded."""
import os,sys,json,glob,time,hashlib,subprocess; os.environ['OPENBLAS_NUM_THREADS']='1'; sys.path.insert(0,'post'); PY=sys.executable
def once():
    for d in sorted(glob.glob('render/frames/S??')):
        s=os.path.basename(d); E=glob.glob(d+'/[0-9][0-9][0-9][0-9].exr')
        if not E: continue
        o=f'render/png/{s}'; os.makedirs(o,exist_ok=True); D=json.load(open('post/grade.json')); h=hashlib.md5((json.dumps({**D['base'],**D.get(s,{})},sort_keys=True)+open('post/grade.py').read()+(open('post/haze.py').read() if D.get(s,{}).get('haze') else '')).encode()).hexdigest()
        k=o+'/settings.md5'; same=os.path.exists(k) and open(k).read()==h
        T=[e for e in sorted(E) if not same or not os.path.exists(p:=f'{o}/{os.path.basename(e)[:4]}.png') or os.path.getmtime(p)<os.path.getmtime(e)]
        if T:
            for i in range(0,len(T),60):
                r=subprocess.run([PY,'post/grade.py','--shot',s,'--jobs','3','--in',*T[i:i+60],'--out',*[f'{o}/{os.path.basename(e)[:4]}.png' for e in T[i:i+60]]],capture_output=True,text=True)
                if r.returncode: print(time.strftime('%X'),s,'ERROR',r.stderr[-300:],flush=True); break
            else: open(k,'w').write(h); print(time.strftime('%X'),s,'graded',len(T),'of',len(E),flush=True)
while True:
    try: once()
    except Exception as x: print('ERROR',x,flush=True)
    if '--once' in sys.argv: break
    time.sleep(45)
