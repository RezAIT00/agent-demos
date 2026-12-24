p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('wa += rng.normal() * .55; d = (d + side * .42 * math.sin(wa)).normalized()','wa += rng.normal() * .35; d = (d + side * .20 * math.sin(wa)).normalized()')
r('''            ww = w * fr * (body''','''            tail = sstep(.25, .8, u / max(lt, 1e-6)); pin = 1 - tail * sstep(.45, .75, .5 + .5 * np.sin(q / w * 1.15 + 5 * seedn + 1.5 * np.sin(q / w * .31)))          # the tail breaks into beads
            body = body * pin; ww = w * fr * (body''')
r('zz = hh * fr ** 1.0 * (.5 + .3 * nz + 1.0 * bulb)','zz = hh * fr * (.5 + .3 * nz + 1.0 * bulb) * pin')
r('"cloth hakama fabric','"cloth under hakama fabric')
open(p,'w',encoding='utf-8').write(s)
