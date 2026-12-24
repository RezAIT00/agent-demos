p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)==1,a; s=s.replace(a,b)
R("def _bvh(objs):\n","""def body_proxies():
    \"\"\"[(centre, radius)] heads, chests, shoulders in CLASH: what the sparks bounce off\"\"\"
    A = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "anchors.json"))); out = []
    for w in "AB":
        a = {k: np.array(v, float) for k, v in A[w + "_CLASH"].items()}; b = a["helmet_top"] - a["face"]; out += [(a["face"] + b * .55 + (a["helmet_top"] - a["eyes"]) * [.25, .25, 0], .125), (a["chest"], .19)]
    return out
def _bvh(objs):
    if objs and isinstance(objs[0], tuple):
        V, F = [], []
        for c, rad in objs:
            b = len(V); n, m = 24, 14
            V += [Vector((c[0] + rad * math.sin(math.pi * j / m) * math.cos(6.28318 * i / n), c[1] + rad * math.sin(math.pi * j / m) * math.sin(6.28318 * i / n), c[2] + rad * math.cos(math.pi * j / m))) for j in range(m + 1) for i in range(n)]
            F += [(b + j * n + i, b + j * n + (i + 1) % n, b + (j + 1) * n + (i + 1) % n, b + (j + 1) * n + i) for j in range(m) for i in range(n)]
        return BVHTree.FromPolygons(V, F)
""")
R("    lens = S.scene.camera.data.lens if S.scene.camera else 50\n","    lens = S.scene.camera.data.lens if S.scene.camera else 50\n    if colliders is None:\n        try: colliders = body_proxies()\n        except Exception as e: print('!! SPARKS no body proxies', repr(e))\n")
open(p,'w',encoding='utf-8').write(s)
