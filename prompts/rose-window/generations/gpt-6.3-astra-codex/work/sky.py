import swisseph as s, math, json
from scipy.optimize import minimize_scalar,brentq
jd0=s.julday(2010,9,23,0)
site=(0,49,0)
s.set_topo(*site)
def pos(h,body=0):
 jd=jd0+h/24
 eq=s.calc_ut(jd,body,s.FLG_MOSEPH|s.FLG_EQUATORIAL|s.FLG_TOPOCTR)[0]
 a,b,c=s.azalt(jd,s.EQU2HOR,site,1013,14,eq)
 return (a+180)%360,b
def vec(h,body=0):
 a,b=map(math.radians,pos(h,body))
 return [-math.cos(a)*math.cos(b),math.sin(b),-math.sin(a)*math.cos(b)]
def events():
 for body,lo,hi in [(0,5,18),(1,17,31)]:
  for op in (s.CALC_RISE,s.CALC_MTRANSIT,s.CALC_SET):
   t=(s.rise_trans(jd0+lo/24,body,op,site,1013,14,s.FLG_MOSEPH)[1][0]-jd0)*24
   print(body,op,t,pos(t,body))
 t0=brentq(lambda t:pos(t)[1]-6,6,7)
 t1=minimize_scalar(lambda t:math.dist(vec(t0),vec(t)),bounds=(30,31),method='bounded').x
 print('loop',t0,t1,math.degrees(math.dist(vec(t0),vec(t1))),pos(t0),pos(t1))
 for t in [t0,6.6,6.75,7,7.25,7.75,8,8.5,9,10,11,11.86,12.15,12.5,13,13.3,13.5,14,14.5,15,16,16.5,17,17.3,17.6,17.8,18,18.5,19,20,21,22,24,29,30,30.4,t1]:
  a,b,c=vec(t,int(18<=t<=29))
  print('%6.3f %6.2f %6.2f  east-old %6.2f %6.2f south %6.2f %6.2f'%(t,*pos(t,int(18<=t<=29)), -a*7/c,-b*7/c,c*8/a,b*8/a))
events()
table=[[round(u,7) for body in (0,1) for u in vec(i/30,body)] for i in range(32*30+1)]
days=[]
for d in range(-366,367):
 jd=jd0+d+.5
 days.append([round(y,6) for y in [s.calc_ut(jd,0,s.FLG_MOSEPH|s.FLG_EQUATORIAL)[0][1],s.time_equ(jd)*24]])
json.dump([table,days],open('work/sky.json','w'),separators=(',',':'))

