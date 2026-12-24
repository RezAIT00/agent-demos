"""-- S02 frame,frame wet|dry [lease]: render/scenes/<shot>.blend at 1080p 48 spp with or without the water. Read only."""
import sys, os, time; sys.path[:0] = ["core", "render", "tools"]
import shot, finalset; from common import *
a = args(); sid = a[0]; frames = [int(x) for x in a[1].split(",")]
bpy.ops.wm.open_mainfile(filepath=P("render/scenes", sid + ".blend")); s = bpy.context.scene; finalset.apply(s, finalset.table(sid, {})); s.cycles.samples = 48; s.cycles.use_adaptive_sampling = False
W = [o for o in s.objects if o.name.startswith("WET_")]; tri = sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in W if o.type == "MESH")
print("COST water objects", len(W), "faces", tri, "resolution", s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage, flush=True)
def dry():
    n = 0
    for o in W: bpy.data.objects.remove(o)
    for m in bpy.data.materials:
        if m.node_tree:
            for q in list(m.node_tree.nodes):
                if q.type == "GROUP" and q.node_tree and q.node_tree.name.startswith("WET_film"):
                    # put back what fed the group, by input of the same name
                    for o_ in q.outputs:
                        src = q.inputs.get({"Coat Roughness": "Coat Rough"}.get(o_.name, o_.name))
                        for l in list(o_.links):
                            if src is None: m.node_tree.links.remove(l); continue
                            to = l.to_socket
                            if src.links: m.node_tree.links.new(src.links[0].from_socket, to)
                            else:
                                m.node_tree.links.remove(l)
                                try: to.default_value = src.default_value
                                except Exception: pass
                    n += 1
    print("COST film groups bypassed", n)
def run(tag):
    ts = []; st = shot.Stats()
    for f in frames:
        s.frame_set(f); s.render.filepath = P("tmp/wet", f"cost_{sid}_{tag}_{f:04d}.exr"); t = time.time(); bpy.ops.render.render(write_still=True); ts.append(time.time() - t); st.sample()
    print(f"COST {sid} {tag} first {ts[0]:.1f} next {[round(x,1) for x in ts[1:]]} VRAM {st.peak:.2f} GB RAM peak so far {st.ram():.1f} GB", flush=True)
s.render.use_persistent_data = True
run("wet"); dry(); run("dry")
