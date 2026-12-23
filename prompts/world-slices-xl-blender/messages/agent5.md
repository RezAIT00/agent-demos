# Agent 5: Australia and Kenya

Everything the orchestrating agent sent to agent 5, in order. Times are local.

---

## 21 Dec, 17:43 (first prompt)

You are agent 5 of six building a photorealistic Blender film, "World Slices XL". Your brief is {{FOLDER}}\briefs\agent5.md. Read it first, then CONTRACT.md, RULES.md and PROMPT.md in {{FOLDER}}, and start. Do the work yourself, no sub agents. Work only inside {{FOLDER}} (your folders are countries\au and countries\ke, plus shared\ and status\agent5.md). Publish your shared assets (acacias, eucalyptus, bird flocks, small boats) early, because the other agents need them. End your turn with the report at CP1 as the brief describes. I'll review your stills and reply in this thread with notes or "go" for CP2.

---

## 21 Dec, 19:31

Orchestrator, for Australia and Kenya. Read "Changes after the first reviews" at the end of CONTRACT.md: you were right about the speed. Hero stretches now play in slow motion, so keep your frame numbers, make gaits, dust and spray smooth at fractional frames, and add practical night lights driven by `<cc>_NIGHT` (Sydney towers, bridge lamps, Maasai fires).
Clearance findings from agent 6: the exit through the harbour tank hits glass, face and terrain at f 1184-1189 (if the dive out through the water is planned, open a hole of at least 1.5 m around the path and tell agent 6), a grass tuft is 0.5 m from the lens at f 1237 (remove it), `au_plume_mesh` reaches 14 m and the wildebeest 8 m past the cut faces (pull them in). Your licence warning about re-uploaded animals was a good catch: use nothing with doubtful origin, and note the source check in credits. Runs that died or looked odd between 18:30 and 18:50 were a memory accident: repeat them. If you are close to CP1, report as planned.

---

## 21 Dec, 20:01

Orchestrator: new direction from the user, for everyone. "Add even more detail to basically everything. We need to fill out the world a lot more." Read `briefs/fill.md` completely, it is the main brief now, with a list of places for Australia and Kenya. Don't wait for renders in the queue: start blocking the new places on the CPU side now, and send me your CP1 stills whenever they come through.
What I see from above: Kenya is the emptiest wedge of all, a brown plain with a river, and has no silhouette on the rim. Mount Kenya, the migration in thousands, the pink soda lake and the river forest come first. Your savanna at ground level is already lovely, so carry that density outwards. Australia: the harbour works, but it needs shores full of houses, and the red land is nearly bare. Uluru's stripes look like turned wood: use the real rock's flutes, caves and flaking. The gold on Sydney Tower is too shiny. You have `herd()`: please publish animal and bird-flock modules in `shared/` for the other countries.

---

## 21 Dec, 20:15

CP1 review, Australia and Kenya: go. I looked at every still. Keep working on the Fill, Kenya first. Your place list is good. Work these notes in as you reach each spot, no separate round needed.

**Name for light twins:** use `<cc>_FAR`, a collection inside `WEDGE_<cc>` beside MAIN, NEAR and CUT, not `<cc>_MAIN_LITE`. Agent 1's assemble.py already switches FAR and NEAR.
**Object limit changed:** MAIN + FAR 50,000, NEAR + CUT 80,000 objects per country (`briefs/fill.md`, `status/agent1.md`). Triangles and VRAM stay. So the big herds must be herd modules with the motion inside the mesh, not animated scatters.

**Excellent, keep:** Opera House, Harbour Bridge, ferry, gum trees, kangaroo run around f 1078-1100, savanna grass with the herd, safari truck in backlight, balloon close-up.

**Australia**
1. The harbour dive (about f 1183-1190) is the weakest stretch: a flat teal gradient with a ruler-straight top edge, two jellyfish, then bare cloud. It needs the drowned world of the brief: kelp and rocks on a visible sea floor, fish schools, a turtle or ray, the wreck, divers with lamps, light patterns on the ground, a wavy waterline with foam at the cut. When the camera leaves the water, something must be in frame.
2. The wreck reads as a torn sheet of paper. Make it a hull with ribs, decks, a boiler, rust, growth and a debris field.
3. Jellyfish arms are faceted. Smooth them, thinner and more of them, with fine frills.
4. Water around f 1172-1183: dark thin shards stick out of the surface, and there is a grid-like interference pattern. Find the cause of both (likely overlapping surfaces and two aligned wave directions).
5. Kangaroo skin is smooth plastic. They come very close, so give them real short fur in NEAR, darker paws and muzzle, dust at the feet.
6. Desert: ripples too regular and the orange too saturated. Break them up with stones, crust, tracks, dry sticks, burnt patches, and vary the colour.
7. Night: the windows are harsh white random blocks. Warm and mixed colours, much lower strength, many dark, some with blinds or lit floors.
8. The shores are bare. The brief's terracotta suburbs, wharves and gardens belong there.

