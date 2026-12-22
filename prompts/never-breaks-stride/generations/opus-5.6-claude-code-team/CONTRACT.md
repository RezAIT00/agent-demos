# NEVER BREAKS STRIDE: shared contract

A 90 s looping film in pure code: raw WebGL2, no libraries, no images, no model files, no audio files. One horse gallops without ever missing a step while the art style of the world changes around it. It must look jaw-dropping. The running must look REAL. Ships as one HTML file plus an MP4 rendered from it.

Read `src/00-core.js` and `src/05-path.js` first (short, commented). They define the kit, clock, cameras and seams. The film already plays end to end with stand-ins.

## Film
| t | scene | file / owner |
|---|---|---|
| 0–18 | `beach`: photoreal gallop through shallow water at sunset, slow motion. Leaps at 15.2–17.6; camera reaches the shared side view (`kit.sideSpec`) by 17.0 | 20-beach.js REAL |
| 18–46 | `desk`: the frame has flattened to a page in a sketchbook. Pages flip: pencil 18–25, ink 25–30, comic 30–35, anime 35–40.3, blank 40.3+. Horse runs in across the blank page and leaps off its right edge at 42–44.4: front half already solid 3D while the back half is still a flat drawing, paper tears | 30-paper.js PAPER; styles 40-drawn.js DRAWN |
| 46–62 | `craft`: on the giant desk the sketch horse folds into origami; at 53.5 it hits spilled paint and becomes a living oil painting, which spreads to the whole picture | 50-craft.js CRAFT |
| 62–80 | `digital`: it leaps into the monitor (screen plane crossed at 63.2): pixel art, voxels from 69, neon wireframe made of code from 74.5 | 60-digital.js DIGITAL |
| 80–90 | `burst`: it smashes out through the glass as a storm of glowing particles, which pull together into the real horse on the beach. t=90 must equal t=0 | 60-digital.js DIGITAL |
| all | path, director (seam transitions, bloom, grade), audio, player | 05, 70, 80, 95 MOTION |
| all | the horse | 10-horse.js HORSE |

## Hard rules
1. **Everything is a pure function of t.** No state carried between frames, no Math.random, no Date. Frames are rendered out of order, in parallel, and several times per frame for motion blur. Particles = closed-form from a birth time.
2. **The stride is the clock's.** Use `ctx.pose` / `ctx.phase` / `ctx.dist`. Never restart or offset the phase. Stylised stepping (e.g. pose on twos: quantise t to 1/12 s) is fine. Ground scrolls by `ctx.dist`, or the horse moves by `RUN.deskX(t)`; planted hooves must not slide.
3. World: metres, y up, horse faces +x, root at origin, hooves plant at y=0, +z is its right side and the side the cameras look from. Scale is 1 everywhere, including the desk (1 unit = 1 horse-metre, so desk objects are giants).
4. Scenes: `RUN.scenes.id = {init(kit), render(ctx, T, opts)}` draw **linear HDR** into T (rgba16f + depth, size ctx.w×ctx.h). Set `ctx.out.tonemap=0` when your colours are already final linear 0..1 (2D/digital looks), otherwise the director applies ACES. Do not add your own final tonemap, grain or vignette.
   Styles: `RUN.styles.id = {init, render(ctx, T, opts)}` draw a finished side-view picture (linear 0..1) of the running horse and its world into T at any size and aspect, framed with `kit.sideCam(ctx, T.w/T.h)`. They get used as page and screen textures and also full frame.
5. Prefix every program/target name with your module (`beach.water`). Use a constant target size per name in a frame. Restore nothing, assume nothing: call `kit.state(...)` and `kit.bind(...)` yourself.
6. Horse API (frozen): `ctx.pose`, `Horse.draw(kit, P, pose, 'all'|'body'|'hair')`, chunk `<horse>` with `horseSkin(P,N)`; attributes `aPos` (bind pose, sticks to skin), `aReg` = (region id, u, v, baked ao). Regions: 0 coat, 1 mane+forelock, 2 tail, 3 hoof, 4 eye, 5 nostril/lips, 6 inner ear. For hair u = strand random, v = 0 root..1 tip. `pose.joints[name]`, `pose.hooves[{name,pos,contact,since}]` (since = strides since it landed), `Horse.FALLS`, `Horse.mesh` CPU arrays, `Horse.skin(pose,i)`. The stand-in horse is crude; the real one replaces it with the same API and up to ~150k triangles, so never hard-code vertex counts.
7. Budget: your scene ≤ 9 ms per frame at 1920×1080 on this RTX 3090, ≤ 4 s total shader compile for your file (D3D11 compiles long unrolled loops slowly, keep raymarch loops tight and use textures).
8. No text or logos of real brands. No nudity or gore. Original designs, no imitation of a specific living artist or existing character.

## Working together
- Edit only YOUR file, in `wip/`. Look at it: `node tools/shot.mjs --wip 20-beach.js --out shots/real1.png --t 0,3,6 --cols 3 --w 640 --h 360` then Read the PNG. `--style ink` shows a 2D style alone. `--sub 8` gives the real motion blur and AA. `--eval` runs JS in the page. Judge at 1280×720 single frames before you call it good; use small sheets for motion.
- Release: `node tools/publish.mjs 20-beach.js "what changed"`. Published versions of everyone's work are what others see. Never leave a broken file in `src/`. Never edit `src/` directly, `00-core.js`, `90-main.js` or `tools/` (CRITIC owns tools/render.mjs).
- Board: append notes for a teammate to `board/to-NAME.md` (HORSE, REAL, PAPER, DRAWN, CRAFT, DIGITAL, MOTION, CRITIC, LEAD). Read your own inbox after each publish and before you finish; act on it.
- Two helpers, HELP1 and HELP2, are on standby. Hand them a self-contained job by appending to `board/help.md`: `### OPEN <title>` then file, what to do, how to check it. Use them when you have a separable piece (a prop, a background, an effect in its own file `NN-name.js`) or a bug you are stuck on. They mark it `TAKEN`/`DONE`.
- Speed matters. Publish a first real version within about 10 minutes, then improve in the order of what a viewer notices most. Aim to be done around 35 minutes after the time in `board/start`. When done: publish, check your inbox, `touch board/done-NAME`, and reply with a few lines: what is in, what is weak.
- Do not start subagents. Do not open a browser on the user's screen; tools/ runs headless.
