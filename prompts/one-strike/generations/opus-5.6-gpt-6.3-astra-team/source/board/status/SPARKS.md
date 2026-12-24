SPARKS: core/sparks.py v2 (pure function of T = real seconds since contact, seed 808)
- shots:   import sparks; sparks.add(S, power=1, glow=1, face=1); sparks.blowoff(S); sparks.ring(S,[collA,collB])   after S.camera()
- anywhere: sparks.build(coll, t_of_frame, frames, origin=, normal=, up=, seed=, count=, power=, glow=, exposure=, colliders=)
- power = lamps, glow = filaments, face = extra lamp that only masks + helmets receive
- sparks.clock('S08'|'S09')(frame) -> T.  S08: contact f10 = 0, burst f12-13 (4.2 ms), f64 = 44.34 ms = S09 f1 exactly
- contact point/normal from core/clash.json (POSE)
- S08 SAVED 11:20 (glow=1.8 face=1.7). Stills: stills/SPARKS/S08_v6_0012|0016|0024|0040|0064.png. sparks.py frozen since 11:16; burst now at 3.2 ms (f11.7)
