f='core/samurai.py'; s=open(f).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
sub('sword=dict(p=(.27, -.02, 1.67), d=(-.60, -.26, .76), e=(.78, 0, .62)), hands="grip"','sword=dict(p=(.25, -.02, 1.73), d=(-.60, -.26, .76), e=(.78, 0, .62)), hands="grip", elbowR=(.35, -1, -.1), elbowL=(.35, 1, -.1)')
sub('clash=1, hands="grip"','clash=1, hands="grip", elbowR=(.1, -.8, -.7), elbowL=(-.1, .8, -.7)')
sub('clash=-1, hands="grip"','clash=-1, hands="grip", elbowR=(.1, -.8, -.7), elbowL=(-.1, .8, -.7)')
sub('sword=dict(p=(.76, -.16, .74), d=(.955, -.24, -.10), e=(-.1, -.25, -.95)), hands="grip"','sword=dict(p=(.84, -.17, .70), d=(.96, -.24, -.06), e=(-.1, -.25, -.95)), hands="grip", elbowR=(-.1, -.7, -.7), elbowL=(-.1, .7, -.7)')
sub('sword=dict(p=(.40, -.08, .88), d=(.70, -.24, -.67), e=(-.67, 0, -.72)), hands="grip"','sword=dict(p=(.40, -.08, .84), d=(.70, -.24, -.67), e=(-.67, 0, -.72)), hands="grip", elbowR=(-.5, -.8, -.3), elbowL=(-.5, .8, -.3)')
open(f,'w').write(s)
