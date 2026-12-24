p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
for a,b in (("(.5 if skirt else .3) * sz","(.3) * sz"),("(.6 if skirt else .1)",".1")):
    assert s.count(a)==1; s=s.replace(a,b)
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
