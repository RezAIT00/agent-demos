# NINTH TOLL, VERSION 2. Read all of it, then move.
Version 1 (47 s) is finished. **Version 2 must be a clear step up and hold its own next to professional studio work.** Style: Solo Leveling, insane impact frames. We now make a 70 s cut: 1680 frames, 35 shots, lib/timeline.py (LOCKED, read it: your shots' new lengths, hit frames and spoken lines are there).
Everything is made in code: no image, video or music models, no downloaded assets, no samples. Original characters only.

**CLOCK (`date +%H:%M`). KITS first publish 13:25. Every shot of yours in a complete new version by 14:15. Then polish the weakest thing, again and again. FREEZE 15:35: your files must work; reply and stop.** The director reviews all the time and will steer you by message: read messages, act on them.

## What was wrong with version 1 (the director's notes, be honest about them in your own work)
1. **Nobody acts.** Between impact cards figures glide through the frame in ONE pose. Measured: in the wall run Haku's silhouette overlaps its previous sample by 50% for the entire shot, he runs on the spot. A studio shot is a chain of drawn key poses: anticipation, extreme, smear, overshoot, settle, with arcs, weight, and hair / coat / cape dragging behind and catching up.
2. **The camera is a tripod.** We need a cinematographer: foreground objects crossing the lens, lens changes, orbits and cranes with parallax, whip pans that carry the motion into the next cut, wide 90-110 degree lenses close to a hand or a hammer head, dutch angles that mean something. The eye must know where to look at every cut: put the subject where the last shot left the eye.
3. **The Warden is visual noise** beyond 10 m: many small bright bits, no big shapes. Group values: one big near-black mass, ONE clean rim edge, the slit and cracks as the only accents. Silhouette first.
4. **Backgrounds are flat polygons.** Studio backgrounds are paintings: brush texture, worn edges catching light, colour temperature shifts, layered mist, one clear light source, detail near the subject and rest elsewhere.
5. **Effects are clip-art**: sphere-cluster smoke, plain polygon rocks. We need drawn effects animation: smoke that is born, curls, breaks into holes and dies; rocks with light, shadow and thickness; fire with an inner structure; sparks with gravity and tapering tails.
6. **Lines are one width and jaggy.** Drawn ink: heavy outer contour, thin inner lines, tapered, tinted toward the local colour in lit areas.
7. It was all hits and no breath. The new cut has quiet shots. Make them beautiful: they buy the impact.

**Targets.** Think of the best TV / film action animation: bold silhouettes, crushed blacks, one dominant hue per shot, white-hot accents, razor rim light, depth in 3 or more planes, light that wraps and bleeds, a frame you would pause on, at EVERY frame. If a still looks like a 3D viewport, a game or vector clip-art, it is not done.
**Motion.** Characters on twos (`twos(f)`), on ones in the fastest 4-6 frames, holds on extremes; camera and effects on ones. Move big: 2-4 frames to cross an action, 6+ to anticipate or settle. No linear interpolation, no floating feet, no two limbs mirrored.

## Your shots, your files
| agent | kit files | shots |
|---|---|---|
| LOOK | lib/core.py (inside of render() only), lib/post.py, lib/impact_a.py, impact_b.py, NEW lib/impact_c.py, ink*.py, ib_fig.py | every impact card, s28 |
| CHAR | lib/haku.py, lib/warden.py, lib/face.py, NEW lib/anim.py | s03 s04 n03 s18 n06 s23 |
| FIGHT1 | shots/bkit.py, c_util.py | s05 s06 s07 s08 n04 s09 s10 s11 s12 s13 s14 |
| FIGHT2 | shots/dkit.py, killkit.py | s15 s16 s19 s20 s21 s22 s24 s25 |
| WORLD | lib/world.py, fx.py, fx_nb.py, shots/_a.py | s01 n01 n02 s02 s17 n05 s26 n07 s27 |
The n shots are stubs: replace them. Old shot files are a starting point, rewrite them freely. Never edit another agent's file: message what you need in docs/requests.md (append one line: `14:05 FIGHT1 -> WORLD: ...`), and look there every 20 minutes for lines addressed to you.

## Code ({{FOLDER}}), PY={{FOLDER}}/.venv/Scripts/python.exe
READ first: lib/studio.py docstring + Ctx, lib/core.py, lib/rig.py, lib/timeline.py, docstrings of haku / warden / world / fx / post, and your old shots.
- A shot = shots/ID.py: `render(f,ctx)` (f = LOCAL frame, returns float RGB HxWx3, pure function of f, seeded randomness), FOCUS and DIR per hit id, optional GRADE. **Hit frames moved inside many shots: re-time your choreography to timeline.py.** Impact cards are drawn from your own frame at the hit (keyart), so the pose, the masks and FOCUS at the hit frame matter.
- `PY lib/studio.py still s06 10 [--full]`, `sheet s06 [--n 12 | --frames 8,9,10]`, and NEW **`onion s06`**: silhouettes over time. Use onion on every action shot. Arcs must be visible, spacing uneven, Haku's overlap mostly under 40% while he moves.
- FIXED today: `ctx.paint` / `ctx.layer` are now properly premultiplied. Translucent and blurred 2D used to come out far too bright and solid; anything tuned against that bug now looks weaker or different. Re-tune yours. (Local workarounds such as _a.premul and killkit's test still work.)
- Subtitles are drawn for you (lib/subs.py, text around y=968): keep that strip calm in s04, n06, s23.
- **Kits are used by everybody while you work.** Keep signatures and defaults working, add optional arguments. Work in lib/NAME_wip.py, test on at least 3 different shots, then copy over the real file in one step. Announce new features in the kit's docstring and one line in docs/news.md. Read docs/news.md every 20 minutes. LOOK: same rule for core.py, the most dangerous file of all.
- At most 5 s per full-quality frame including everything, 3 s is the goal.
- Shared PC, short on memory: at most 2 of your render processes at once, no multiprocessing, no `build`, no GPU, no browsers, no video encodes, no installs; never kill processes or delete files you did not create. Version 1 is safe in {{FOLDER}}_v1_backup (read only). Do all the work yourself, start no agents.
- **Look at your pictures.** Read stills at --full regularly, and compare with what a real studio would accept. Judge as a hostile client.
- Flash safety: at most 3 full-field light/dark flips in any 24 frames, cards held 2 frames, no strobing red.

Final reply: under 150 words: what is done, what is weakest, what the director must know.
