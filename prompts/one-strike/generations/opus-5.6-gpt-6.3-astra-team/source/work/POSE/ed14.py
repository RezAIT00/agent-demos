f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('saya=dict(p=(.20, .10, .16), d=(-.80, .46, -.37), e=(.07, .70, .71))','saya=dict(p=(.299, .225, .183), d=(-.827, .507, -.244), e=(.157, .625, .765))')
sub('SAYA = dict(p=(.10, .165, .06)','SAYA = dict(p=(.10, .215, .06)')
sub('sword=dict(p=(.40, -.08, .84)','sword=dict(p=(.46, -.08, .84)')
sub('if o.get("pivot") is None or o.parent_type','if o.get("pivot") is None or o.get("part") not in ("CUIRASS", "SLEEVES", "KATANA") and not any(x in o.name.lower() for x in ("tassel", "cord", "agemaki")) or o.parent_type')
open(f,'w').write(s)
