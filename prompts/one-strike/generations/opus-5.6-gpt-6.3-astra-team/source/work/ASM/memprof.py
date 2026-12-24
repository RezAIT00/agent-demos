import sys, time, collections; sys.path.insert(0, "core")
import shot; from common import *
sid = args()[0]; ram = shot.Stats.ram
import ctypes
def cur():
    class C(ctypes.Structure): _fields_ = [("cb", ctypes.c_ulong), ("pf", ctypes.c_ulong)] + [(n, ctypes.c_size_t) for n in "pws ws a b c d pu ppu".split()]
    k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; m = C(); m.cb = ctypes.sizeof(m); k.K32GetProcessMemoryInfo(ctypes.c_void_p(k.GetCurrentProcess()), ctypes.byref(m), m.cb); return m.pu / 2**30
log = []
def wrap(name):
    f = getattr(shot.Shot, name)
    def g(S, *a, **k): a0 = cur(); r = f(S, *a, **k); log.append((f"S.{name}{a[:2] if name in ('samurai','append') else ''}", cur() - a0)); return r
    setattr(shot.Shot, name, g)
for n in ("env", "samurai", "katana", "camera", "look", "rain", "wet", "append"): wrap(n)
b = cur(); S = shot.build(sid); shot.settings(S, 32, .5)
if hasattr(S, "finish"): S.finish()
s = S.scene; built = cur(); s.frame_set(S.n // 2); dg = bpy.context.evaluated_depsgraph_get(); ev = cur()
print(f"MEM {sid} empty {b:.1f}, built {built:.1f}, evaluated {ev:.1f} GB commit"); [print(f"MEM   {n:40s} +{d:.2f} GB") for n, d in log if d > .05]
T = {'FLOAT_VECTOR': 12, 'FLOAT2': 8, 'FLOAT_COLOR': 16, 'BYTE_COLOR': 4, 'FLOAT': 4, 'INT': 4, 'BOOLEAN': 1, 'QUATERNION': 16, 'INT32_2D': 8, 'FLOAT4X4': 64, 'INT8': 1, 'INT16_2D': 4}
def size(me): return sum(len(at.data) * T.get(at.data_type, 4) for at in me.attributes) + len(me.vertices) * (sum(1 for _ in me.vertices[0].groups) * 8 + 16 if len(me.vertices) and me.vertices[0].groups else 0)
seen = {}; own = collections.defaultdict(lambda: [0, 0, 0, 0]); rows = []; data = {}
for o in s.objects:
    if o.type not in ('MESH', 'CURVES') or o.hide_render: continue
    try:
        k = o.data.as_pointer(); r = 0 if k in seen else size(o.data) if o.type == 'MESH' else len(o.data.points) * 24; seen[k] = 1
        e = o.evaluated_get(dg); d = e.data; same = not o.modifiers; ek = d.as_pointer(); es = 0 if (same or ek in seen) else size(d) if e.type == 'MESH' and d else 0; seen[ek] = 1
        tris = sum(p.loop_total - 2 for p in []) if 0 else (len(d.loops) - 2 * len(d.polygons)) if e.type == 'MESH' and d else 0
        own_n = o.name.split("_")[0]; rows.append((r + es, o.name, r, es, tris, [m.type for m in o.modifiers])); q = own[own_n]; q[0] += r; q[1] += es; q[2] += tris; q[3] += 1
    except Exception as x: print("skip", o.name, repr(x)[:80])
print("MEM by owner prefix: raw MB, evaluated MB, tris k, objects")
for k, q in sorted(own.items(), key=lambda x: -x[1][0] - x[1][1])[:16]: print(f"MEM   {k:14s} {q[0]/2**20:7.0f} {q[1]/2**20:7.0f} {q[2]/1e3:8.0f} {q[3]:5d}")
print("MEM biggest objects: raw MB, evaluated MB, tris k, modifiers")
for t, n, r, e, tr, m in sorted(rows, reverse=True)[:28]: print(f"MEM   {n:38s} {r/2**20:6.0f} {e/2**20:6.0f} {tr/1e3:7.0f} {m}")
inst = collections.Counter(); real = 0
im = sorted([(i.size[0] * i.size[1] * i.channels * (4 if i.is_float else 1) / 2**20, i.name, tuple(i.size), i.users) for i in bpy.data.images if i.size[0]], reverse=True)
print(f"MEM images total {sum(x[0] for x in im):.0f} MB unpacked, {len(im)}: " + "; ".join(f"{a[1]} {a[2][0]}x{a[2][1]} {a[0]:.0f}MB" for a in im[:12]))
orph = sum(size(m) for m in bpy.data.meshes if m.users == 0); print(f"MEM unused meshes {orph/2**20:.0f} MB; mesh datablocks {len(bpy.data.meshes)}, total raw {sum(size(m) for m in bpy.data.meshes)/2**20:.0f} MB")
