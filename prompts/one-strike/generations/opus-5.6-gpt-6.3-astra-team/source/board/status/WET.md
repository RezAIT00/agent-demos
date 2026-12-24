WET: core/wet.py v2 (10:54). In a shot:  S.wet(objs_or_collection)  anywhere in build(); it runs after build with the final camera.
Options: density=1  bead_mm=(.6,5)  film=1  rivulets=1  drips=1  flow=(x,y,z)|None  kind='steel'  seed  max_beads=26000. Docs at the top of the file.
- Wet film goes into every Principled automatically (coats and normals kept). Kind comes from the material name, then obj["wet"], then the object name. Force: material["wet"]=... ; skip an object: obj["wet"]="none"
  kinds: lacquer steel iron gold lace cloth leather straw hair wood stone skin none
- Speed follows CAM's time curve, baked to cache/wet/*.pc2. Beads ride on objects/bones: move and pose freely.
- One directed drop: import wet; wet.hero(S, objs, start, f0, f1, mm=3.2, drop=None|frame). start = a world point, or a LIST of points to follow (last = where it hangs).
- Cost: S02 2.4M water tris, scene 2.6 GB VRAM at half size. S09 wet build 18 s, 4.7 GB RAM peak.
- Blade held level: flow=axis*.6+(0,0,-.8). Rain bursting on armour is S.rain(impact=[a,b]), not me.
- Shots that set S.finish themselves must do it before S.wet.
- v2: steel gets 78 % fewer beads (about 3 mm, mostly along back and edge, no film bump). Fixed: hanging drops that had fallen shot back up to their tip in one frame while visible. Scenes saved or built before 10:55 still have it: build and save again.
