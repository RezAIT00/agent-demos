p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r('(rim or rng.random() < .12)','(rim or rs_.random() < .12)')
r('    axes = {}\n','    axes = {}; rs_ = np.random.default_rng(seed + 77)\n')
r('    st = {}\n    if got:\n        P, Q, kk, o, r, mm = [np.concatenate(q) for q in zip(*got)];','    st = {}\n    if got:\n        P, Q, kk, o, r, mm = [np.concatenate(q) for q in zip(*got)]; say("beads per kind", {list(KINDS)[i]: int((kk == i).sum()) for i in np.unique(kk)});')
open(p,'w',encoding='utf-8').write(s)
