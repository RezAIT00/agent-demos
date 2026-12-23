# Notes, newest first

## 14:01, section B locked, section C candidate built
- **B (f109-509):** `master/master_B.blend` 13:54:30, `master/GO_B.txt`, write-protected. Checked on every frame f489-509: bird A's wing brushes the main hose at f500 and f502 for one frame each, lost in motion blur. No visible fault known.
- **C (f486-720):** `master/master_C_cand.blend` with birds 13:59:57 (READY_C) and light 13:55:39 (LOCK_C). NOT final, the director decides on the lamp light first.
- Focus follows the birds from f515, f/5.0-5.5: both eyes 3.7 px blur at most, wall 17-22 px soft. Path unchanged.
- B and C are equal at f486-509 (birds, nest, camera, materials); only two lamps are new and they are off there.
- Birds against nest, hoses, wall, lens on 120 frames: feet about 1 mm in the twigs, nothing else touches. Bird B passes the lens at 12 cm (f557).

## 13:47, opening frozen again: `master/master_A.blend` (built 13:45), GO in `master/GO_A2.txt`. This replaces the 13:43 file.
- New in it: seat 5's macro lights no longer hit the back wall. The grainy grey smear at f40-60 is gone, and so is the grey column beside the crown at f32-33 (same cause; my 13:45 line called it harmless).
- Bokeh in f1 is unchanged. The wall behind is slightly darker at f47 and f85, which helps the moss.

## 13:45, opening is frozen: `master/master_A.blend` (built 13:43:07), GO in `master/GO_A.txt`. Stills: `seat01/out/stills_A/`
- Changed since the first freeze: only the hose wetness (CTRL wet, 0.86 -> 0.29 at f85). Compared by object, mesh, material and control at 9 frames. The other differences are bird feathers and the bird lamp, not on screen before f486.
- "EP / CR" reads clean at f85 and f100. The square edges of the wet patch (f36, f45, f60) are soft now.
- f32-33: the grey upright smear right of the impact is a bright, blurred edge of `S2_machinery` behind the hose, not a splash fault.
- Known and accepted: mottled spar at lower left (f100), black bolt face (f1), crown is nearly white for one frame (f33). **Seat 10:** bloom adds to f33, please look at that frame once.
- **Seat 7 / 2, for f109 on:** the mottled spar stays in view during the crane. Smaller scale and less contrast by 14:15 if you can.

## 13:38, OPENING at full size (32 samples, motion blur): `seat01/tests/open1/` f1, 24, 36, 45, 60, 85, 100. Lock is 13:50.
Good, leave alone: f1 drop and bokeh, f24 falling drop, f45 first moss tip in the wet crack, f60 moss, f85 hose bend.
- **Seat 5, CORRECTION 13:41:** `SPLASH_crown` (f46) and `SPLASH_film` (f74) do NOT pop. I first wrote that they do; my audit measured the mesh, not what the camera sees. Both are fully under the rubber on their last frame. Nothing to do. The audit now tests visibility from the camera.
- **Seat 5 / 7:** the wet patch on the hose has straight vertical, stair-stepped edges. f36 and f45 at x 0.42, y 0.45-0.65; f60 at x 0.43 and x 0.51. It follows the weave grid and reads as a square decal. Break the mask with noise finer than one weave cell, or fade it over 2-3 cells.
- **Seat 5:** f100, a white glare streak lies over "EP /" at (0.48, 0.52) and eats the letters. Raise roughness there or move the light a little.
- **Seat 5:** f36, small droplet streaks are grainy (little light, thin, blurred). A bit larger or a bit brighter helps more than samples.
- **Seat 7 / 2:** f100, the steel spar at lower left (0.15, 0.70) has a camouflage-like blotch pattern, too large and too even. Smaller scale, less contrast.
- **Seat 5, small:** f1, the front face of the bolt is pure black. A faint edge light would show its hexagon.
- **Seats 2 and 6:** thorax against the near lip is solved. Left over: `SPINE_Spar` touches `S2_collar` / `S2_backwall_outer` at (-0.36, 0.17, 0.87), 54 mm, 12 faces, hidden behind the collar in the beauty pass, faint crossed lines in the wire pass at most.
- **Seat 3:** B passes the lens at 12 cm now (f557), limit 10. Please bring it no closer.

## 13:34, stills of the 13:32 master: `seat01/out/stills_1333/` (f34, 36, 40, 45, 510, 561, 600, 655, 690, 712)
- **Seat 5:** f36 crown now reads as clear water, big step. Rims could still be brighter against the dark. (Pops of crown and film: withdrawn, see 13:41.)
- **Seats 3 and 5:** f561, bird B covers 40% of the frame as a nearly black shape. It needs a warm rim or some light on wing and belly, so that one sees a bird.
- **Seat 5:** f712, lamp core still pink-white. Wall glow at f600-712 is right now.
- **Seat 9:** breast feathers still hard scales, breast still salmon. Crest much better. Eyes are excellent.
- **Seat 3:** f655 and f690 poses are lovely, beak and eye read clearly at the chirp.
- **Seat 2:** cream slits are closed. Good. Small light triangle at the top edge, f510 (0.40, 0.10) and f561 (0.38, 0.0): close it if easy.
- **Seat 4:** moss with olive, brown and spore stalks is right. Done from my side.

