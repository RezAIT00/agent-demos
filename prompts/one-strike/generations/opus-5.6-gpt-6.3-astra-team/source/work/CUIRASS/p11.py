p='core/skirt.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("        def press(hd, n, su=1):\n            need = np.zeros((nu, nv))","        def press(hd, n, su=1, signed=False):\n            need = np.full((nu, nv), np.nan) if signed else np.zeros((nu, nv))")
r("need[u, v] = max(0., (np.array(h[0]) - b) @ n + gap - low[u, v])\n            return need","need[u, v] = (np.array(h[0]) - b) @ n + gap - low[u, v] if signed else max(0., (np.array(h[0]) - b) @ n + gap - low[u, v])\n            return need")
r("        need = press(hd, n)\n","""        need = press(hd, n); sagD = 0.
        if nh @ fwd > .45:                                                       # every row hinges on its lacing: the panel follows the thigh downwards instead of floating as one board
            sg = press(hd, n, signed=True); ok = np.isfinite(sg).sum(0) >= 3; tq = np.linspace(t0, t1, nv)
            if ok.sum() > 4 and need.max() > .001 or laid:
                cv = np.array([np.nanmax(sg[:, v]) if ok[v] else np.nan for v in range(nv)]); g_ = np.nonzero(ok)[0]
                if len(g_) > 2:
                    cv = np.interp(np.arange(nv), g_, cv[g_]); sl = (cv[g_[-1]] - cv[max(g_[-1] - 4, 0)]) / max(1, min(4, g_[-1])); k_ = np.arange(nv) > g_[-1]; cv[k_] = cv[g_[-1]] + sl * (np.arange(nv)[k_] - g_[-1])
                    cv = np.maximum(cv, -.55 * np.maximum(0, tq - .06)); row = np.maximum(cv, 0.) * 0 + cv; row[tq < .05] = np.maximum(row[tq < .05], 0.)       # the top stays on its cords
                    for _ in range(30): q_ = np.pad(row, 1, 'edge'); q_[-1] = 2 * row[-1] - row[-2]; row = np.maximum(cv, .25 * q_[:-2] + .5 * q_[1:-1] + .25 * q_[2:]); row[0] = max(0., min(row[0], .004))
                    sagD = np.minimum(row, 0.)[None]; need = np.maximum(0., np.nan_to_num(sg, nan=-1.) - sagD); need = np.minimum(need, .05)
""")
r("        for _ in range(2): D = blur(D)\n","        for _ in range(2): D = blur(D)\n        D = D + sagD\n")
r("np.clip(d / .10, 0, 1))","np.clip(np.abs(d) / .10, 0, 1) * np.sign(d))")
r("need.max() < .001 and not laid","need.max() < .001 and not laid and np.min(sagD) > -.001")
r("lames give up to %.0f mm\" % (laid, D.max() * 1000)","lames give %.0f to %.0f mm\" % (laid, D.min() * 1000, D.max() * 1000)")
open(p,'w',encoding='utf-8').write(s)
