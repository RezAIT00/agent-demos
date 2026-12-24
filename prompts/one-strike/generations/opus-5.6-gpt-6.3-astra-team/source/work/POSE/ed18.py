f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('n=(1, .70, 0), spread=41, along=.395)','n=(1, .708, 0), spread=37.5, along=.355)')
sub('place=(-.665, .045, 0), pelvis=(0, 0, .69), pelvis_r=(26, 19, 0), spine=(-8, 12, 0), chest=(-6, 8, -4)','place=(-.682, 0, 0), pelvis=(0, 0, .705), pelvis_r=(26, 16.4, 0), spine=(-8, 13.7, 0), chest=(-3, 9.7, -4)')
sub('place=(.68, -.045, 180), pelvis=(0, 0, .69), pelvis_r=(20, 19, 0), spine=(-6, 12, 0), chest=(-5, 9, -3)','place=(.692, 0, 180), pelvis=(0, 0, .705), pelvis_r=(20, 16.4, 0), spine=(-6, 13.7, 0), chest=(-3, 9.7, -3)')
sub('footL=(-.61, .17, 34, 40)','footL=(-.60, .17, 34, 40)'); sub('footL=(-.60, .17, 30, 42)','footL=(-.59, .17, 30, 42)')
open(f,'w').write(s)
