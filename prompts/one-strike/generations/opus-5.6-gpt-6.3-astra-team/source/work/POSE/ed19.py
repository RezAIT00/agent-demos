f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('pelvis_r=(18, 26, 0), spine=(-8, 14, 0), chest=(-14, 12, -4), head=(-6, 0, -4)','pelvis_r=(18, 24, 0), spine=(-8, 11, 0), chest=(-14, 8, -4), head=(-6, 10, -4)')
open(f,'w').write(s)
