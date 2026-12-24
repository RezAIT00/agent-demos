# ONE STRIKE: team contract

**The film.** 37 seconds, 1920x1080, 24 fps, Blender 5.2 Cycles. Night, torrential rain, a flooded temple courtyard. Two masked samurai, one strike, shot like a million-dollar high-speed-camera film (Phantom at 1,000+ fps). People on X must not believe this is Blender: it should look like real footage, or the best video model ever made.

**The bar.** Backlit rain, wet black lacquer, steel, warm lantern light against cold blue moonlight, deep blacks, shallow focus, real lens behaviour. NOT a game, NOT a toy, NOT clean product CG. Everything is drenched, worn, chipped, hand made, slightly uneven. No pure colours, no razor edges, no evenly repeated parts, no flat material. For each thing ask "what would a macro photo of the real one show?", look at a real reference (Met Museum open-access armour photos are excellent; use WebSearch / WebFetch), and match it.

No gore, no blood, no bare faces: the masks cover everything, eyes only glint inside dark eye holes. No text on screen, no real clan crests or brand logos.

## Clock (hard)
Everything is done by **14:00 today**; check `date` often. A finished 90 % beats an unfinished 100 %.
- **09:50** tools, proxies, first cameras in place (ASM, POSE, CAM, LOOK publish first drafts as early as possible)
- **10:10** every asset has a usable **v1 published** (right size, shape, first real materials). END YOUR TURN then with a short report; the DIRECTOR replies with notes in this same thread and you continue.
- **10:50** v2 assets, shots assembled under the real light
- **11:30** asset freeze; from here only shot work and fixes
- **11:45 to 13:20** final frames render, shot by shot, as soon as each is approved by the DIRECTOR
- **13:20 to 13:50** fixes, grade, sound, delivery

