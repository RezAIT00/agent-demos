"""approve.py S08|S09 FRAMES : DIRECTOR's permission 13:15 for the last round only: S08 at most 30 frames, S09 at most 24, needs the safe copies, raises the rev by one, changes nothing else."""
import sys,json,os,glob,time; sys.path.insert(0,'render'); import farm as F
s,spec=sys.argv[1:3]; test='--test' in sys.argv; cap={'S08':30,'S09':24}[s]; n={'S08':64,'S09':156}[s]
fr=F.frames_of(spec,n); assert fr and len(set(fr))==len(fr)<=cap,f'{len(fr)} frames, allowed {cap}'
assert len(F.frames_of(spec,10**6))==len(fr),'frame outside the shot'
for d,e in (('exr','exr'),('graded','png')): assert len(glob.glob(f'render/safe/{d}_{s}/[0-9]*.{e}'))==n,'safe copy incomplete'
assert time.strftime('%H%M')<'1339','too late to render before 13:44'
p='render/APPROVED.json'; a=json.load(open(p)); b=os.path.getmtime(f'render/scenes/{s}.blend')
assert b>os.path.getmtime(f'render/safe/state/{s}.json')+1,'scene was not saved again since the last lock'
a[s]={'rev':a[s]['rev']+1,'frames':spec}; print('approve',s,a[s],len(fr),'frames, scene saved',time.strftime('%X',time.localtime(b)))
if not test: json.dump(a,open(p+'.t','w'),indent=1); os.replace(p+'.t',p)
