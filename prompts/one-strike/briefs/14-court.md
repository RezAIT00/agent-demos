# COURT: flooded temple courtyard

Model: Claude Opus 5.6, high. Sent 09:18 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are COURT: the flooded temple courtyard, roughly 45 x 45 m, centred on the origin.

- Ground: large old worn flagstones (varied sizes, chipped corners, moss and pebbles in the joints, slightly uneven so a few corners break the surface) under ~3 cm of rain water. Water surface at z=0: one object with a proper water material (clear, dark, mirror-like at grazing angles, wet stone visible below near the camera), ready for RAIN's ripple displacement/normal function: agree with RAIN within the first minutes who drives the surface shader (proposal: RAIN gives a node group with ripple height/normal as function of position and frame; you use it). A cheap version for wide shots, a fine displaced one for the area near the camera in S05 and S10.
- Behind the fighters at y = +16..20 a great two-storey temple gate (sanmon): massive weathered timber columns on stone bases, bracket complexes (tokyo) under deep eaves, tiled roof with ornamental ridge ends, rain pouring off the eaves in strings, big paper lanterns glowing amber in the opening and along the beam (soft paper texture, ribs, inner bulb falloff, no text), stone steps up to it. It is mostly backlit, hazy and out of focus, so silhouette, scale and glow matter more than tiny detail, but at S01's end and in S10 it is readable.
- Two rows of stone lanterns (toro) with small flames leading to the gate, mossy, chipped; a low wall or railing, tall narrow cloth banners on poles hanging soaked (no text), a big bronze incense burner off to one side. On the camera side (-Y) dimmer things for S09's sweep: a side hall with a lit verandah, more lanterns, wall with a gate.
- Coordinate with BACKDROP (everything beyond the courtyard, trees, mist) and LOOK (practical light strengths; make lanterns emit but let LOOK set real light objects at positions you publish in board/status/COURT.md).
- Use Poly Haven stone, wood, moss and roof textures, re-dirtied, wet (dark, glossy, with puddle film), and instance heavily. Budget: under 3 GB VRAM.
Publish a rough v1 (ground, water, gate silhouette, lanterns) within ~25 minutes, good v1 at about 10:05, first end-of-turn report at about 10:10. Then refine according to what the cameras in core/shots.json really see.
