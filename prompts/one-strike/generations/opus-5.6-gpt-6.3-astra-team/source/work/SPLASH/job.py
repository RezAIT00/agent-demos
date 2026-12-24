"""one queued job: sim and/or mesh.  job.py name "sph args" ms vox frames   ('' skips a stage)"""
import sys,subprocess as sp
n,sa,ms,vox,fr=sys.argv[1:6];py=sys.executable;R=lambda c,l:sp.run(c,stdout=open(l,'w'),stderr=sp.STDOUT,stdin=sp.DEVNULL).returncode
rc=0
if sa: rc=R([py,'work/SPLASH/sph.py',*sa.split(),'--out',f'tmp/splash/{n}','--ms',ms],f'tmp/splash/{n}.log')
if fr and not rc: rc=R([py,'work/SPLASH/mesh.py',f'tmp/splash/{n}',f'tmp/splash/{n}m','--vox',vox,'--frames',fr],f'tmp/splash/{n}m.log')
sys.exit(rc)
