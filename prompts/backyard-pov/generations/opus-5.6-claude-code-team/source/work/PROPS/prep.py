"""Turns a downloaded scan/model into work/PROPS/lib/<name>.blend: ONE object <name>, real size, origin at base centre, +Z up, textures resized to assets/props_tex/<name>_*.jpg
  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/PROPS/prep.py -- name [name ...]"""
import bpy,os,sys,math,glob
from mathutils import Vector,Matrix
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));LIB=os.path.join(ROOT,"work","PROPS","lib");TEX=os.path.join(ROOT,"assets","props_tex");GSO=os.path.join(ROOT,"assets","other","gso");OBJ=os.path.join(ROOT,"assets","other","objaverse")
# name: (source, id prefix, rotation euler deg, target size (axis, metres) or None, max tris, texture px)
A=dict(
 chukka=("gso","Colton_Wntr",(0,0,0),None,16000,1024),sneaker=("gso","Mens_Striper",(0,0,0),None,16000,1024),flipflop=("gso","Mens_Santa_Cruz",(0,0,0),None,12000,1024),slipper=("gso","Mens_RR_Moc",(0,0,0),None,16000,1024),
 backpack_blue=("gso","Jansport",(0,0,0),None,24000,1024),plushdog=("gso","Dog",(0,0,0),None,16000,512),dogbowl=("gso","Grreatv",(0,0,0),None,8000,512),basket=("gso","Threshold_Basket",(0,0,0),None,24000,1024),basket2=("gso","Target_Basket",(0,0,0),None,24000,1024),
 cable=("gso","Shaxon",(0,0,0),None,16000,512),speaker_jbl=("gso","JBL",(0,0,0),None,8000,512),alarm=("gso","Crosley",(0,0,0),None,12000,512),beadmug=("gso","Threshold_Porcelain_Coffee",(0,0,0),None,12000,512),hat=("gso","DPC_Handmade",(0,0,0),None,16000,1024),blackcord=("gso","Ubisoft",(0,0,0),None,16000,512),
 remote=("glb","52f142c0",(90,0,0),(1,.176),None,1024),backpack=("glb","b8037798",(0,0,0),(2,.46),50000,2048),cap=("glb","d2663d78",(0,0,0),(1,.27),None,1024),keys=("glb","30afb0dd",(0,0,0),(2,.105),None,1024))
def ext(img,name,tag,px,normal=False):
    if not img or not img.size[0]: return img
    w,h=img.size;s=min(1,px/max(w,h))
    if s<1: img.scale(max(1,int(w*s)),max(1,int(h*s)))
    e="png" if normal else "jpg";p=os.path.join(TEX,f"{name}_{tag}.{e}");img.file_format="PNG" if normal else "JPEG"
    cs=img.colorspace_settings.name;img.filepath_raw=p;img.save(filepath=p,quality=92) if not normal else img.save(filepath=p)
    n=bpy.data.images.load(p);n.name=f"PROPS_{name}_{tag}";n.colorspace_settings.name=cs;return n
def prep(name):
    k,pre,rot,size,tris,px=A[name];bpy.ops.wm.read_factory_settings(use_empty=True)
    if k=="gso":
        d=glob.glob(os.path.join(GSO,pre+"*"))[0];bpy.ops.wm.obj_import(filepath=os.path.join(d,"model.obj"),up_axis="Z",forward_axis="Y")
    else: bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(OBJ,pre+"*.glb"))[0])
    bpy.context.view_layer.update();obs=[o for o in bpy.context.scene.objects if o.type=="MESH" and not o.name.startswith("Icosphere") and len(o.data.polygons)>0]
    for o in obs:
        o.modifiers.clear()
        M=o.matrix_world.copy();o.parent=None;o.data.transform(M);o.matrix_world=Matrix()
        if M.determinant()<0: o.data.flip_normals()
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
    if len(obs)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;me=o.data;me.transform(Matrix.Rotation(math.radians(rot[2]),4,"Z")@Matrix.Rotation(math.radians(rot[1]),4,"Y")@Matrix.Rotation(math.radians(rot[0]),4,"X"))
    c=[v.co for v in me.vertices];mn=Vector([min(v[i] for v in c) for i in range(3)]);mx=Vector([max(v[i] for v in c) for i in range(3)])
    s=size[1]/(mx-mn)[size[0]] if size else 1.;me.transform(Matrix.Scale(s,4)@Matrix.Translation(-Vector(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z))))
    n=sum(len(p.vertices)-2 for p in me.polygons)
    if tris and n>tris:
        w=o.modifiers.new("w","WELD");w.merge_threshold=1e-5;dm=o.modifiers.new("d","DECIMATE");dm.ratio=tris/n;bpy.ops.object.modifier_apply(modifier="w");bpy.ops.object.modifier_apply(modifier="d")
    me=o.data;me.polygons.foreach_set("use_smooth",[True]*len(me.polygons));me.update()
    if me.attributes.get("custom_normal"):me.attributes.remove(me.attributes["custom_normal"])
    if k=="gso":
        t=glob.glob(os.path.join(d,"texture.png"));m=bpy.data.materials.new("PROPS_"+name);m.use_nodes=True;p=m.node_tree.nodes["Principled BSDF"];im=ext(bpy.data.images.load(t[0]),name,"col",px);x=m.node_tree.nodes.new("ShaderNodeTexImage");x.image=im;m.node_tree.links.new(x.outputs[0],p.inputs["Base Color"]);p.inputs["Roughness"].default_value=.7;me.materials.clear();me.materials.append(m)
    else:
        done={}
        for j,m in enumerate(me.materials):
            m.name=f"PROPS_{name}_{j}"
            if not any(q.type=="BSDF_PRINCIPLED" for q in m.node_tree.nodes):      # unlit scan: make it a normal diffuse surface, a bit darker
                t=m.node_tree;tx=next(q for q in t.nodes if q.type=="TEX_IMAGE");im=tx.image;t.nodes.clear();tx=t.nodes.new("ShaderNodeTexImage");tx.image=im;hs=t.nodes.new("ShaderNodeHueSaturation");hs.inputs["Value"].default_value=.5;hs.inputs["Saturation"].default_value=.9;pb=t.nodes.new("ShaderNodeBsdfPrincipled");pb.inputs["Roughness"].default_value=.9;ou=t.nodes.new("ShaderNodeOutputMaterial");t.links.new(tx.outputs[0],hs.inputs["Color"]);t.links.new(hs.outputs[0],pb.inputs["Base Color"]);t.links.new(pb.outputs[0],ou.inputs[0])
            for q in m.node_tree.nodes:
                if q.type=="TEX_IMAGE" and q.image:
                    if q.image.name not in done: done[q.image.name]=ext(q.image,name,f"{j}{len(done)}",px,any(l.to_node.type=="NORMAL_MAP" for l in q.outputs[0].links))
                    q.image=done[q.image.name]
    o.name=name;me.name="PROPS_"+name;p=os.path.join(LIB,name+".blend")
    for x in list(bpy.data.objects):
        if x is not o:bpy.data.objects.remove(x)
    bpy.data.orphans_purge(do_recursive=True);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=p);print("LIB",name,[round(v,3) for v in o.dimensions],"t",sum(len(q.vertices)-2 for q in me.polygons),[m.name for m in me.materials],flush=True)
if __name__=="__main__":
    for n in sys.argv[sys.argv.index("--")+1:]:
        try:prep(n)
        except Exception as e:import traceback;traceback.print_exc();print("FAIL",n,e)
