"""budget numbers for one country: blender -b X.blend --python shared/a4perf.py -- camjson hero_frame az el
renders the hero frame at 1080p 64 spp three times: country hidden (baseline), first full render, second full render. GPU memory is this process only (Windows counter), country = full - baseline"""
import sys,os,json,time,threading,subprocess
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,R+'/lib')
import bpy,wscommon as ws
cj,f,az,el=sys.argv[sys.argv.index('--')+1:][:4];ws.low_priority();sc=bpy.context.scene;ws.gpu(sc,64,(1920,1080));ws.look(sc,az=float(az),el=float(el));C=json.load(open(cj));c=min(C,key=lambda k:abs(k['f']-int(f)));sc.frame_set(int(f));sc.camera=ws.camera('P',c['pos'],c['look'],c['lens'])
cc=os.path.basename(bpy.data.filepath)[:2];lc=bpy.context.view_layer.layer_collection.children;W=[l for l in lc if l.name.startswith(('WEDGE_','%s_'%cc))]
pid=os.getpid();pk=[0];go=[1];PS=subprocess.Popen(['powershell','-NoProfile','-Command',"while($true){try{(Get-Counter '\\GPU Process Memory(pid_%d_*)\\Dedicated Usage' -ErrorAction Stop).CounterSamples|Measure-Object CookedValue -Sum|%%{[int]($_.Sum/1MB)}}catch{0};Start-Sleep -Milliseconds 300}"%pid],stdout=subprocess.PIPE,text=True)
threading.Thread(target=lambda:[pk.append(int(l)) for l in PS.stdout if l.strip().isdigit()],daemon=True).start();time.sleep(3)
def shot(n):
    i=len(pk);sc.render.filepath=os.path.join(R,'countries',cc,'cache','perf_%s.png'%n);t0=time.time();bpy.ops.render.render(write_still=True);time.sleep(1.3);return round(time.time()-t0-1.3,1),max(pk[i:] or [0])
for l in W: l.exclude=True
b0=shot('warm');b=shot('base')
for l in W: l.exclude=False
a=shot('first');sc.render.use_persistent_data=True;p=shot('p1');q=shot('p2');PS.kill();n=0;seen={}
for i in bpy.context.evaluated_depsgraph_get().object_instances:
    n+=1;o=i.object
    if o.type=='MESH': seen.setdefault(o.data.name+str(o.data.library),len(o.data.loops)-2*len(o.data.polygons))
print('PERF',json.dumps(dict(tris_unique=sum(seen.values()),instances=n,vram_mb=a[1]-b[1],vram_process_mb=a[1],vram_baseline_mb=b[1],sec_baseline=b[0],sec_first=a[0],sec_1080p_64spp=q[0])),[l.name for l in W],flush=True)
