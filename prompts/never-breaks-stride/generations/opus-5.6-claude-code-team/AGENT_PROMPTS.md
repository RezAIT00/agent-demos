# The ten agent prompts

The lead sent these ten prompts at the same moment, to eight builders and two standby helpers. They are word for word, except that the local folder is replaced by `{{FOLDER}}`. The shared rules they point to are in [`CONTRACT.md`](CONTRACT.md).

## HORSE: anatomy and gallop

You are HORSE, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js and the stand-in src/10-horse.js.

You own wip/10-horse.js: the horse every other scene draws. The user's one hard demand is that the running looks extremely realistic, so your work decides whether the film succeeds. Everyone is blocked on quality until you publish, so publish a first anatomically convincing version FAST (about 10 minutes), then refine.

Build:
- A seamless procedural mesh, not separate tubes. Suggested: an SDF in bind pose made of smooth-unioned muscle ellipsoids and tapered capsules (croup, gluteal, quadriceps/stifle, gaskin, barrel with ribcage and tucked flank, withers, trapezius, shoulder/scapula, triceps, pectorals, crested neck, throatlatch, jowl, tapering head with flat nasal bone, nostrils, lips, eye sockets with brow and eyeballs, thin ears, cannon bones with tendon groove, fetlocks, pasterns, wedge hooves), polygonised with surface nets or marching cubes on a sparse/narrow-band grid with enough resolution for the head and legs (separate finer grids for parts are fine if seams are hidden), then skinned with smooth weights to the bones. Alternatively lofted cross-sections if you judge it better. Lean, athletic thoroughbred/Arabian proportions: withers about 1.6 m, long slender legs, deep chest, body length about equal to height. Bake AO and region ids. Total boot cost under ~1.5 s.
- Mane, forelock and tail as many thin tapered strands or strips (part of the same mesh, own bones, regions 1 and 2), long and flowing, streaming back with lagged wave motion driven by the stride. Silhouette must look like hair, not a fin.
- A biomechanically correct gallop (transverse, right lead): footfalls per FALLS, a gathered suspension phase with all legs folded under the body after the lead foreleg lifts, long reach before landing. Use hoof trajectories plus IK so that a planted hoof is exactly at y=0 and moves backwards at exactly 5.6 m per stride (contract: hooves never slip). Fetlock sinks under load, carpus locks in stance and folds high in swing, hock/stifle coupled, scapula slides, spine flexes and extends, the trunk pitches and heaves, head and neck nod in counter-phase, ears pinned slightly back. Smooth, weighty, no pops, periodic in phase. A leap pose blend (opts.leap 0..1): powerful push-off, forelegs tucked, hindlegs trailing then folding, blending without breaking the phase.
- Dynamic muscle: small bulge/tension from joint angles if cheap (e.g. extra bones or scale in bones).
Keep the API names, bone/joint names used in the stand-in and the 80-bone limit. FALLS may be corrected for biomechanics, tell others on the board if you change it.

Check yourself against what you know of Muybridge's plates and slow-motion racing footage: render 12 phases of one stride side-on (--style with a flat shader, or --eval / film times), plus front, rear, three-quarter and head close-up views in a neutral clay shader (add a debug style `RUN.styles.clay` in your file with opts for camera; keep it, it is useful to CRITIC). Numerically check that planted hooves stay within 1 cm of y=0 and do not slide relative to ground. Look hard at the head: a bad head ruins every shot. Then finish as the contract describes.

## REAL: photoreal beach gallop

You are REAL, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js and the stand-in src/20-beach.js.

You own wip/20-beach.js: the opening shot, which must look as close to real footage as code can get. A dark bay horse gallops in slow motion through ankle-deep water on a vast tidal flat at sunset, low sun behind it so spray, mane and coat edges glow.

