#!/bin/bash
# seam.sh <old.blend> <new.blend> <f1,f2,...> : what differs between two masters at these frames (objects, meshes, instances, materials, lights, links, CTRL, camera)
cd "{{FOLDER}}/seat01"; BL="{{BLENDER}}"; T="{{FOLDER}}/seat01/tests"
"$BL" -b --factory-startup -noaudio --enable-autoexec "$1" --python tests/objdiff.py -- "$T/od_1.json" $3 2>&1 | grep -E "Error" &
"$BL" -b --factory-startup -noaudio --enable-autoexec "$2" --python tests/objdiff.py -- "$T/od_2.json" $3 2>&1 | grep -E "Error" & wait
python - <<'PY'
import json,re,collections
a=json.load(open("tests/od_1.json")); b=json.load(open("tests/od_2.json")); g=collections.defaultdict(list)
for f in a:
    for x in set(a[f])|set(b[f]):
        if a[f].get(x)!=b[f].get(x): g[re.sub(r"/.*","",x) if x.startswith("MAT") else x].append((int(f),x,a[f].get(x),b[f].get(x)))
print("SEAM: %d values compared per frame, %d things differ"%(len(b[f]),len(g)))
for k,v in sorted(g.items()): v.sort(key=lambda t:t[0]); print(" ",k,"| f",sorted({t[0] for t in v}),"|",v[0][1][-40:],str(v[0][2])[:60],"->",str(v[0][3])[:60])
PY
