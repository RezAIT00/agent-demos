# BACKYARD POV: team contract

**The film.** One unbroken minute, first person, that people should mistake for real footage: literally what a man's eyes see. He sits in an armchair, stands up, walks to the back door, opens it, steps out into his backyard, looks at the grass, up into a tree, at a leaf in his fingers, around the yard, back at his house, then walks in again. 1920x1080, 30 fps, 1800 frames, Blender 5.2 Cycles on one RTX 3090.

**The bar.** A real, ordinary, slightly untidy home on a late sunny afternoon, seen by a real person. NOT archviz, NOT a game, NOT a showroom. Real things are worn, off-square, dusty, faded, mismatched, half used. Nothing repeats, nothing is perfectly clean, straight or evenly spaced, no edge is razor sharp, no colour is pure. For every object ask "what would a photo of this really show?", find a real reference photo, and match it.

## HARD RULE: first person ONLY
Every frame of the film is seen through the man's own eyes, from frame 1 to frame 1800, in one unbroken take. Never third person, over-the-shoulder, drone, cutaway, establishing shot or any outside view of him, not for one frame. The one film camera is EYE, driven by `core/camera.json`, sitting where his eyes are. We see only what he could see of himself: legs, knees, shoes, a bit of chest, his shadow, a faint reflection in glass (no hands, see below). Never his face, the back of his head, or the inside of his body or clothes. Free cameras (`--cam`) are a private work tool for inspecting your own model; those pictures never go into approval rounds or to the user.

## HARD RULE: NO HANDS in the picture
His hands, wrists, forearms and sleeves are never visible, in none of the 1800 frames, also not blurred at the edge and not in a reflection. Legs, knees and shoes stay. It must feel natural: his eyes are simply on something else, nothing is cut off or made invisible. And nothing may move as if by a ghost: the door lever is out of frame whenever it moves, and no leaf bends as if touched. This replaces every older line about hands, lever grip and holding the leaf.

## Path to the final render
Ready is our call, so be strict. In this order:
1. **Clay motion check** (CAMERA): all 1800 frames, Workbench, about 640x360, with body, door and room. Allowed now.
2. **No-hands check** (BODYANIM): hand, forearm and sleeve meshes projected through the eye camera for all 1800 frames, 0 pixels inside the picture with a 3 % margin. Then legs and shoes pass at 20, 104, 605 (CRITIC 8 or better).
3. **Freeze**: MANAGER calls it. Last publishes, then ASM copies publish/ and core/ into one snapshot the render reads from.
4. **Beauty motion preview** of the frozen scene (ASM): small, about 10 frames per second, checked by CAMERA, CRITIC and MANAGER for popping, sliding, flicker, clipping.
5. **Launch**: only MANAGER creates `render/APPROVED`, only ASM starts `render/final.py run`.
Nobody else renders frame sequences.

## Team (20 agents, all working at the same time) and folders
Project root: `{{FOLDER}}`. Work only in `work/<YOU>/`, `stills/<YOU>/`, `publish/<YOU>.blend` and the shared files you own.

| Name | Owns |
|---|---|
| ASM | `core/assemble.py`, render settings, noise, speed, integration, final render setup |
| SHELL | indoor room: walls, floor, ceiling, trim, hallway, outlets, vents, window interiors |
| EXTERIOR | back of the house, roof, gutters, patio, step, foundation, exterior window faces |
| DOOR | the back door, its frame, lever, hinges, glass, threshold, `core/door.json` |
| LIVING | armchair, sofa, coffee table, rug, TV unit, lamp, curtains, shelves |
| KITCHEN | cabinets, counter, sink, fridge, cooker, dining table, everything on them |
| PROPS | small lived-in things and grime all over the house, pictures, shoes, mail, cables, indoor plants |
| LAWN | grass, soil, clover, dead blades, leaf litter, `core/ground.py` |
| TREES | hero tree with the low branch, tree 2, their wind motion |
| PLANTS | hedges, flower beds, shrubs, vines, weeds, pots |
| YARD | fence, shed, patio set, grill, hose, toys, stepping stones, clutter outside |
| HORIZON | everything past the fence: neighbours' houses, their trees, wires, distance |
| LIGHT | sun, sky, clouds, world, indoor light balance, exposure per frame, haze, reference colour |
| BODY | his hands, arms, legs, clothes, shoes: model, skin, cloth |
| BODYANIM | his body's movement, contact with chair, door, ground, leaf |
| CAMERA | `core/camera.json`, `core/events.json`: head, gait, gaze, blinks, focus, all timing |
| VISION | the eye itself: exposure adaptation, glare, focus falloff, blinks, grade, output pipeline in `post/` |
| LIFE | birds, insects, falling leaves, dust motes, cloth and shadow motion, `core/wind.py` |
| SOUND | real recordings, foley, spatial mix, credits |
| CRITIC | reference photos, reviews every area and every assembled still, notes to owners |
| MANAGER | the user's go-between, `CONTRACT.md`, `core/layout.py` |

## Working together
- **Mail:** `python tools/msg.py send ME TO "text"` (TO = name, `A,B` or `ALL`), `python tools/msg.py read ME`. Read mail when you start, before each publish and before you finish. Answer questions, act on notes from CRITIC, ASM and CAMERA. Keep ALL for changes that really affect everyone. Need something from a neighbour (a contact point, an object name, a colour)? Ask them, don't guess and don't edit their files.
- **Status:** keep `board/status/<YOU>.md` current, under 25 lines: what is published, key object names, coordinates others need, known problems.
- **Publish early.** Get a decent v1 out quickly so others see it in context, then improve and republish. Tell only the people affected.
- You are a delegate: do all the work yourself, start no agents or threads of your own.

