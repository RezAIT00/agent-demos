"""How much graphics memory does a country really need? Exact numbers from Cycles' own allocation log: textures, acceleration structures, geometry arrays. The Windows counter (shots.py --vram) also counts kernels, render buffers and temporary data,
and it drifts when other jobs use the card, so it can be hundreds of MB off in both directions. One frame at 1 sample, about 15 s:
  python tools/ws.py gpu --max 100 -- blender -b countries/is/is.blend --log "cycles.*" --log-level trace --python shared/a3_vram.py -- 485 [near] > log.txt       (MAIN + FAR; with "near": MAIN + NEAR + CUT)
  python shared/a3_vram.py log.txt [log2.txt ...]                                                                                                                   (adds it up; no Blender, no numpy)"""
import sys, re, os
if "bpy" in sys.modules or "--" in sys.argv:
    R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [R + "/lib"]; import bpy, json, wscommon as ws
    a = sys.argv[sys.argv.index("--") + 1:]; sc = bpy.context.scene; cc = os.path.basename(bpy.data.filepath)[:2]; sn = json.load(open(f"{R}/countries/{cc}/handoff.json", encoding="utf-8"))["sun"]; near = "near" in a
    ws.low_priority(); ws.gpu(sc, 1, (1920, 1080)); ws.look(sc, az=float(sn["az"]), el=float(sn["el"]), sun=5.5, sky=.07)
    for c in bpy.data.collections:
        if c.name in (cc + "_NEAR", cc + "_CUT"): c.hide_render = not near
        if c.name == cc + "_FAR": c.hide_render = near
    sc.camera = bpy.data.objects[cc + "_cam"]; sc.frame_set(int(a[0])); sc.render.filepath = f"{R}/countries/{cc}/stills/_vram.png"; bpy.ops.render.render(write_still=True)
else:
    G = ("attributes_", "tri_", "objects", "object_", "svm_nodes", "shaders", "points", "curve", "prim_", "particles", "volume"); M = 2**20
    for f in sys.argv[1:]:
        tex = blas = 0; mx = {}; own = 0
        for l in open(f, errors="replace"):
            m = re.search(r"Buffer allocate: (.+?), ([\d,]+) bytes", l)
            if not m: continue
            n, b = m[1], int(m[2].replace(",", ""))
            if n.startswith("full_image"): tex += b
            elif "compacted as" in n: blas += b
            elif n.startswith(G): mx[n] = max(mx.get(n, 0), b)
        g = sum(mx.values()); print(f"{os.path.basename(f)}: textures {tex / M:.0f} MB, acceleration {blas / M:.0f} MB, geometry {g / M:.0f} MB, together {(tex + blas + g) / M:.0f} MB")