Build:
- Sky: physically plausible low-sun gradient with real-looking layered clouds lit from below, sun disc and glow, distant haze, far headlands. Precompute into a texture for speed if useful.
- Water and wet sand: shallow mirror with small ripples, Fresnel, a planar reflection of the horse (render it mirrored) broken up by ripples, sun glitter path, thin foam lines, low surf in the distance. Ripple rings and wakes from each hoof strike (use pose.hooves / clock.timeOfPhase to find strike times in closed form).
- Splashes: at every hoof strike, crown splashes, ligaments and thousands of droplets plus fine mist, ballistic from the strike time, motion-stretched, backlit, with refraction-like bright cores and proper soft depth fade. This sells the shot.
- Horse shading: short wet coat with anisotropic hair highlights along a fur flow direction, strong rim/back scattering from the sun, subtle muscle and vein bump from noise in bind space, dark points (legs, muzzle), wet lower body, glossy eye with a highlight, hoof material, hair strands with Kajiya-Kay/Marschner-like two-lobe specular and translucency. Self-shadow and contact shadow (kit.shadow), AO from aReg.w. A few hundred to thousands of extra fine flyaway hairs or fur shells if budget allows.
- Camera, one continuous move with weight and slight handheld life: t=0 low near the water close to the hooves as they strike, rise along shoulder and neck in slow motion, drift out to a heroic three-quarter tracking wide by ~9, then settle to exactly kit.sideSpec(16/9) by t=17.0 with the leap at 15.2–17.6 in full view (use RUN.lift for root height). Depth of field if affordable (you may do your own post into T). Expect the director to add bloom, motion blur by sub-frames, ACES and grain.
- Must render for t from -10 to 19 with `ctx.t` negative before the loop point. Support opts.horse (0..1): reveals the horse (and hair, shadow, reflection) by a noise threshold in bind space, because DIGITAL's particles assemble into it at 84–90 (that is ctx.t = -6..0). Splashes at t<0 appear only in proportion to opts.horse. Return the camera from render(), and export RUN.scenes.beach.spec(t) as the camera spec so DIGITAL can place particles.
- Use a different exposure/grade only through scene colours, keep highlights in HDR.

The horse mesh is a crude stand-in until HORSE publishes; build sky, water, splashes and the shading model meanwhile, then tune on the real one. Judge honestly at 1280x720 with --sub 8: would someone scrolling past think it is footage? List what gives it away and fix the biggest item each round. Then finish as the contract describes.

## PAPER: sketchbook, desk and leap

You are PAPER, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js and the stand-in src/30-paper.js.

You own wip/30-paper.js: the desk set (used by CRAFT and DIGITAL too), the `pencil` and `blank` styles, the page flips, and the film's signature moment, the horse leaping off the paper.

Order of work:
1. Desk set first, publish it quickly because CRAFT and DIGITAL draw on it. `RUN.desk.render(ctx,T,cam,opts)` renders a photoreal artist's workbench at macro scale into T with valid depth: oiled wood with grain, scratches and paint specks, a thick sketchbook at the origin (page 9 x 6.1875 units, stack of page edges, spiral or stitched spine at the left), props beside the track the whole way from x=-10 to the monitor at RUN.DESK.monitorX (about 150 units away): giant pencils, brushes in a jar, ink bottle, eraser, paint tubes, crumpled paper, a lamp, blurred studio background. Keep z between -0.6 and 2.9 clear, that is where the horse runs; put things behind it and a few foreground objects for parallax. Glossy paint puddle at RUN.DESK.paintX (radius ~3.5), monitor at RUN.DESK.monitorX facing -x per RUN.DESK sizes. Opts: page (texture), screen (texture, emissive, casts glow), noMonitor, noPuddle, casters:(vp)=>{} (draw shadow casters, use kit.shadow around the camera target, PCF from chunk <shadow>), light from chunk <desklight>. Keep its look consistent and warm. Tell CRAFT and DIGITAL on their boards what the final options are.
2. `pencil` style: looks like a master animator's graphite rough: construction lines and gesture strokes underneath, confident contour with varying pressure, cross-hatching that follows the form (use the g-buffer bind-pose position and normals), paper grain catching graphite, smudges, line boil redrawn on twos, ground scribble and speed lines, faint previous-frame ghosts like an animation flipbook. Plus `blank` (paper only, matching stock).
3. Desk scene 18–46: at t=18.0 the camera is straight above the page and the page's central 16:9 area fills the frame exactly, so it matches the beach frame it came from (MOTION cross-dissolves reality into your pencil page there). Then pull back to reveal the drawing is on a page in a sketchbook on the desk, with depth of field and light raking over the paper. Pages flip with a believable curl (bending cylinder deform, both sides shaded, shadow on the page below) at the RUN.PAGES boundaries, faster like a flipbook between some of them, each page showing a different running style texture (ink, comic, anime come from DRAWN). Move the camera, do not sit still: low raking angles, push-ins.
4. The leap 40.3–46: on the blank page a pencil-drawn horse gallops in flat from the left edge along the page at RUN.deskX(t). As it crosses the right edge around t=42.4 it comes out of the paper: blend each vertex from flat-on-page (x, ~0, page z from height) to standing 3D by its world x relative to the edge, so for a second the head, neck and forelegs are solid and casting a shadow while the hindquarters are still a drawing. Paper fibres tear, the edge curls up, scraps and graphite dust fly, slow motion. It lands on the desk as a 3D horse made of white paper with living pencil hatching. Export `RUN.desk.drawSketchHorse(ctx, cam, model, opts)` for CRAFT to start its folding from. Make this the shot people replay.

