p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
r('if o.get("hang_axis") is not None], 22)','if o.get("hang_axis") is not None], 9)')
r('(.6 if low_ else .1)','(.6 if low_ else .1 if skirt else .6)')
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