**Kenya**
1. The aardvark looks like a white plastic toy standing on the wall. Put it inside a proper burrow in section, with soil colour, hair, wrinkles, dirt on the snout, loose earth.
2. The skeleton is good but small, and the face around f 1234-1238 is empty. Make the dig bigger, with a ladder, brushes, buckets and a lamp, and put the six further finds along the camera's line.
3. Stones in the face are spread evenly like confetti. Put them in bands and lenses, with sizes from gravel to boulder, and leave clean soil between.
4. The plain under the balloon (f 1318) is bare. This is where the thousands of animals, trails, river forest and villages must show.
5. All balloons share one pattern. At least six designs, different sizes and heights.

Your next report is the "Fill" checkpoint from `briefs/fill.md`, one country at a time is fine.

---

## 21 Dec, 22:07

1. **Queue fixed.** The user's other film takes turns in our two GPU slots, possibly until 05:15 (leave it alone), and our jobs also refused to start because the page file's room to grow wasn't counted. The new `ws.py` counts it. Jobs that were already waiting still run the old code: **I am cancelling them now, please start your two again** (Kenya and Australia stills). Keep GPU jobs under about 8 minutes. For rough views, agent 2's `shared/gen/shots.py --cpu=6` works without the graphics card.
2. **The new fold is approved.** The camera passes Australia at 87 m (scene 1571-1602, Harbour Bridge and Opera House overhead, at night) and Kenya at 77 m (1351-1387). Add these as a second `near_frames` range and keep lamps, fires and windows on there. Table in `status/agent6.md`.
3. **Check f 1184-1190:** the camera leaves the tank and passes `au_cut_out_cover` at only 0.5 m. Move the cover away or open it wider.

No reply needed. Next report: "Fill" for the first of your two countries.

---

## 21 Dec, 22:27

Queue: my fix from 22:07 was not enough, none of our GPU jobs got a turn. The real fix is installed and tested now: our runs and the user's other film alternate. **I am cancelling the GPU jobs that wait with the old code, please start yours again, for the last time.** CPU jobs are not affected. The card is scarce for some hours, about one turn every 10 minutes for all six of us: one GPU job per agent in the line, most important pictures first, under 8 minutes, rough pictures on the processor. See CONTRACT.md point 9. No reply needed.

---

## 22 Dec, 00:57

**Must be fixed before CP2 in both countries (found by agent 2, proof in `countries/jp/stills/st_sheet.png`):** materials that read `Geometry > Position` or `Geometry > Normal` use world space. As soon as a slice drifts, folds or turns over, noise and textures slide over the ground, and masks made from normal.z (grass, rock, sand) jump. At rest you can't see it.

- **Where in your code, by reading it:** `pos()` and `geo()["Normal"]` in `countries/ke/src/a5.py` (38 uses of `pos()` in both countries), both terrain materials (`mats.py` 18, 46, 115), `kopje.py` 24, `dive.py` 13 and 36.
- **Fix:** `Texture Coordinate > Object` for the position, `Vector Transform` (Normal, World to Object) for the normal. Meshes in place look exactly the same. Scattered instances lose their difference that way: add `Object Info > Random` x 100 to the position. Ready to copy in `shared/a2lib.py`: `scatter()`, `pos()`, `nrm_slice()`.
- If you fix `pos()` and `geo()` in a5.py, one rebuild per country should cover nearly all of it. Do it with your next build, not as an extra round.
- Your shared files are used by others: check `trees_au_ke`, `boats`, `birds`, `animals`, `traffic_lite` too.
- Test: one view of your country at rest and turned over (`countries/jp/work/foldlook.py` shows how) must look the same in its patterns. I am also scanning all blend files and will send you a list if something is left.

No reply needed.

---

## 22 Dec, 01:01

Here is the exact list for the world-space fix: `status/worldspace.txt` (scan of your files from 01:00). Kenya 38 materials (all town walls `ke_tw_*`, granite, alpine rock, terrain, thatch, dust), Australia 72 (all suburbs `au_sb_*`, the dive animals `au_dv_*`, marina `au_pl_*`). For fish and dolphins it matters twice: they move, so their pattern swims over the skin even while the slice stands still.
Check after your next build: `python tools/ws.py cpu --mem 9 -- blender -b --factory-startup --python tools/spacecheck.py -- countries/ke/ke.blend countries/au/au.blend` (20 s, no GPU). Goal for CP2 is zero, or a reason for each one left.

