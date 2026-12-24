from pathlib import Path
p=Path('sound/timing.py')
s=p.read_text(encoding='utf-8-sig')
s+="""
# Map SPARKS' real seconds after contact onto CAM's nonlinear playback.
from bisect import bisect_left
frames=shots['S08']['frames']
t0=cam.time('S08',shots['S08']['events']['contact'])[0]
clock=[cam.time('S08',f)[0]-t0 for f in range(1,frames+1)]
spark_cues={}
for j,offset in enumerate([0,.0026,.0061,.0105,.0165,.0245,.034,.044]):
    t=.0042+offset
    k=bisect_left(clock,t)
    if k==0 or k>=frames:continue
    f=k+(t-clock[k-1])/(clock[k]-clock[k-1])
    if shots['S08']['used'][0]<=f<=shots['S08']['used'][1]:
        name=f'spark_{j+1}'
        shots['S08']['events'][name]=round(f,4)
        spark_cues[name]=ev(8,name)
"""
p.write_text(s)
p=Path('sound/build.py')
s=p.read_text(encoding='utf8').replace('from timing import R','from timing import spark_cues,R')
a=s.index("fx('weld',burst,.196")
b=s.index("for i in range(13):",a)
s=s[:a]+"""# Print the slipping edges separately for onset checks under the direct ring.
buses['slips']=np.zeros_like(buses['hits'])
sends['slips']=np.zeros(N)
for j,at in enumerate(spark_cues.values()):
    p=[.03,-.18,.29,-.44,.58,-.68,.76][j]
    speed=[1.02,.87,.81,.69,.61,.5,.41][j]
    gain=[-14,-15,-16,-17,-18,-20,-22][j]
    # Select distinct pieces of the weld. A short chip precedes the grind.
    a=[.196,.52,.723,1.058,1.401,1.768,2.232][j]
    fx('weld',at,a,a+.114,speed,gain-3,p,bus='slips',lo=2650,hi=13200,attack=.001,tail=.103/speed,room=.16)
    fx('blade3',at,0,.067,speed*.65,gain,p*.58,bus='slips',lo=850,hi=6900,tail=.087/speed,room=.21)
    fx('draw',at+.004,.026,.183,speed,gain-5,-p*.55,lo=620,hi=7100,attack=.01,tail=.14/speed,room=.13)
slips=buses.pop('slips')
buses['hits']+=slips
sends['hits']+=sends.pop('slips')
fx('weld',burst,.196,1.57,.67,-17,(-.21,.79),lo=2800,hi=12900,tail=.92)
fx('sparks',burst+.025,4.2,6.55,.84,-12,(.38,-.83),lo=1630,attack=.05,tail=.99,drive=1.4)
fx('weld',burst+.265,1.41,2.53,.56,-19,(.71,-.68),lo=2200,hi=9800,attack=.021,tail=.71)
"""+s[b:]
s=s.replace("outputs['phone']=phone","outputs['phone']=phone\nsf.write(WORK/'slips.wav',slips*factor[:,None],R,subtype='PCM_24')")
p.write_text(s,encoding='utf8')
p=Path('sound/qc.py')
s=p.read_text().replace("from timing import shots","from timing import spark_cues,shots")
s=s.replace("errs=[]","""checks.extend((8,k) for k in spark_cues)
checks.sort(key=lambda pair:ev(*pair))
slips=sf.read(WORK/'slips.wav')[0]
errs=[]""")
s=s.replace("    if k=='bloom_peak':","    if k in spark_cues:label,y='slip layer',slips\n    if k=='bloom_peak':")
s=s.replace("The mask contacts use the fractional LEGS bake.","The mask contacts use the fractional LEGS bake. The metal slip layer is measured after master gain, isolated from the continuing blade ring and printed as part of hits.")
p.write_text(s)

