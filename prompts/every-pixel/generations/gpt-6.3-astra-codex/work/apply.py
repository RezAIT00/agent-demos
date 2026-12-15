import sys
from pathlib import Path
from hashlib import sha256
import subprocess
V={'base':"[.53,.007,1.59,2.44, .12,1.35,-1.85],[1.23,.36,1.87,1.65, .37,1.87,-2.64]",
   'A':"[.53,-.06,1.555,2.5, .06,1.27,-1.7],[1.23,.25,1.74,1.85, .3,1.68,-2.4]",
   'A2':"[.53,-.09,1.54,2.6, .04,1.24,-1.6],[1.23,.18,1.66,2.0, .24,1.55,-2.2]",
   'B':"[.53,.03,1.62,2.15, .14,1.42,-1.95],[1.23,.42,1.95,1.25, .42,1.98,-2.8]"}
k=sys.argv[1]
p=Path('src/routes.js');s=p.read_text(encoding='utf-8')
assert s.count(V['base'])==1
p.write_text(s.replace(V['base'],V[k]),encoding='utf-8')
subprocess.run(['python','assemble.py','--lock'],check=True)
a=Path('every-pixel.html').read_bytes();b=Path(f'work/vt/{k}.html').read_bytes()
assert a==b, 'assembled HTML differs from tested variant'
Path('work/CHOSEN').write_text(k+' '+sha256(a).hexdigest())
print('chosen',k,sha256(a).hexdigest())
