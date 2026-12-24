f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('if sum(_deep(hb, [M @ q], .025) < .001 for q in low) > len(low) * .012: break\n                best = th','cnt = sum(_deep(hb, [M @ q], .025) < .001 for q in low); sc = cnt + k * .02 * len(low) * .1\n                if best is None or sc < best[0]: best = (sc, th)\n                if best[0] < len(low) * .1 and cnt > len(low) * .012 + best[0] + 3: break')
sub('best if best is not None else math.radians(12)','best[1]')
sub('by("kusazuri"), 16)','by("kusazuri"), 24)')
open(f,'w').write(s)
