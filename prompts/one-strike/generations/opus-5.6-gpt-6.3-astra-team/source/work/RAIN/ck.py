import bpy
for i in bpy.data.images:
    if i.source=='SEQUENCE': print("SEQ",i.name,i.filepath,i.packed_file)
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image and n.image.source=='SEQUENCE': u=n.image_user; print("USER",m.name,n.image.filepath,u.frame_start,u.frame_offset,u.frame_duration,u.use_auto_refresh)
