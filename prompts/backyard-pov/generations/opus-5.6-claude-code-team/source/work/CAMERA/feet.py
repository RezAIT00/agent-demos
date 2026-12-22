import json, math
e=json.load(open('core/events.json')); f=e['footfalls']; bad=[]; last={}
for a,b in zip(f,f[1:]):
    d=math.dist((a['x'],a['y']),(b['x'],b['y'])); dt=b['t']-a['t']
    if a['foot']==b['foot'] and dt<1: bad.append(('same foot twice',a['t'],b['t']))
    if d<.13 and a['foot']!=b['foot']: bad.append(('feet closer than 13 cm',b['t'],round(d,3)))
    if d>.72: bad.append(('step too long',b['t'],round(d,3)))
    if dt<.44: bad.append(('too quick',b['t'],round(dt,2)))
for s in f:
    p=last.get(s['foot']); last[s['foot']]=s
    if p:
        if s['t']-p['toe_off_s']<.25: bad.append(('swing under .25 s',s['t'],round(s['t']-p['toe_off_s'],2)))
        dy=abs((s['yaw']-p['yaw']+180)%360-180)
        if dy>75: bad.append(('foot turns >75 deg in one step',s['t'],round(dy)))
    if s['surface']=='lawn' and s['y']<3.6+.15 and s['t']<19: bad.append(('shoe overlaps patio edge',s['t'],s['y']))
print(len(f),'steps; problems:',*(bad or ['none']),sep='\n ')