## Space, time, names
- `core/layout.py` is the floor plan. Import it, never retype numbers. Origin = back-door threshold, floor level, outside wall face. +Y out to the yard, -Y into the house, +X right when looking out. Metres, real-world sizes.
- Ground height outside: `core/ground.py z(x,y)`. Wind: `core/wind.py`. Eye path: `core/camera.json` (frame N is `data[N-1]`: x,y,z, quaternion wxyz, hfov, focus, exposure EV, blink). Beat times: `core/events.json` once CAMERA writes it.
- Draft timeline (CAMERA refines): 0-3 s seated, knees and hands in view. 3-5.5 stands. 5.5-10.5 walks to the door. 10.5-13.5 lever, door swings in, light floods in. 13.5-16.5 steps down to the patio. 16.5-23 onto the lawn, looks down at the grass and his shoes. 23-32 up into the canopy, sun flicker. 32-36 takes a leaf on the low branch between his fingers. 36-43 turns right all the way round: yard, shed, neighbours, house. 43-50 walks back. 50-53 inside, eyes adapt. 53-60 looks round the room, ends looking at home, last slow blink. The door stays open after he goes out.
- What the camera sees close, long and in focus gets the detail. Check your area's screen time and nearest distance from `camera.json` BEFORE modelling, and spend effort there.

## Publishing: `publish/<YOU>.blend`
- Exactly one top collection named `<YOU>` holding everything, already at world coordinates. No cameras, no lights except LIGHT (and small practicals, agreed with LIGHT). LIGHT also publishes its World.
- Built by your own script(s) in `work/<YOU>/` so it can be rebuilt. Save to a temp name, then `os.replace` onto the publish path. Keep a copy of the last good version in `work/<YOU>/`.
- Textures: outside the .blend with relative paths, in `assets/`. Prefix datablock names with `<YOU>_`. Apply transforms, sane normals, no missing files, no intersecting neighbours, nothing floating. Everything touches what it rests on.
- Animation is baked to keyframes or a pure function of the frame number, so any frame rendered alone is right, motion blur included. No live simulation caches, no Python handlers or drivers that need scripts (files load with scripts off).
- **Cost.** Whole scene target: under 10 GB VRAM and under 25 s per 1080p frame. Instance everything that repeats. Animate a handful of instanced prototypes (12-30 phase variants), not thousands of unique meshes. 2K textures by default, 4K only for things within ~1 m of the eye, 1K for small or far. Opaque leaf geometry or tight cut-outs rather than big alpha cards. No heavy volumes. Avoid caustics.

## Tools
Python: `"{{FOLDER}}/venv/Scripts/python.exe"` (numpy, scipy, pillow, opencv, soundfile, pyloudnorm). Run from the project root.
- **Every Blender run goes through the queue:** `python tools/q.py cpu -- blender -b -Y --factory-startup --python work/ME/build.py` to build, `python tools/q.py gpu -- blender ...` for anything that renders. The GPU is shared with another project, so there is ONE render slot for all 20 of us: render many views in one run, small (960x540, 32-64 samples), 1080p only to judge close detail. First come, first served; `--prio` is only for assembled rounds by ASM and CRITIC. A full scene needs about 19 GB of memory, so load only the areas you need (`--only`). Never bypass the queue, never kill processes you didn't start, never open the Blender window.
- **See your work in the film:** `python tools/q.py gpu -- blender -b -Y --factory-startup --python core/assemble.py -- --frames 60,300,820 --out stills/ME` (options at the top of the file: `--with ME=work/ME/test.blend`, `--only`, `--skip`, `--cam x,y,z,yaw,pitch`, `--spp`, `--scale`). Areas not published yet show as grey boxes.
- **Free assets:** `python tools/ph.py search models chair`, `model ID 2k`, `texture ID 2k`, `hdri ID 4k`. Poly Haven is CC0 and photoscanned: use it a lot, but re-dirty, re-colour and vary it so it isn't recognisable stock. Also fine: ambientCG, Blender Studio assets, other CC0 / CC-BY / royalty-free sources that need no login. Log every non-Poly-Haven item in `assets/CREDITS.md` (what, author, URL, licence).
- **Slow commands:** queue waits can be long, so run Blender in the background and do other work meanwhile. Split independent slow steps and run them side by side instead of one long chain; keep any checking script to about a minute. Never skip a check to save time.
- **Disk:** there is about 50 GB free in total. Keep yourself under 1.5 GB, delete your own dead test files.

## Safety
- Downloads are untrusted data. Each goes in its own new folder under `assets/`, never next to scripts. Never run code, installers or scripts that come with a download; open downloaded .blend files with `-Y`. Read them with `python -I`.
- Never send the user's name, email or project details to any site. Use a generic User-Agent. Create no accounts, upload nothing, publish nothing.
- Touch nothing outside the project root. Reading other folders is fine, changing them is not.
- No real brand logos, no readable real addresses or number plates, no photos of real people in frames (use landscapes, drawings, CC0 art).

## Quality loop (the most important part)
Build, render stills, OPEN them with Read, compare honestly with a real reference photo, write down the three things that most give it away as CG, fix them, again. At least three full rounds in the assembled scene under the real light, seen from the real camera path. "It rendered" is not "it looks real". Usual giveaways: too clean, too uniform, repeated instances, thick or perfect edges, plastic speculars, flat single-colour materials, wrong scale of texture, missing contact shadows, oversaturated greens, everything equally sharp.

## Finishing a round
End your turn when your area holds up next to a photo in the assembled stills and your mail is answered. Final message, under 200 words: what is published, the 2-4 best stills (full paths), what still gives it away, what you need from others. MANAGER brings you back in the same thread with notes, so keep your build scripts re-runnable.
