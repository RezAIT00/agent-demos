"""blender -b -Y --factory-startup --python work/KITCHEN/lib.py : scans -> work/KITCHEN/lib.blend (z up, base at z=0, centred, decimated, small textures)"""
import bpy, os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix, Vector
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); GS = ROOT + "/assets/other/gso/"; OB = ROOT + "/assets/other/objaverse/"; PH = ROOT + "/assets/ph/"
bpy.ops.wm.read_factory_settings(use_empty=True)
G = dict(toaster=("Black_and_Decker_TR3500SD_2Slice_Toaster", 9000), knives=("JA_Henckels_International_Premio_Cutlery_Block_Set_14Piece", 14000), coffee=("Black_Decker_CM2035B_12Cup_Thermal_Coffeemaker", 14000), fpan=("Calphalon_Kitchen_Essentials_12_Cast_Iron_Fry_Pan_Black", 5000), sponge=("Big_O_Sponges_Assorted_Cellulose_12_pack", 4000), crock=("BIA_Cordon_Bleu_White_Porcelain_Utensil_Holder_900028", 3000), bowl_yel=("Cole_Hardware_Bowl_Scirocco_YellowBlue", 5000), butter=("Cole_Hardware_Butter_Dish_Square_Red", 5000), bowl_clay=("Cole_Hardware_Deep_Bowl_Good_Earth_1075", 5000), towel_blue=("Cole_Hardware_Dishtowel_BlueWhite", 9000), mug_green=("Cole_Hardware_Mug_Classic_Blue", 4000), mug_red=("ACE_Coffee_Mug_Kristen_16_oz_cup", 5000), mug_white=("Threshold_Porcelain_Coffee_Mug_All_Over_Bead_White", 5000), mug_yel=("Room_Essentials_Mug_White_Yellow", 4000), plate_red=("Threshold_Bistro_Ceramic_Dinner_Plate_Ruby_Ring", 4000), plate_sq=("Threshold_Dinner_Plate_Square_Rim_White_Porcelain", 4000), plate_turq=("Room_Essentials_Salad_Plate_Turquoise", 4000), bowl_bead=("Threshold_Bead_Cereal_Bowl_White", 5000), bowl_turq=("Room_Essentials_Bowl_Turquiose", 4000), bowl_big=("Threshold_Porcelain_Serving_Bowl_Coupe_White", 5000), jug=("Threshold_Porcelain_Pitcher_White", 5000), casserole=("Corningware_CW_by_Corningware_3qt_Oblong_Casserole_Dish_Blue", 5000), bowl_akita=("Now_Designs_Bowl_Akita_Black", 5000), bundt=("Nordic_Ware_Original_Bundt_Pan", 6000), bowl_plast=("Bradshaw_International_11642_7_Qt_MP_Plastic_Bowl", 4000), towel_green=("Tag_Dishtowel_Green", 9000), pot_red=("Sapota_Threshold_4_Ceramic_Round_Planter_Red", 4000), bin=("Hefty_Waste_Basket_Decorative_Bronze_85_liter", 4000), teapot=("Threshold_Porcelain_Teapot_White", 6000), pan8=("Chefmate_8_Frypan", 5000))
B = dict(loaf="8175832c9f0f45559de7aff797940d3e", kettle="d4d8b9a992be43ef8b433c6463c653c5", micro="3421e492257f40959859104f46128304")
P = dict(chair_w=("painted_wooden_chair_01", None), bananas=("bananas", None), apple=("food_apple_01", None), lemon=("lemon", None), lime=("food_lime_01", None), board=("wooden_cutting_board", None), spoon=("wooden_spoon", None), succulent=("potted_plant_04", None), onion=("yellow_onion", None), cans=("long_life_food", None))
col = bpy.data.collections.new("LIB"); bpy.context.scene.collection.children.link(col)
def norm(obs, name, split=False, target=None):
    bpy.ops.object.select_all(action="DESELECT")
    ms = [o for o in obs if o.type == "MESH"]
    for o in ms:
        w = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(w); o.matrix_world = Matrix(); o.modifiers.clear()
        for k in ("custom_normal",):
            if k in o.data.attributes: o.data.attributes.remove(o.data.attributes[k])
    if not split and len(ms) > 1:
        for o in ms: o.select_set(True)
        bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join(); ms = [ms[0]]
    for i, o in enumerate(ms):
        v = [q.co for q in o.data.vertices]; lo = Vector([min(q[k] for q in v) for k in range(3)]); hi = Vector([max(q[k] for q in v) for k in range(3)])
        o.data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))); n = len(o.data.polygons)
        if target and n > target:
            m = o.modifiers.new("d", "DECIMATE"); m.ratio = target / n; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        nm = f"{name}{i if split else ''}"; o.name = nm; o.data.name = nm; o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o); print("LIB", nm, [round(x, 3) for x in (hi - lo)], n, "->", len(o.data.polygons), [m.name for m in o.data.materials])
def new(fn):
    a = set(bpy.data.objects); fn(); return [o for o in bpy.data.objects if o not in a]
from importlib import import_module
def shrink(src, dst, px):
    if os.path.exists(dst): return
    im = bpy.data.images.load(src); w, h = im.size
    if max(w, h) > px: im.scale(px * w // max(w, h), px * h // max(w, h))
    im.file_format = "JPEG"; im.filepath_raw = dst; im.save(quality=90); bpy.data.images.remove(im)
for k, (n, t) in G.items():
    d = GS + n
    if not os.path.exists(d + "/model.obj"): print("MISSING", n); continue
    ob = new(lambda: bpy.ops.wm.obj_import(filepath=d + "/model.obj", forward_axis="Y", up_axis="Z")); norm(ob, k, target=t); tx = [f for f in os.listdir(d) if f.endswith((".png", ".jpg")) and f != "thumb.jpg"][0]
    shrink(d + "/" + tx, ROOT + f"/assets/other/KITCHEN/gso_{k}.jpg", 1024)
for k, u in B.items(): norm(new(lambda: bpy.ops.import_scene.gltf(filepath=OB + u + ".glb")), k)
for k, (n, _) in P.items():
    def ap():
        with bpy.data.libraries.load(PH + f"{n}/{n}_1k.blend", link=False) as (s, d): d.objects = s.objects
        for o in d.objects:
            if o: bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.update()
    try: norm(new(ap), k, split=k in ("bananas", "cans"))
    except Exception as e: print("ERR", k, e)
for o in list(bpy.data.objects):
    if o.name not in col.objects: bpy.data.objects.remove(o)
# glb images -> jpg files
for im in bpy.data.images:
    if im.packed_file:
        us = [m.name for m in bpy.data.materials if m.node_tree and any(x.type == "TEX_IMAGE" and x.image == im for x in m.node_tree.nodes)]
        p = ROOT + f"/assets/other/KITCHEN/ob_{im.name.replace(' ', '_').replace('.', '_')}.jpg"
        if max(im.size) > 1024: im.scale(1024 * im.size[0] // max(im.size), 1024 * im.size[1] // max(im.size))
        im.file_format = "JPEG"; im.filepath_raw = p; im.save(quality=90); im.unpack(method="REMOVE") if im.packed_file else None; im.filepath = p; print("IMG", im.name, us, p)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=ROOT + "/work/KITCHEN/lib.blend", compress=True)
