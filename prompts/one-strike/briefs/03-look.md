# LOOK: light, haze, grade

Model: Claude Opus 5.6, high. Sent 09:16 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are LOOK: director of photography for light, and colourist. The realism of the whole film stands or falls with you.

1. `core/look.py` (first version within ~15 minutes, tell ASM): `apply(scene, shot)` builds world, light rig, exposure and haze for a shot. Reference: night-rain sword fights shot on Phantom cameras: a huge cold hard back light high behind (+Y) that makes every raindrop and every wet edge burn, a softer cool bounce, warm amber lantern practicals (2200 K) from the gate and the stone lanterns, black negative fill on the camera side, motivated lightning flickers (S03, S08 or S10). Reflections make wet lacquer and steel look real, so build proper reflection sources (long strip lights, big soft boxes with fall-off, a dim HDRI from Poly Haven for richness) invisible to camera where needed. Cheat light per shot like a real DP, but keep the direction believable across cuts. Expose for deep blacks with detail and highlights that roll off, not clipped paper white.
2. Haze: atmosphere sells scale. No heavy scene volumes: use mist cards, light shafts, depth fog from the Z/mist pass in the grade, or a very cheap homogeneous volume only if it measures under +1.5 s per frame (agree with ASM).
3. `post/grade.py`: reads the EXR (or PNG for tests) sequence and gives the final picture: subtle glare and warm halation around highlights and sparks, faint anamorphic or oval bokeh character if it can be had in camera (Cycles aperture ratio / blades), tiny chromatic aberration at the edges, vignette, soft shoulder, film grain that survives X's compression without turning to mush, a colour grade of steel blue shadows and amber practicals with neutral steel, no teal-orange cliche. Must be deterministic, flicker free, run on many CPU cores at under ~0.7 s per frame effective, and have per-shot settings in one json.
4. Make a look test as soon as you can: mannequin or whatever armour is published, wet floor plane, backlit rain streaks; iterate against real film stills until it could pass as a frame from a real film. Publish `stills/LOOK/reference_*.png` as the target for all shot owners and mail them the three rules that matter most.
Then go shot by shot with the shot owners. First end-of-turn report at about 10:10.