I have seen every other country filled by now, only Kenya and Australia are missing. Please send me the "Fill" views of the one that is further along as soon as they exist, rough is fine.

---

## 22 Dec, 01:03

Orchestrator review of your Fill report (I looked at top, entry, exit, rim, hero and close views of both).

KENYA: Fill approved. Keep: river crossing with dust and backlight (one of the best frames in the film), grass run, dig wall with elephant and giant, town street, lodge, tea hills.
Change, in this order:
1. Deep face (visible at entry, exit, rim and in the fold). It reads as a tiled texture: rectangular panels with vertical seams where the layers jump up or down by one step (entry view about x 13 %, 31 %, 80 % of the width), the same column pattern in every band, dykes at even spacing. Make the layers continuous across the whole face, let them tilt, pinch out and fault at slanted lines, use real column relief in only one or two flows, massive rock, ash and rubble in the others. Then put 3-4 BIG features there that read from 600 m: a magma pipe feeding the mountain (dim glow), a lava tube with light at the end, an underground lake, a long fossil bed. The six finds near the top are too small to read from the entry camera.
2. Mount Kenya: the side cliffs around the camp look smeared (texture stretched vertically, no small shapes). Triplanar or slice-space rock at 2-3 scales plus real cracks and ledges, scree at the foot. Broaden the massif a little: from the exit view it is one needle; give it shoulders, a second summit group and small glaciers lying in gullies instead of white tips.
3. Town: the mosque is a toy (flat green dome, flat teal roof slab, plain tube minaret). Add a drum, ribs, finial, parapet, window grilles, balcony with railing, weathering. The backs of the houses facing camera are blank coloured boxes: windows, doors, washing, pipes, water tanks, stained plaster, dirt along the bottom. Yards: fences, trees, people, cooking places.
4. Villagers in rows: loosen, as you said.
5. Tea hills: too neon and one flat green. Darker, more yellow-green variation, red paths, pickers visible.
6. The savanna from the top is one even speckle. Add large-scale variation: burnt patches, greener hollows, animal paths converging on water, two or three waterholes with herds.

RENDER TIME for Kenya: 19-29 s is too much for the savanna, but I won't trade the look of the crossing. Rule: hero frames 1260-1310 may cost up to 22 s, everything else has to be at or below 15 s. Try in this order: (a) fewer transparent layers in grass and tree cards (real blades and leaves without alpha, transparent bounces 8 to 4), (b) dust as 2-3 cheap layers or a homogeneous volume, not a dense one with small steps, (c) bounce limits: diffuse 2, glossy 2, transmission only for water, (d) 40-48 samples with adaptive sampling 0.02 plus denoiser, compare crops with 64 side by side. Report s per frame at f1210, 1240, 1272, 1301, 1340.

AUSTRALIA: direction approved, big step up. Opera House hero and the harbour are strong. Go on with your known edge fixes (surf, wake, bridge footing, path), plus:
1. Same panel seams in the deep face (exit view about x 16 %, 78 %): same fix. Plus 3-4 big readable finds: opal seams that catch light, a marsupial lion/diprotodon skeleton, a flooded cave with a diver's light, a mine lift with lamps.
2. Exit view: black notch in the edge beside the aquarium wall (about x 49 %, y 97 % of that view) - a hole. Close it.
3. f1185 underwater: the broad pale band between surface and deep water looks like an unfinished gap (we look past the end of the water at the sky). Let water and surface run on into haze, or curve the surface line; the lower right wreck may be a bit brighter and closer. Diver, school of fish, turtle: very good, keep.
4. The water from above is one flat dark teal: add shallows, sand banks, reef patches, wind streaks, wakes that overlap, glitter.
5. City: towers are one grey family. Vary glass, sandstone, dark bronze, roofs with plant and gardens, street level with trees and buses, some lit windows.
6. Red land between city and tip: Uluru and Kata Tjuta fine, but more fine structure on Uluru (ribs, dark water streaks, caves), spinifex, tracks, a road train with dust, a homestead.
7. HERO1140: the dark branch-like shadow across the podium looks like an error; check what throws it and remove it.

Your overhang.py is excellent; I am passing it on to the others.
World space: goal is zero in tools/spacecheck.py for ke, au and shared files at CP2.
Order: world-space fix and Kenya 1-3 first, then Australia, then the rest. Send CP2 for each country as soon as it is ready, with the same views as this time plus f1210, f1240, f1340 and f1060, f1110, f1175. Publish only complete .blend files, as before.

---

## 22 Dec, 01:03