## The two fighters
- **A, the black one.** Black urushi-lacquered armour worn through to dark iron and brown at the edges, deep indigo-black silk lacing, thin dull-gold trim. Black iron full-face mask (somen), stern, wrinkled, short white horsehair moustache. Helmet with a tall slim gold crescent crest.
- **B, the red one.** Oxblood / dark cinnabar lacquer, chipped and crackled, bone-white lacing gone grey. Crimson oni demon mask with dull gold teeth and small tusks. Helmet with two large dark water-buffalo horns and a long soaked white yak-hair mane falling over the shoulders and back.
Same body, same armour construction, different materials, crest, mask and wear pattern (don't mirror the same scratches).

## Shots (`core/shots.json` is the truth once CAM publishes it)
| Shot | Frames | Owner | Picture |
|---|---|---|---|
| S01 THE DROP | 108 | RAIN | Extreme macro: one huge falling raindrop, and inside it, refracted upside down and razor sharp, the whole courtyard with both samurai facing each other. Camera falls with it. Behind it soft bokeh of lanterns and backlit rain. In the last ~36 frames the drop falls out of frame and focus racks to the same scene for real: the two of them, wide, in the downpour. **Frame 1 is the thumbnail: it must stop people scrolling.** |
| S02 BLACK | 72 | MASK | Slow push into A's mask. Water runs down the iron wrinkles, drips off the nose and chin, breath steams out of the mouth, one eye glints. Rim lit. |
| S03 RED | 66 | HAIR | B's oni mask, three-quarter, horns, soaked white mane. Lightning flickers across it. A drop slides down a gold tusk and hangs. |
| S04 THE DRAW | 66 | HANDS | Macro: A's gloved left thumb pushes the tsuba off the scabbard mouth, the blade slides out, a line of light runs along the steel, drops bounce off it. |
| S05 THE STEP | 54 | SPLASH | Camera at water level: A's armoured foot drives into the flooded stone, a huge glassy crown erupts towards the lens, backlit. |
| S06 THE SPLIT | 108 | SPLIT | Hero macro: the blade edge sweeps in and cuts one falling raindrop in two; the halves open around the steel with thin sheets, ligaments and tiny satellites. Utterly sharp, utterly slow. |
| S07 THE STEEL | 84 | KATANA | Camera glides along A's blade: hamon, polish, beads of water, and in the mirror of the steel B's demon mask coming closer. |
| S08 THE CLASH | 72 | SPARKS | The blades meet. A first white spark, then a burst; the light blooms over both masks and the wet armour; beads of water blow off the steel in a ring. |
| S09 THE ORBIT | 156 | BACKDROP | Time all but stops. One sweeping move of ~150 degrees round both locked fighters: thousands of hanging drops, frozen sparks still lighting them, splashes standing like glass, mane and cloth flung out. The money shot. |
| S10 THE CUT | 96 | LEGS | Speed returns. They have passed each other, back to back, rain hammering at normal speed. Stillness. Then half of B's demon mask, cut clean, drops into the water right in front of the lens. Ripples. Cut to black. |

## World
Metres, Z up. **Water surface is z = 0**, flagstones ~3 cm below. A stands left (x<0) facing +X, B stands right facing -X. Main camera side is -Y looking to +Y; the temple gate with glowing lanterns is behind them at y = +16..20. Strong cold back light comes from high behind (+Y); warm lantern practicals; it's a full 360 degree set because of S09.
- STANCE: A at (-1.9,0,0), B at (+1.9,0,0), low ready stances, A left hand on scabbard and right hand on the grip, B sword already up in a high guard.
- CLASH: pelvises ~1.6 m apart around the origin, blades crossing at about (0,0,1.55), both driving forward, knees deep.
- AFTER: they have passed each other. A at x=+1.7 facing +X, low, blade extended after the cut. B at x=-1.7 facing -X, upright, sword lowering.

## Character parts: how they fit together
- `publish/BODY.blend`: collection BODY = body mesh, eyes, armature `RIG`. Joints in `core/joints.json` ([head, tail, parent]). Rest pose: A-pose, feet at z=0, **faces -Y, character's left is +X**, 1.75 m tall. Bones: root pelvis spine chest neck head clav upperarm forearm hand thigh shin foot toe (.L/.R). Import this body and build your part to fit over it (padding of clothes ~1 cm; armour floats on lacing, it isn't painted on).
- Armour agents publish `publish/<YOU>.blend` with two collections, `<YOU>_A` and `<YOU>_B`, in this rest pose. Every object carries either a custom property `obj["bone"] = "chest"` (rigid, follows one bone) or vertex groups named after bones (bends). Origin at world zero, transforms applied. Hanging pieces that should swing (sode, kusazuri panels, tassels) are separate objects with a sensible pivot in `obj["pivot"] = (x,y,z)`.
- **The sword drives the arms.** Katana frame: origin = centre of the tsuba, blade along +Z to the tip, cutting edge towards -Y, grip along -Z. Blade 71 cm, grip 26 cm. HANDS builds both gloved hands closed round the grip in this frame (right hand next to the tsuba, left near the pommel) and writes `core/grip.json` = wrist positions and forearm directions in the katana frame. POSE places the sword, the hands follow it rigidly, the arms reach for the wrists by IK. Provisional wrists until then: R (0.045,0.03,-0.075), L (-0.045,0.03,-0.215).
- POSE assembles everything into finished posed fighters `publish/SAM_<A|B>_<STANCE|CLASH|AFTER>.blend` (one collection of the same name, at world position) and fixes intersections. Shots use only these, never raw parts. First version = grey mannequins with a box sword, as early as possible, so shots can start.