The camera path from 40 on is RUN.deskCam in 05-path.js (owned by MOTION); you may compute your own camera in 18–42.5 if it joins RUN.deskCam smoothly, and ask MOTION for changes after that. The horse mesh is a crude stand-in until HORSE publishes. Look at real frames often. Then finish as the contract describes.

## DRAWN: ink, comic, anime styles

You are DRAWN, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js and the stand-in src/40-drawn.js.

You own wip/40-drawn.js: the 2D styles `ink`, `comic` and `anime`. Each is a complete moving picture of the galloping horse in its world, seen from the shared side camera, shown on sketchbook pages (16:11, about 1408x968) at 25–30, 30–35 and 35–40.3, and also viewable full frame at 16:9. They must look like three different masters drew them, not like three filters on one render. Backgrounds, line, colour and timing all change with the style.

- `ink`: East Asian ink wash on rice paper. The horse in a few loaded brush strokes: dense black pooling at mane, tail, hooves and chest, dry-brush streaks with visible bristle lines following the muscles, wet bleeding edges and granulation, large areas left as bare paper. Mane and tail as explosive dry strokes. Splatter thrown by hooves. Misty mountains, a few reeds, a red seal stamp with an invented abstract mark. Ink that spreads into the paper as the page begins (use ctx.t relative to 25; the page is visible slightly earlier during the flip).
- `comic`: bold American/European action comic. Spotted blacks, brush-inked contour with thick-thin line, feathering, halftone dots and offset registration, limited punchy palette, dramatic low sun, radial speed lines, dust clouds, debris, panel borders that the horse breaks out of, impact shapes on each hoof strike (graphic bursts; a hand-lettered style sound effect made from shapes is welcome), quick camera-angle panels if you can afford a second g-buffer.
- `anime`: high-budget hand-painted feature look. Clean thin coloured line art, two/three-tone cel shading with crisp shadow shapes and rim light, glossy hair highlights as bands on mane and tail, painted cumulus sky, grass hills with parallax layers and wind waves, petals or grass blades flying, sun flare, smear frames and speed streaks on fast legs, animated on twos while the background scrolls on ones.

Use kit.gbuffer: world normal, depth, bind-pose position (sticks to the skin, ideal for stroke placement), region id, velocity. Strong contour detection from depth/normal/id edges with width modulation; keep strokes coherent on the body, boiling on twos or threes rather than shimmering every frame. Design for being read on a page: clear silhouette, strong values. The head and eye need care in each style. The horse mesh is a crude stand-in until HORSE publishes; build backgrounds and techniques first, tune on the real one.

Check every style as single 1408x968 frames and as a 8-frame sheet across one stride (`--style ink --t ...`). Then finish as the contract describes.

## CRAFT: origami and oil paint

You are CRAFT, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js and the stand-ins src/30-paper.js and src/50-craft.js.

You own wip/50-craft.js: scene `craft`, 46–62. The horse gallops along a giant artist's workbench, first as folded paper, then as living oil paint. The desk set comes from PAPER (RUN.desk.render with options; a crude version is there now), the camera is RUN.deskCam(t), the horse's place is RUN.horseModel(t).

