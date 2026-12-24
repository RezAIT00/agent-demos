p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
a="settle(c, rig); cloth_rig(c, key, rig, D);"; assert s.count(a)==1
s=s.replace(a,"settle(c, rig); import skirt; skirt.settle(c, back={'CLASH': 14., 'AFTER': 4.}.get(pn, 0.)); cloth_rig(c, key, rig, D);")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
