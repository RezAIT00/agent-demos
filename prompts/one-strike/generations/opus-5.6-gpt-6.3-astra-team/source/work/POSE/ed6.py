f='core/samurai.py'; s=open(f).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
sub('sword=dict(p=(.14, -.27, 1.30), d=(-.26, -.24, .93), e=(.94, -.10, .26))','sword=dict(p=(.30, -.23, 1.30), d=(-.30, -.27, .91), e=(.94, -.10, .28))')
sub('cache[k] = (Matrix(base), a - pv, hd, ax / max(1e-6, np.linalg.norm(ax)), max(np.linalg.norm(a - pv, axis=1)))','''ax = ax / max(1e-6, np.linalg.norm(ax))
            c0 = np.array(CENTRE.get(b, (0, 0))); out = np.append(pv[:2] - c0, 0); out /= max(1e-6, np.linalg.norm(out))      # + angle = away from the body
            if np.cross(ax, hd) @ out < 0: ax = -ax
            cache[k] = (Matrix(base), a - pv, hd, ax, max(np.linalg.norm(a - pv, axis=1)))''')
sub('ts = np.linspace(-lim, lim, 41);','inn = math.radians(o.get("limit_in", 28)); ts = np.linspace(-inn, lim, 41);')
sub('ts = np.linspace(t0 - lim / 20, t0 + lim / 20, 13);','ts = np.linspace(max(-inn, t0 - .04), t0 + .04, 13);')
sub('def hang(c, rig','CENTRE = {"clav.L": (.10, 0), "clav.R": (-.10, 0), "upperarm.L": (.2, 0), "upperarm.R": (-.2, 0)}\ndef hang(c, rig')
open(f,'w').write(s)
