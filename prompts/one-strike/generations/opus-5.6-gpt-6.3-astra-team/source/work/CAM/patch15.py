p='work/CAM/previz.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r('mat(f"FZ{who}{i}"','mat(f"FZ{who}{pose}{i}"')
r("m.diffuse_color = (*m.diffuse_color[:3], .45)","m.diffuse_color = (*m.diffuse_color[:3], .40)")
open(p,'w').write(s)
p='work/CAM/shots.py'; s=open(p).read()
a=s.index("def s05():"); b=s.index("# ===== S06 SPLIT")
s=s[:a]+'''def s05():
    """SPLASH's own camera, converted"""
    K = json.load(open(os.path.join(R, "work/SPLASH/cam05.json")))["keys"]; N = 54; hit = 7; g = lambda k: np.array([K[min(i, len(K) - 1)][k] for i in range(N + 2)], float)
    shot("S05", "SPLASH", N, "CLASH", g("loc"), g("target"), (0, 0), g("lens"), g("fstop"), g("focus"), np.where(np.arange(N + 2) < 6, .006, .0010),
         dict(foot_hit=hit), dict(foot=FOOT), "SPLASH's camera (converted from work/SPLASH/cam05.json).", seed=55, handloc=0, shake=0)
'''+s[b:]
open(p,'w').write(s)