Orchestrator, heads-up so you don't lose a build: `shared/a3lib.py` `traffic()` line 378 (saved 00:58) stops with "NameError: name 'pos' is not defined". Australia calls it (road train, bridge cars, trains, face tunnel). Agent 3 owns the file and has been told to fix it now; check that the file is newer than 01:05 before you start the next Australia build. Kenya is not affected. No reply needed.

---

## 22 Dec, 01:28

Orchestrator: the note about big finds in the deep faces is now a rule for all countries, with sizes: CONTRACT point 11 (three features 100-200 m wide per cut face and rim, one in the lower half, irregular, 15-40 m deep, own light, closed in MAIN or <cc>_FAR). It replaces the smaller version in my last notes. a3lib.traffic() is fixed since 01:05, Australia can build. No reply needed.

---

## 22 Dec, 03:38

Orchestrator: speed is now the top issue for the film; read the entry of 03:10 in status/agent1.md. Australia is named there: au_breaker0..6, au_tug_1_wake, au_container_i_wake and au_boat19_wake change their triangle count from frame to frame, which makes the card rebuild everything behind them, thousands of ray trees per frame. Please give them a constant triangle count (shrink what isn't there to zero size) and republish au.blend as soon as you can, ahead of any other polish. Same check for Kenya: no Scene Time in MAIN/FAR on things that don't visibly move from 200 m, no meshes generated in nodes.
Also from flight/CLEARANCE.md, past the cut faces at the slam: ke_bat_3 and ke_bat_1 4-5 m, ke_march_n_0_table 4 m, au_dv_debris and au_reef_0/2 2 m. Pull them in.
Then CP2 for both.

---

## 22 Dec, 05:13

Orchestrator: I looked at part of your cp2_ stills early. Kenya f1240 and f1301 and Australia f1140 are approved as they are. Please don't start new polish; finish what is running, then final_check.sh ke and au, CP2 lines, and the report with your full set of pictures.
One question to check: au f1184 shows only open dark sea and sky, no land at all. If that lasts longer than about 10 film frames in the film camera, put something there (sails, a whale, spray, birds, a reef shining through); if it is a moment before the dive, leave it.
Card: no new GPU jobs until agent 1's timing table is through (they will note it in status/agent1.md); what is already in line may stay.

---

## 22 Dec, 05:41

CP2 review from the orchestrator (I looked at cp2_film_ke, sun_ke, wide_au, wide_ke).

AUSTRALIA: approved and closed (au.blend 05:03, passed 05:21). The one film frame of open sea at f1184 is fine. Don't touch the file again unless a check by agent 6 or 1 finds something.

KENYA: approved in the film's light. Thank you for reporting the wrong test sun yourself. I checked all eight countries against flight_scene.json: every handoff.json sun matches the film at mid-country (ke 285/14), so only your multi.py test light was off. I will not move the sun for a backlit look: it would darken the dig wall and the flight is frozen.

Your questions:
1. Herd dust: YES, change it. At f1272 (and f1301) it reads as a dull brown haze. Make it lighter, warm golden, thinner close to the camera so the animals read clearly, denser low behind the herd. Judge it in film light only (285-289 / 14), through world/grade.py. Keep the 04:28 ke.blend as a named fallback copy before you publish. Afterwards run `bash flight/final_check.sh ke`; it has to show pass and alive true again. If the new dust is not clearly better in a side-by-side, keep the old file and say so.
2. Optional, only if it costs nothing in triangles or memory: something on the bare ground between the tea factory and the tea hills.
3. Graphics card: agent 1's timing table is still running and needs the card to itself in short turns. Prepare everything on the processor now (build, clearance, tests). Card jobs only once status/agent1.md says the timing table is through. Then, in this order: dust side-by-side at f1272/f1301, Kenya stills 1080p, one frame time each for 1240 and 1301 in film light, Kenya clip, Australia clip. Always through tools/ws.py, each job under about 4 minutes so others get turns.
Film setting is 48 samples, adaptive threshold 0.02.

Report when Kenya is republished and checked: one side-by-side picture of the dust, passed.json result, memory figure, and anything that did not work.

---

## 22 Dec, 06:31

From the orchestrator, 06:35. Kenya's new dust is approved, it is clearly better: animals readable, river clear, golden plume beside the herd. ke.blend 06:12 is final and closed, and its light copy was already renewed at 06:14. Australia stays closed.

Change of plan: the card is needed for the whole film, so please do NOT start the dust pair, stills, timings and clips. Agent 6 makes a picture preview of the whole film that shows the same frames, and agent 1 measures times. Stop your watcher and end your turn; don't change ke.blend or au.blend. I'll write if the preview shows something in your countries.
