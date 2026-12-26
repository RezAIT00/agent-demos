import bpy, os
R = r"{{FOLDER}}\downloads\frozenrain\models"
for d in "exterior_aircon_unit fire_hydrant metal_trash_can utility_box_01 utility_box_02 power_box_01 trashbag cardboard_box_01 covered_car".split():
    with bpy.data.libraries.load(os.path.join(R, d, d+".blend"), link=False) as (a, b): b.objects = a.objects
    for o in b.objects:
        if o and o.type == "MESH": print("PROP", d, o.name, "dims", [round(v, 2) for v in o.dimensions], "loc", [round(v, 2) for v in o.location], "polys", len(o.data.polygons), "mats", [m.name for m in o.data.materials if m])
