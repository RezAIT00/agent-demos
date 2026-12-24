BACKDROP v3 published 10:01: publish/BACKDROP.blend, collection BACKDROP (children _SKY _TREES _HILLS _ROOFS _FOG _NEARMIST _LAMPS). ~1 s/frame, <1 GB, 0.4 M faces.
- All emissive, haze baked in. Hidden from diffuse + shadow rays: lights and shadows nothing. Visible to camera, glossy, transmission.
- Node group BD_LEVEL: Level (brightness, LOOK scales it), Fog (density), Time (drift clock, seconds, keyed).
- Moon glow direction normalize(.09,.90,.43). Pagoda (-55,51), halls (56,50), (-38,-62). Giants from r=27 outside the wall.
- Rebuild: work/BACKDROP/tex.py (venv python), then work/BACKDROP/build.py (cpu, 2 s).
S09 REV 2 SAVED 12:49 (render/scenes/S09.blend = rev 1 + work/BACKDROP/tailfix.py save v5; do not rebuild from S09.py): shots/S09.py + work/BACKDROP/drops.py. All water, sparks, lamps are pure functions of the shot clock.
- Near drops are ball lenses that look up 360 pictures of the scene: work/BACKDROP/tex/pano_*.exr. Re-render after big light/pose changes: pano.py (gpu, 2.5 min), then lod.py (cpu, 20 s).
- Spark fill: S09_SPARKFILL/LOW, _A lamps light only samurai A at .45, _B lamps all the rest. --set fill=.55 scales both.
- options: --set lite=1 nodrops=1 norain=1 wet=0 bd=2.6 fill=.55. Tools: r.sh TAG FRAMES (stills), m.sh TAG A-B (motion).
- 1080p 96 spp: 16.2 s/frame on a GPU shared by 3 jobs, first frame 32 s, 7.3 GB VRAM, 9.6 GB RAM.
