"""Read the old and current master in memory, with no render or scene changes written."""
from pathlib import Path
import sys, ctypes, math, json, time
if sys.platform=='win32':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
import bpy, numpy as np
sys.dont_write_bytecode=True
here=Path(__file__).parent
root=here.parent
reports=here/'tests'/'review'
def positions(o):
    me=o.data
    p=np.empty(3*len(me.vertices),'f')
    me.vertices.foreach_get('co',p)
    m=np.array(o.matrix_world)
    return p.reshape((-1,3))@m[:3,:3].T+m[:3,3]
def project(p,M):
    q=(p-M[:3,3])@M[:3,:3]
    return [960,540]+q[:,:2]/np.minimum(q[:,2,None],-0.001)*[-1920/.72,1920/.72]
def get(o,attr,typ='value'):
    k=o.data.attributes.get(attr)
    if not k: return None
    x=np.zeros(len(k.data)*(3 if typ=='vector' else 1),'f')
    k.data.foreach_get(typ,x)
    return x.reshape((-1,3)) if typ=='vector' else x
def inspect(folder,tag):
    path=folder/'master.blend'
    stamp=json.loads((folder/'manifest.json').read_text())['time']
    print('Master',tag,stamp)
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False)
    sc=bpy.context.scene
    world=sc.world.node_tree
    print('World',sc.world.name,[(n.name,n.node_tree.name) for n in world.nodes if n.type=='GROUP'])
    sky=[n for n in world.nodes if n.type=='GROUP' and n.node_tree.name.startswith('S8_sky')]
    if sky:
        for f in [190,192,205,222,245,260,269]:
            sc.frame_set(f)
            print('sky frame',f,'feed',*(round(x.links[0].from_socket.default_value,4) for x in sky[0].inputs if x.is_linked))
    trees={o.name:o for o in sc.objects if o.name.startswith('BIRCH') and o.type=='MESH'}
    print('Tree names',list(trees))
    sap=trees['BIRCH_hero_sapling']; hero=trees['BIRCH_hero']
    print('sap attrs',list(sap.data.attributes.keys()),'hero attrs',list(hero.data.attributes.keys()))
    s_is=get(sap,'isl')
    if s_is is not None:
        origins=(s_is<.01)&(np.linalg.norm(get(sap,'d1','vector'),axis=1)<.00001)
        print('twig bases',np.count_nonzero(origins))
    birchanges=[]; previous={}; info=[]
    for f in list(range(215,287,3))+list(range(287,306)):
        sc.frame_set(f)
        dg=bpy.context.evaluated_depsgraph_get()
        cam=np.array(sc.camera.matrix_world)
        heights={}; vals={}
        for key,o in trees.items():
            ev=o.evaluated_get(dg); p=positions(ev)
            if len(p)==0: heights[key]=0; continue
            xy=project(p,cam)
            heights[key]=round(float(np.ptp(xy[:,1])),3)
            if key=='BIRCH_hero_sapling':
                sapPos=p
                vals.update(sap_total=len(p),sap_min=round(float(xy[:,1].min())),sap_max=round(float(xy[:,1].max())))
            if key=='BIRCH_hero':
                pHero=p
                heroEval=ev
        for key,value in heights.items():
            if key.startswith('BIRCH_bg') and value and not previous.get(key,0) and f>287:
                birchanges.append((key,f,value))
        previous=heights
        if 'sap_total' in vals and s_is is not None and len(sapPos)==len(origins) and len(pHero):
            wood=get(heroEval,'b1')
            if wood is not None:
                trunk=pHero[:74*20].reshape((74,20,3)).mean(1)
                z=np.round(trunk[:,2],4)
                levels=np.unique(z)
                mid=np.array([trunk[z==zz].mean(0) for zz in levels])
                tw=sapPos[origins].reshape((-1,3,3)).mean(1)
                c=np.stack([np.interp(tw[:,2],levels,mid[:,i]) for i in (0,1,2)],1)
                xy=project(tw,cam); ctr=project(c,cam)
                if f in (289,293,295,297,299,300,302): print('ATTACH',f,'twig_x / stem_x / y / dx_mm',np.round(np.column_stack((xy[:,0],ctr[:,0],xy[:,1],1000*(tw-c)[:,0]))).astype(int).tolist())
                on=(xy[:,1]>5)&(xy[:,1]<1075)
                vals.update(origins=int(on.sum()), max_px=round(float(np.linalg.norm((xy-ctr)[on],axis=1).max()),1) if np.any(on) else 0)
        vals.update(f=f,sap_h=heights['BIRCH_hero_sapling'],h=heights['BIRCH_hero'],second_h=heights['BIRCH_2'])
        info.append(dict(summary=vals,all=heights))
        if f%2 or f in (300,302,304): print(vals)
    print('Bg initial sizes',sorted(birchanges,key=lambda x:-x[2])[:6],len(birchanges))
    (reports/(tag+'_heights.json')).write_text(json.dumps(info,indent=1))
inspect(root/'master','roots')
