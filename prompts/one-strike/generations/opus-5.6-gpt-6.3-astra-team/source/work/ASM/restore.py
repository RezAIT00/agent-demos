"""restore.py S08|S09 [ROOT] : puts EXRs and graded pictures of the first final back (file times kept). The changed frames are kept in render/frames/_old/SID_lastround. ROOT is for tests."""
import sys,os,glob,shutil,filecmp
s=sys.argv[1]; R=sys.argv[2] if len(sys.argv)>2 else 'render'; k=f'{R}/frames/_old/{s}_lastround'; c=0
for d,t in ((f'render/safe/exr_{s}',f'{R}/frames/{s}'),(f'render/safe/graded_{s}',f'{R}/graded/{s}')):
    for p in sorted(glob.glob(d+'/[0-9]*.*')):
        if not p.endswith(('.exr','.png')): continue
        q=os.path.join(t,os.path.basename(p)); same=os.path.exists(q) and os.path.getsize(q)==os.path.getsize(p) and abs(os.path.getmtime(q)-os.path.getmtime(p))<1
        if same: continue
        if os.path.exists(q): os.makedirs(k,exist_ok=True); shutil.copy2(q,k)
        shutil.copy2(p,q+'.r'); os.replace(q+'.r',q); c+=1
    for l in glob.glob(t+'/*.lock'): print('LOCK still there:',l)
    bad=[p for p in glob.glob(d+'/[0-9]*.*') if not filecmp.cmp(p,os.path.join(t,os.path.basename(p)),shallow=False)]; print(t,'identical to safe copy:',not bad,bad[:3])
print('restored',c,'files')
