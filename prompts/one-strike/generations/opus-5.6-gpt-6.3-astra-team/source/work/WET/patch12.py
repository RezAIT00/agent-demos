p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r('H = np.interp(T_, fine, H0 + np.concatenate([[0], np.cumsum(v0 * go[1:] * np.diff(fine))])).clip(0, L * .999)','''go = np.maximum(go, .06); way = np.concatenate([[0], np.cumsum(v0 * go[1:] * np.diff(fine))]); way *= min(1, .85 * L / max(way[-1], 1e-9))
        H0 = float(np.clip(L * .985 - way[-1], w, H0)); H = np.interp(T_, fine, H0 + way).clip(0, L * .999)          # still running when the shot ends''')
r("pin = 1 - pinch * sstep(.25, .8, f) * sstep(.45, .75, .5 + .5 * np.sin(q / w0 * 1.15 + 5 * seedn + 1.5 * np.sin(q / w0 * .31)))","pin = np.sqrt(1 - pinch * sstep(.25, .8, f) * sstep(.45, .8, .5 + .5 * np.sin(q / w0 * 1.15 + 5 * seedn + 1.5 * np.sin(q / w0 * .31))))")
r('KX = 9\n','KX = 13\n')
open(p,'w',encoding='utf-8').write(s)
