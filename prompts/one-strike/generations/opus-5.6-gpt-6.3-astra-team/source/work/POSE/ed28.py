p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
for a,b in (("def settle(c, rig):","def settle(c, rig, pn=None):"),("settle(c, rig); import skirt;","settle(c, rig, pn); import skirt;"),("skirt = \"kusazuri\" in o.name;","skirt = \"kusazuri\" in o.name; low_ = skirt and pn == \"CLASH\";      # CLASH: skirt.settle drapes best from a low start\n           "),("(.3) * sz","(.5 if low_ else .3) * sz"),("k * .02 * len(low) * .1","k * .02 * len(low) * (.6 if low_ else .1)")):
    assert s.count(a)==1,a; s=s.replace(a,b)
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