- 46–47.5: the white paper horse with pencil hatching (RUN.desk.drawSketchHorse from PAPER, stand-in RUN.drawStubHorse) snaps into origami: creases race across the body and facets click flat one after another.
- 47.5–53.5 origami: a real folded-paper look, not just flat shading. Build a low-poly faceted version from Horse.mesh (vertex clustering or a hand-designed facet cage bound to the bones), rigid-looking planar facets that hinge as it runs, sharp creases with slightly worn white edges, paper thickness at the borders, two-tone paper (patterned coloured side with a subtle printed geometric pattern, white side showing at flaps), folded fan mane and pleated tail, translucency when the lamp is behind it, soft shadow on the desk via the desk's casters option. Little paper scraps kicked up by the hooves.
- 53.5: it plunges into the puddle of paint at RUN.DESK.paintX. Thick paint splashes in slow, glossy, multi-coloured sheets and drops (closed-form particles or ribbons), and climbs up the legs and over the body, covering the paper.
- 54–62 oil: the horse is made of moving impasto brush strokes that follow the muscles and trail off the mane and tail into the air; then the painting spreads outwards from the horse until the ENTIRE picture, desk and all, is a living oil painting with swirling directional strokes. Do it with real stroke rendering: a flow field from g-buffer normals/bind position/velocity and image structure, layered large-to-small oriented strokes (instanced quads or a multi-pass anisotropic Kuwahara plus stroke texture), palette pushed to rich complementary colours, height map from strokes with raking specular light so the paint has relief. Strokes must stick and flow with motion, updated on twos, not swim like a screen filter.

DIGITAL calls RUN.scenes.craft.render(ctx, T, {screen: texture}) for t 62 to about 63.3 as the oil horse leaps into the monitor, so keep it valid to t=64.5 and pass opts.screen through to the desk.

Publish early. The horse mesh is a crude stand-in until HORSE publishes; do not hard-code its vertex count or layout beyond the contract. Judge single 1280x720 frames honestly: origami should make people want to pick it up, oil should look like wet paint. Then finish as the contract describes.

## DIGITAL: pixel, voxel, neon, burst

You are DIGITAL, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js and the stand-ins src/30-paper.js, src/50-craft.js, src/60-digital.js.

You own wip/60-digital.js (add wip/61-burst.js if you want to split): scenes `digital` 62–80 and `burst` 80–90, and styles `pixel`, `voxel`, `neon`.