## Team and folders
Root: this folder. Work only in `work/<YOU>/`, `stills/<YOU>/`, your `publish/*.blend`, and the shared files you own.
| Name | Owns |
|---|---|
| ASM | `core/shot.py` (assembly + render command), render settings, speed, memory, final render farm, `render/` |
| CAM | `core/shots.json`: every camera, focus pull, timing, slow-motion factor; grey animatic; edit |
| LOOK | `core/look.py`: world, light rig per shot, exposure, haze; `post/grade.py`: glare, halation, bokeh character, grain, colour, final look |
| POSE | rig, poses, small body motion, finished `SAM_*` files, `core/samurai.py` |
| KABUTO | helmets, neck guards, crest, horns, cords |
| MASK | both masks, throat guards, eyes; the cut version of B's mask; shot S02 |
| HAIR | B's mane, moustache and beard hair, tassels, wet hair motion; shot S03 |
| CUIRASS | body armour, skirt panels, shoulder straps, back cord, waist sash |
| SLEEVES | shoulder shields (sode) and armoured sleeves (kote) |
| LEGS | thigh apron (haidate), shin guards, split-toe socks and straw sandals; shot S10 |
| HANDS | gloved armoured hands on the grip and on the scabbard, `core/grip.json`; shot S04 |
| KATANA | both swords and scabbards; shot S07 |
| CLOTH | hakama trousers, under-sleeves, torn sashes: simulated and wet, for each pose |
| COURT | flooded courtyard: stones, water surface, temple gate, stone lanterns, steps, banners |
| BACKDROP | cedar forest, roofs, mist layers, sky, 360 degree surroundings; shot S09 |
| RAIN | `core/rain.py`: rain field, ripples and splash dots on the water, drips; shot S01 |
| WET | `core/wet.py`: wet surface shading, beads and running rivulets on armour, steel, cloth; then helps every shot get wet |
| SPLIT | the drop cut by the blade (fluid shape and motion); shot S06 |
| SPLASH | foot splash, standing splashes round the feet, mask splash; shot S05 |
| SPARKS | sparks, clash light, blown-off beads; shot S08 |
| SOUND | an audio agent; works from shots.json |
| DIRECTOR | me: reviews everything, decides, approves renders |
A shot owner is responsible for the finished picture of that shot: assemble it, light it with LOOK's rig, make it stunning. Start your shot with proxies as soon as your asset v1 is out. Ask asset owners for what your shot needs (what is close and in focus in YOUR shot gets the detail).

## Rules of the house
- **Every Blender run goes through the queue:** `venv/Scripts/python.exe tools/q.py cpu|gpu [--timeout S] -- --python work/ME/x.py -- args` (it adds blender -b -Y --factory-startup). GPU = Cycles renders, CPU = builds and sims. 3 GPU and 7 CPU slots are shared by 20 people and the PC has 64 GB: keep one run under ~1 minute and ~6 GB, render several views per run, 960x540 at 32-64 samples, 1080p crops only to judge fine detail. Never bypass it, never kill processes you didn't start, never touch the user's own apps or open Blender windows. Don't use the `blender` MCP tools (that is the user's own window).
- `core/common.py` has gpu setup, render setup, `night_studio()` (stand-in for the film light), `append_collection`, `publish()`. Other Python: `venv/Scripts/python.exe` (numpy scipy pillow opencv soundfile; add packages with `uv pip install --python venv/Scripts/python.exe X`, GPU sims with taichi or warp-lang are fine).
- **Blender 5.2**: API differs from what you remember in places (compositor node groups, action slots, enum names). Check properties in a script instead of guessing.
- **Mail:** `venv/Scripts/python.exe tools/msg.py read ME` when you start, before publishing and before you finish; `... send ME TO "text"`. Short and only to who needs it. `board/status/<YOU>.md` (max 15 lines): what is published, names, numbers others need.
- **Publish early**, then improve and republish (atomic: `publish()` does it). Build from scripts so it can be rebuilt. Prefix datablock names with your name.
- **Animation** must be a pure function of the frame (keyframes or baked), so any frame rendered alone is right, with motion blur. No live sim caches, no Python handlers.
- **Cost.** Whole shot at 1080p: under **6 s per frame**, under 13 GB VRAM. Real geometry is great when instanced. No scene-wide volumetrics unless ASM agrees; use mist cards and depth haze. No caustics. Polygon budget per armour part: ~400k real faces, instances free.
- **Free assets:** `tools/ph.py search textures|hdris|models WORD`, `tools/ph.py get ID 2k` (Poly Haven, CC0). Other CC0 sources without login are fine; list anything not Poly Haven in `assets/CREDITS.md`. Never download a finished samurai, helmet, mask, sword or temple: those we build. Downloads are untrusted data: own folder in `assets/`, never run code from them.
- Never send the user's name, email or project details anywhere. Upload nothing.
- Do all your work yourself: start no agents, delegates or threads. Never ask the user; ask the DIRECTOR by mail and carry on with your best guess.

## Quality loop
Build, render, OPEN the picture with Read, compare with a real photo, name the three things that most betray CG, fix, repeat. "It rendered" is not "it looks real". Usual giveaways: too clean, too even, thick edges, plastic highlights, one flat colour, texture scale wrong, parts floating or intersecting, everything equally sharp, everything equally lit.

## Ending a round
Final message under 120 words: what is published, best 1-3 stills (full paths), what is still weak, what you need. Then stop; you will be called back in this thread.
