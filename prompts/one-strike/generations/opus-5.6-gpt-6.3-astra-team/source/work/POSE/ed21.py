f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('sword=dict(p=(.84, -.17, .70), d=(.96, -.24, -.06), e=(-.1, -.25, -.95)), hands="grip", elbowR=(-.1, -.7, -.7), elbowL=(-.1, .7, -.7)','sword=dict(p=(.867, -.279, .69), d=(.938, -.333, .06), e=(-.187, -.724, -.663)), hands="grip", elbowR=(-.2, -.5, -1), elbowL=(-.2, .3, -1)')
sub('sword=dict(p=(.46, -.08, .84), d=(.70, -.24, -.67), e=(-.67, 0, -.72)), hands="grip", elbowR=(-.5, -.8, -.3), elbowL=(-.5, .8, -.3)','sword=dict(p=(.482, -.218, .76), d=(.769, -.372, -.52), e=(-.627, -.287, -.724)), hands="grip", elbowR=(-.4, -.6, -.8), elbowL=(-.4, .6, -.8)')
sub('q["e"] = (q["d"][2], 0, -q["d"][0])','pass')
open(f,'w').write(s)
