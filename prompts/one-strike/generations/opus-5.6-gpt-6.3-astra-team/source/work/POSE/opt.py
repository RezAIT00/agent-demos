import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, itertools, re
def bends(p):
    r=[]; S.solve(p,r); f=lambda k,l:float(re.search(k+r' ([\d.]+)',l).group(1)); return [ (f('reach',l),f('gap',l),f('wrist-bend',l)) for l in r[:2]]
for k in ('A_CLASH','B_CLASH','B_STANCE','A_AFTER','B_AFTER'): print('OPT',k,bends(S.POSES[k]))
W=S.place_matrix
for k in ('A_CLASH','B_CLASH'):
    p=S.POSES[k]; D=S.solve(p); print('OPT eyes',k,[round(x,3) for x in W(p)@D['head']@Vector((0,-.13,1.635))],'tsuba',[round(x,3) for x in W(p)@D['sword'].to_translation()])
res=[]
b=S.POSES['A_STANCE']
for az,elv,roll,F,L,U in itertools.product((150,160,170),(0,-12,-22),(0,20,40,60,80),(.20,.27),(.04,.10),(.10,.16)):
    a=math.radians(az); e=math.radians(elv); d=Vector((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))); u=(Vector((0,0,1))-d*d.z).normalized(); side=u.cross(d)
    if side.x<0: side=-side
    ed=u*math.cos(math.radians(roll))+side*math.sin(math.radians(roll)); p=dict(b); p['saya']=dict(p=(F,L,U),d=tuple(d),e=tuple(ed)); q=bends(p); res.append((max(q[0][2],q[1][2])+300*(q[0][1]+q[1][1])+(60 if q[0][0]<.4 else 0),q,(az,elv,roll,F,L,U),[round(x,2) for x in d],[round(x,2) for x in ed]))
res.sort(key=lambda r:r[0])
for r in res[:6]: print('OPT',r)
for roll in (0,20,40): print('OPT roll',roll,[r for r in res if r[2][2]==roll][0])