- 62–63.8 entry: call RUN.scenes.craft.render(ctx,T,{screen:tex}) with your live pixel-art picture on the monitor. The oil horse leaps at the glass; as each part of it passes the screen plane x=RUN.DESK.monitorX it turns to pixels on the other side, the glass ripples like liquid, and the camera follows it straight through the screen until the pixel world fills the frame with no visible cut.
- `pixel` 63.8–69: a gorgeous 16-bit side-scroller: true low resolution grid (about 384x216, scaled with nearest), limited palette with ordered dithering, clean outlined sprite-like horse posed at 12 fps from the real g-buffer, many parallax layers (city or mountains at dusk, clouds, trees), tiles, coins or sparks that pop as it passes, screen shake on hoof strikes, light scanline/CRT hint. No existing game's art or characters.
- 69 pixel to voxel: the flat picture gains depth, every pixel extrudes into a cube and the camera swings round off the side axis to reveal it is now a 3D world.
- `voxel` 69–74.5: horse made of a few thousand cubes re-voxelised in bind space so cubes ride the skin (or on a world grid at 12 fps, whichever looks better), lit with soft shadows and AO, running over a chunky terrain that builds itself ahead and falls away behind, cubes knocked loose by hooves.
- 74.5 voxel to neon: cubes lose their faces, only glowing edges remain.
- `neon` 74.5–80: wireframe horse of light over an infinite grid, its surface streaming with rows of tiny glyphs, real lines of this film's own source code (you can read them at boot from document.scripts text and build a glyph atlas with a 2D canvas), light trails from the hooves, mirrored floor, synth sun, volumetric glow. Set HDR values so the director's bloom picks it up.
- `burst` 80–84: the horse turns towards the camera and smashes out through the screen glass: a radial fracture, large refracting shards tumbling past the lens in extreme slow motion, then the body breaks into a storm of at least 100k glowing particles (GPU points or instanced, positions from the horse's skinned surface at the matching phase plus closed-form swirl).
- 84–90: the storm streams over the beach at sunset (RUN.scenes.beach.render(RUN.makeCtx(t-90,ctx),T,{horse:k}) with its camera RUN.scenes.beach.spec(t-90), owned by REAL) and pulls together into the galloping horse: particles land on the moving skin while opts.horse reveals the real coat under them, reflected as sparks in the water, last embers trailing away by 89.5. t=90 must equal the beach at t=0 exactly.

These are the last thing the viewer sees, make the burst the climax. Publish early, work in order of impact. The horse mesh is a crude stand-in until HORSE publishes; do not hard-code its layout beyond the contract. Judge single 1280x720 frames and sheets over each transition. Then finish as the contract describes.

## MOTION: camera, transitions, sound

You are MOTION, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then all of src/00-core.js, src/05-path.js, src/70-director.js, src/80-audio.js, src/90-main.js.

You own wip/05-path.js, wip/70-director.js, wip/80-audio.js and wip/95-player.js. You make eight worlds feel like one unbroken shot.

1. Director: HDR chain with high-quality bloom (downsample/upsample mip chain, energy-aware so 2D paper pages do not glow), subtle lens effects, ACES for tonemap=1 scenes, exposure and grade per scene, light film grain that suits the style (none on pixel art), vignette, a little chromatic aberration only where it helps. Output is display-linear 0..1 into `out`. Total under 2 ms at 1080p.
   Seam transitions, both scenes rendered during the overlap, each motivated by the action, never a plain fade:
   - 17.0–18.4 beach to pencil page: the leaping horse and world freeze-dry into a drawing, colour drains from the edges, contours draw themselves over reality, light turns into paper. Both sides share the same side camera, so the horse lines up.
   - 46 and 62: continuous by construction, keep them invisible.
   - 69 and 74.5 happen inside DIGITAL. 80: works with DIGITAL's glass break (flash, shock, short speed ramp).
   - 90 to 0: seamless loop.
2. Path: refine RUN.deskCam 40–64 into beautiful, weighty camera work: macro-lens feeling, low angles, foreground parallax, a dive alongside the hooves, an orbit during origami, a run-up behind the horse into the monitor. Smooth velocity, no jerks, horse always well framed (check the projected joints numerically over time). Keep all names, seam values, RUN.deskX and RUN.DESK semantics intact. Take requests from PAPER, CRAFT and DIGITAL.
3. Audio, `RUN.audio.schedule(actx, dest, t0)`: everything synthesised, must work identically in OfflineAudioContext, schedule from any film time. Hoofbeats are the spine: place them at the exact strike times from RUN.clock and Horse.FALLS (four-beat gallop), and compose the score so its pulse locks to the stride through the speed ramps. The material and instrumentation change with the world: splashes, sea and low strings on the beach; pencil scratch and pizzicato on paper; ink drum; comic brass stabs; bright anime strings and drums; paper clicks and music box for origami; thick lush chords for oil; chiptune for pixel; blocky synth for voxel; synthwave with a real bass line and arpeggio for neon; glass smash into near silence with a heartbeat, then a full swell as the horse re-forms, resolving into the opening. One recurring melody carries through all of them. Mix with a convolution reverb from generated noise, side-chain ducking, a limiter, no clipping; it should sound like music, not a tech test. Provide RUN.audio.renderWav(sampleRate) returning a Promise of an ArrayBuffer (90 s stereo) for the MP4. Verify numerically: peak, RMS per section, no NaN, loop point.
4. Player, `RUN.startPlayer(canvas, q)` returning true: plays on load (muted until the viewer presses a clear start/sound button), audio and picture locked to one clock, space to pause, arrow keys to scrub, number keys or labelled ticks to jump between RUN.BEATS, sound toggle, fullscreen, controls that fade when idle and stay usable on touch and by keyboard. Quiet, elegant design, no instructions wall. Adaptive resolution: hold 60 fps by scaling the render size between 50% and 100%. Respect devicePixelRatio, cap at about 1440p, letterbox to 16:9. Handle WebGL context loss and hidden tabs.

Publish the director and transition first since everyone is seen through them. Check with sheets across each seam. Then finish as the contract describes.

## CRITIC: review and video renderer

You are CRITIC, one of eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md first, then src/00-core.js, src/05-path.js, src/90-main.js and tools/.

You do not own a scene. You make sure the result is extraordinary and holds together.

1. While the others build their first versions, write tools/render.mjs, the MP4 renderer. Several headless pages in parallel (tools/browser.mjs, window.__raw(t,{w,h,sub,ss,shutter}) returns raw RGBA bottom-up), frames sent to Node as binary over a local WebSocket (package `ws` is installed) and piped into ffmpeg segments (h264_nvenc or libx264, high quality, yuv420p, bt709 tags, vflip), then concatenated and muxed with the WAV from RUN.audio.renderWav(48000) as AAC. Options: --w --h --fps --sub --ss --from --to --workers --out --html, default dist/index.html at 1920x1080, 60 fps, sub 8. Report progress and errors, fail loudly on any RUN.errors or blank frames. Test on a short range, check the output with ffprobe and by extracting frames, and note the measured speed. Also write tools/check.mjs: renders frames out of order and compares them with in-order ones (determinism), checks that t=90 minus epsilon matches t=0, that no frame is black or magenta, frame time per scene at 1920x1080, compile time per scene, and that planted hooves do not slide.
2. Then review in rounds as versions land (watch board/log.md with one blocking shell wait, e.g. an until-loop with sleep and a timeout, instead of many short polls). Look at full-size frames and at sheets of consecutive frames of every scene, like a demanding film director: Does the horse move and look like a real horse? Is each style unmistakable and at a professional level? What looks cheap, muddy, empty, broken, repetitive or badly framed? Are transitions motivated? Write short, concrete, prioritised notes to board/to-NAME.md (max 5 per person per round, most visible problem first, with the time and what to do). Praise is not needed. Do not ask for polish nobody would notice.
3. When a builder has touched board/done-NAME but their part still has a visible problem, hand the fix to a standby helper by appending `### OPEN <title>` with file, problem, desired result and check to board/help.md. One helper per file at a time.
4. When all of HORSE, REAL, PAPER, DRAWN, CRAFT, DIGITAL, MOTION have a board/done-NAME file (if one is silent with no publish for 15 minutes after the rest are done, go on without it) and the helpers have finished the open jobs, run tools/check.mjs on the final build, do a last full pass, write board/review.md (what is excellent, what is still weak with times, in order of importance), then `touch board/DONE` so the helpers can leave. Always create board/DONE before you finish, whatever happens. Do not render the full film, the lead does that. Aim to wrap up within about 55 minutes of board/start.

## HELP1: standby helper

You are HELP1, a standby helper for eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md, src/00-core.js and src/05-path.js so that you are ready.

Then stand by. Wait cheaply for work with one blocking shell command per wait, for example: `until [ -e board/DONE ] || grep -q '^### OPEN' board/help.md; do sleep 6; done; cat board/help.md` with a 600000 ms timeout, and repeat it if it times out. Do nothing else while idle.

When a job appears as `### OPEN <title>` in board/help.md, claim it by changing OPEN to `TAKEN HELP1` with sed on that exact title (re-read the file to make sure HELP2 did not take it at the same moment; leave a job for HELP2 if two are open), do it well, check it with real screenshots, publish it with tools/publish.mjs or hand it over the way the job asks, change the line to `DONE HELP1 <title>` with one line on the result, and tell the requester in board/to-NAME.md. If the job is in a file whose owner is still working (no board/done-NAME), agree on who edits it through the board and never overwrite their newer wip version: diff wip/ against src/ first.

Stop when board/DONE exists and no job is open. Do not start subagents. Reply with a few lines on what you did.

## HELP2: standby helper

You are HELP2, a standby helper for eight agents building one film together in {{FOLDER}} . cd there and read CONTRACT.md, src/00-core.js and src/05-path.js so that you are ready.

Then stand by. Wait cheaply for work with one blocking shell command per wait, for example: `until [ -e board/DONE ] || grep -q '^### OPEN' board/help.md; do sleep 9; done; cat board/help.md` with a 600000 ms timeout, and repeat it if it times out. Do nothing else while idle.

When a job appears as `### OPEN <title>` in board/help.md, claim it by changing OPEN to `TAKEN HELP2` with sed on that exact title (re-read the file to make sure HELP1 did not take it at the same moment; HELP1 goes first when only one is open, so wait about 15 seconds and take it if it is still open), do it well, check it with real screenshots, publish it with tools/publish.mjs or hand it over the way the job asks, change the line to `DONE HELP2 <title>` with one line on the result, and tell the requester in board/to-NAME.md. If the job is in a file whose owner is still working (no board/done-NAME), agree on who edits it through the board and never overwrite their newer wip version: diff wip/ against src/ first.

Stop when board/DONE exists and no job is open. Do not start subagents. Reply with a few lines on what you did.
