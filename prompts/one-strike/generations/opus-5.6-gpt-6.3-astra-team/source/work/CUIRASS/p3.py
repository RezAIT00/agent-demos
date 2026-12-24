p='core/armour_kit.py'; s=open(p,encoding='utf-8').read()
a="run = max(0, run - 1)\n        if R.rand() < broken:"; assert a in s
s=s.replace(a,"run = max(0, run - 1)\n        if R.rand() < broken * .35: run = R.randint(2, 6)                       # worn through in patches, not evenly\n        if R.rand() < (.7 if run else broken * .4):")
open(p,'w',encoding='utf-8').write(s)
p='work/CUIRASS/build.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s; assert a in s,a; s=s.replace(a,b)
r(".0015 * wob(th, i + 9 * back + 20 * isB, 1.3)[:, None]",".0024 * wob(th, i + 9 * back + 20 * isB, 1.3)[:, None] + (R.normal(0, .0016) * np.sin(th))[:, None]")
r("tw = R.normal(0, .025); lean = R.normal(0, .010); sag = R.normal(0, .004)","tw = R.normal(0, .032); lean = R.normal(0, .018); sag = R.normal(0, .005)")
r("x = u[:, None] * w[None]; bow_ = .004 * u[:, None] ** 2;","x = u[:, None] * w[None]; bow_ = .004 * u[:, None] ** 2 + .0016 * wob(u, i + k * 5 + 50 * isB, 1.6)[:, None] + x * R.normal(0, .010);")
open(p,'w',encoding='utf-8').write(s)