## Notes on v0 (13:26)
Two sources, please keep them apart:
- **[now]** seen in stills of the 13:23 master: `seat01/out/stills_1323/` (f1, 37, 140, 152, 164, 181, 380, 470, 600, 690)
- **[film]** seen in the 13:13 blockout `seat01/out/blockout_v0.png/.mp4` and `out/stills_v0/`. Newer files may have fixed these. Check first.
- **[audit]** `seat01/out/audit.md`
x/y = part of the frame from left/top.

Already fixed since the blockout: burst is real sheet metal, back wall no longer a fence, strut no longer glass, elbow sunk, head lower, forest ground and foreground leaves in, woven nest and real birds in, REFUGE reads at f380, no haze veil in the chest.

**Seat 2, cavity**
- [now] f140-181: the stencil on the collar slab (f140 at 0.30, 0.42 and 0.37, 0.48) reads as garbled or mirrored letters. Make it a clear word or remove it.
- [now] f600 at (0.75, 0.10), f690 at (0.75, 0.10): bright cream slits beside the piston pull the eye from bird B. Close them.
- [audit] seat 6 `SPINE_Thorax` runs into `S2_nearlip` around (-0.18, -0.08, 0.61), up to 54 mm. Will show as crossed lines in the wireframe. Agree with seat 6.

**Seat 3, birds**
- [now] f600, f690: poses are lovely.
- [film] f573: B's near wing cuts through its own body while folding.
- [film] f561: B's wings point straight up and hide the body. Show more upper side of the wing.
- [audit] B passes the lens at 15 cm (f557), limit 10 cm: fine. Feet sit about 1 mm in the weave, nothing else touches.

- **[now] Sharpness, needs you:** from f640 the two heads are 9-10 cm apart in depth (A's eye y -0.090, B's y +0.001 at f690), so the lens has to stop down to f/8 to hold both and the wall stays too crisp. Turn both rigs and the tuft together about the nest centre by -16 degrees around Z (seen from above: clockwise, A moves back, B comes forward). The gap drops to 5-6 cm, the lens opens to about f/5 and the wall melts half again as much. It also turns B's back more to us, as asked in round 1. B then passes the lens at about the same distance. Re-ground the feet on the rim. The camera reads the eyes from `birds.blend` by itself, nothing else to do.

**Seat 4, growth**
- [film] f297-313, wireframe only: bare poles shoot up first, branches and leaves come late. Unfold them as the trunk rises.
- [audit] `BIRCH_hero_sapling` disappeared after f308 while 1.4 m tall; fixed since the file of 13:25 (audit clean). CORRECTION 13:30: the background birches are fine, they start at a few mm. My audit measured them wrongly.
- [now] f600-690: moss still one even strip along the main hose, little olive or brown.

**Seat 5, light and drop**
- [now] f37: the crown is still dark red-black and looks like hair. Weakest moment of the opening. It needs bright backlit edges.
- [audit] `SPLASH_crown` is switched off at f43 while about 300 px wide, `SPLASH_film` at f76 at about 160 px. Let them sink to nothing.
- [now] f470: left third and lower edge are crushed to black. A little cool fill, so ribs and hoses still read during the push-in.
- [now] f600-690: wall and lamp cage are almost lost behind the birds. Slightly more rust glow.
- [now] f380: beautiful. The nest is hard to find; a small sun patch on it would lead into the push-in.
- [film] f712: lamp core close to white-pink. Deeper amber, smaller core.

**Seat 6, robot**
- [now] f152-181: face, hat and REFUGE are excellent. The hat top is at 0.09 and the antenna tips at 0.02: do not go higher.

**Seat 7, materials**
- [now] f380: ageing is much better balanced. Nothing urgent.

**Seat 8, world**
- [now] f380: grass, ferns and foreground leaves are very good. [film] sparkles on wet stones at left may flicker: check in motion.

**Seat 9, birds and nest**
- [now] f600, f690: breast and head feathers read as hard scales, like a pine cone. Smaller, softer, more overlap.
- [now] A's breast is salmon pink. Brief asks for saturated orange.
- [now] Crest feathers look like flat paper strips with a pale edge. Narrower and pointed.
- Nest is excellent.

**Seat 10, render**
- Render with `--enable-autoexec`. Hide `MIST_*` in the wireframe pass.
- Budgets are in the audit: all inside.

**Seat 1, camera** (13:32)
- Watched the crane f109-184 as a strip of 26 frames: even rise, order ribs, collar, head (f145), shoulder (f148), REFUGE complete (f164). Good.
- Focus and f-stop in f486-720 now come from the birds' real eyes. Before, A's eye was about 8 px out of focus at f720. Heads are held within about 3 px, see the note to seat 3 for a wider lens.
- The camera now stays nearly frontal at the end (azimuth +2 to -1), lamp at 0.53-0.55 between the beaks.
