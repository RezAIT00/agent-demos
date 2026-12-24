f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
def line(k,new):
    global s
    i=s.index(f' "{k}": dict('); j=s.index('hands=',i); j=s.index('),\n',j)+3; s=s[:i]+new+s[j:]
line("A_CLASH",''' "A_CLASH": dict(place=(-.66, 0, 0), pelvis=(0, 0, .665), pelvis_r=(26, 20, 0), spine=(-8, 12, 0), chest=(-14, 8, -4), head=(-22, -6, -5),
    footR=(.50, -.13, 0, 0), footL=(-.66, .17, 34, 38), kneeR=(1, -.20, 0), kneeL=(1, .30, 0), clash=1, hands="grip", elbowR=(-.2, -.7, -1), elbowL=(-.2, .7, -1)),
''')
line("B_CLASH",''' "B_CLASH": dict(place=(.66, 0, 180), pelvis=(0, 0, .665), pelvis_r=(20, 18, 0), spine=(-6, 12, 0), chest=(-8, 9, -3), head=(22, -6, -3),
    footR=(.46, -.14, -2, 0), footL=(-.64, .17, 30, 40), kneeR=(1, -.24, 0), kneeL=(1, .25, 0), clash=-1, hands="grip", elbowR=(-.2, -.7, -1), elbowL=(-.2, .7, -1)),
''')
sub('spread=44, along=.36','spread=44, along=.42')
sub('_add(p, "pelvis", (-2.0 * -t - .035, 0, .03 * min(1, -t / .03)))','_add(p, "pelvis", (-3.0 * -t - .12, 0, .03 * min(1, -t / .03)))')
sub('pr = math.exp(-t / .030); _add(p, "pelvis", (-.035 * pr','pr = math.exp(-t / .022); _add(p, "pelvis", (-.12 * pr')
sub('m = {w: place_matrix','m = {w: place_matrix')
open(f,'w').write(s)
