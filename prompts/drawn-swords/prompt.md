Work through this task to the finished video in this turn. Don't stop to ask questions; make your own calls and note them in NOTES.md.

# Drawn Swords: a 60-second anime sword duel that keeps changing animation styles, made entirely in code

Output folder: `{{FOLDER}}` (create it; write only inside it).

## Goal

Make the most fantastic 60-second anime sword fight you can imagine, in **full 3D**: a real three-dimensional world, real 3D fighters, and a camera that flies through the fight. Two original swordfighters duel on a ridge above a sea of clouds. Every time their blades clash, or one of them opens their eyes, **the animation style itself changes**: from a warm hand-painted feature film to slick modern TV anime, black-and-white ink manga, a bouncy Western cartoon, a deadpan doodle that snaps into hyper-detailed seriousness, and an Edo woodblock print. Then it changes back again.

Three things matter most, in this order:
1. **The impacts.** Every clash must feel insanely heavy, so a viewer flinches, rewinds and sends it to a friend.
2. **The eyes.** People love eyes. Every eye-opening is a showpiece: the most beautiful, detailed and dramatic eyes you can draw, timed to the frame.
3. **The style switches.** Each change of style must be a surprise, a clean idea and a joke or a thrill, never a cheap filter.

## The styles

Six styles, each its own complete way of rendering the same 3D world: line quality, colour, shading, materials, lighting, effects, eyes, motion and timing. Each is drawn from a tradition; never copy a particular work, character, design or shot.

1. **Painted pastoral.** The warm, hand-painted feature-film tradition (think Studio Ghibli):
   - gouache-like painted backgrounds full of detail, soft clouds with weight, and wind moving through grass and leaves
   - gentle, natural animation with weight, clean thin lines and soft two-tone shading
   - eyes that are simple but alive
2. **Modern sakuga.** The look of a big-budget modern TV anime fight:
   - crisp lines, 2–3 tone cel shading, rim light, gradient and glow on effects, glossy highlights and sparks
   - smear frames, speed lines, wild perspective, and eyes with layered irises and many highlights
3. **Ink manga.** Black and white only, like a printed manga page brought to life:
   - brush-ink lines with pressure, screentone dots, hatching and paper grain
   - speed lines and focus lines, and spiky, glinting eyes with the highlight cut out of the black
4. **Bouncy cartoon.** The Western TV cartoon tradition:
   - thick uniform outlines, flat bright colours and rubbery squash and stretch
   - cartoon physics: a character hangs in the air until they notice, and eyes pop out on springs
   - huge, round eyes
5. **Deadpan and serious** (inspired by One Punch Man's two modes):
   - **Deadpan:** a flat, almost scribbled doodle with dot eyes, a line mouth, simple flat colour and lazy timing.
   - **Serious:** the opposite: hyper-detailed, with heavy shadows, gritty cross-hatching, every muscle and fold rendered, and intense, sharp eyes.

   The snap from deadpan to serious, with no in-between, is one of the film's best jokes and best thrills.
6. **Woodblock print.** The Edo ukiyo-e tradition:
   - flat colour blocks with bokashi gradients (in Prussian blue, vermilion and ochre), fine black keylines, visible wood grain and paper fibres
   - stylised clouds and waves, and flattened perspective
   - fighters in the frozen, cross-eyed dramatic pose of kabuki actor prints (the mie)
   - **No writing:** woodblock prints usually carry seals, cartouches and signatures. Leave them all out.

Beyond the six styles there are **impact frames**: inverted, two-tone or silhouette frames, sometimes cracked like glass, which belong to no style and to every style.

**Full 3D, not flat.** The owner saw a first attempt drawn flat and side-on, like a 2D Flash game, and rejected it: "IT NEEDS TO BE WAY MORE 3D."
- **The world** is real 3D, built in three.js and modelled in code:
  - sculpted terrain with real grass blades
  - the stone gate, the tree, rocks and distant mountains
  - a volumetric cloud sea with real depth
- **The fighters** are real 3D characters: modelled, rigged and skinned meshes, with coats, hair, scarf and cord that move in 3D, and swords with real geometry.
- **The camera** is a real 3D camera that is almost never side-on:
  - orbits around a clash, and low angles looking up past a blade
  - over-the-shoulder shots, and thrusts foreshortened straight into the lens
  - cranes up over the cloud sea, dives along a slash, and 360° spins during hit-stop

  Use real perspective, parallax and depth of field, and 3D lighting with shadows, rim light and light shafts.
- **The six styles** are six complete non-photoreal renderers of that 3D world, in the spirit of Arcane, Into the Spider-Verse and Ufotable's 3D-camera fights. Each has its own:
  - shading model and outlines (inverted hull or screen-space edges, with tapering weight)
  - textures, lighting and effects
  - geometry and rig behaviour: squash and stretch in cartoon, simple shapes in deadpan, extra geometry and detail in serious

  Never a post-process filter over a single render.
- **Keep the anime feel.** Characters can be animated on twos while the camera runs on ones. Smears, impact frames and speed lines are 3D or screen-space effects.
- **The style cut** is a real 3D plane through the world. On its far side, the scene is rendered in the next style.

## The law of the styles

Write the rules in TREATMENT.md and keep them all the way through. The audience must always feel the logic, even without being told.

- **The style only ever changes on a clash or an eye-opening.** Never on a cut, never at random, and never on a timer.
- **A clash cuts the frame.**
  - The slash leaves a hairline cut across the whole image, and the far side of the cut is already drawn in the next style.
  - For 4–12 frames, both halves play live in their own styles, with the same fighters, the same moment and the same motion. Then the cut opens and the new style takes over.
- **An eye-opening radiates style.** As a fighter opens their eyes, the new style spreads outward from their iris across the face, the body and then the world, like ink soaking into paper.
- **Style is momentum.** Each fighter has a home style:
  - **A's home** is painted pastoral.
  - **B's home** is deadpan and serious.

  Whoever lands a clash or opens their eyes pulls the world into a style that suits them. Whoever is winning shows in what the world looks like.
- **The fighters notice.** They are on-model in every style and they know the style has changed. Make it pay off at least twice:
  - in the cartoon section, A's blade turns rubbery and bends on contact, and she stares at it
  - B, in deadpan, yawns through a strike that would have killed anyone else
- **Always readable.** Keep screen direction clear: respect the 180° rule within each shot, and cross the line only with a visible camera move. Each keeps their silhouette and their signature colours, or the style's equivalent of them, in every style, so the viewer always knows who is who, even in a blur.
- Stylised violence only: no blood and no gore. Swords cut cloth, hair, stone, trees and clouds, never people.

## The two fighters

Both are original designs of your own, with no existing characters and no lookalikes. Starting points you may refine:

- **A** is a young swordswoman, fast, precise and fierce.
  - Short dark hair tied with a long red cord that whips behind her, amber eyes, a moss-green travelling coat and a slim single-edged blade.
  - Her signature move is a rising cut so fast it leaves a crescent in the air.
- **B** is a tall, lanky swordsman, sleepy and deadpan, carrying his long blade lazily on his shoulder.
  - Half-lidded eyes, a long ponytail and a long faded-indigo scarf.
  - He doesn't seem to try until he does. His signature move is a single, heavy downward cut that splits whatever is below it.
- **Contrast** them in size, speed, temperament and fighting style.
- Draw both in all six styles on a character sheet before animating, and keep them on model.

## The eyes: the second most important part of this brief

Each eye-opening is shot as an extreme close-up, framed across the eyes, and given the full treatment:

- **Timing.** The opening takes 8–14 frames on ones, with anticipation (a tiny squeeze or flutter) and an overshoot as the lids snap wide and settle.
  - The pupil contracts in response to the light, with a small tremor.
  - A breath of silence comes before it.
- **Craft.** As the style allows:
  - the iris in layers: a dark limbal ring, fibres radiating from the pupil, and a gradient of colour
  - a primary highlight and secondary highlights, and a wet tear line catching the light
  - eyelashes that part one by one, and a reflection of the world in the cornea (the opponent, the gate, the sky)
  - a single wind-blown hair crossing the eye, and the eyebrow tensing a frame later
  - built in 3D: an eyeball with a refractive cornea over an iris with real depth, so the highlights and the iris shift as the camera moves
- **Every style has its own eyes.**
  - Painted: soft and alive.
  - Sakuga: glossy and layered, with sparkles.
  - Ink: spiky, glinting and high-contrast.
  - Cartoon: huge, round and springy.
  - Deadpan: two dots. Serious: razor-sharp and shadowed.
  - Woodblock: narrow, elegant and crossed in the mie glare.
- **The five eye-openings** (refine them in TREATMENT.md):
  - **E1, the hook (frame 0).** Frame 0 is a striking image on its own, because X uses it as the thumbnail: A's closed eye in extreme close-up, with a hairline slash already running across the frame. One side is painted, the other is ink. She opens her eye, and B is reflected in her iris.
  - **E2, he gets serious.** B's dot eyes snap open, with no in-between, into hyper-detailed serious eyes. The whole world goes serious with him.
  - **E3, ink bleed.** In the ink section, a fighter opens their eyes and black ink floods out from the pupil, redrawing the world as a manga page.
  - **E4, the cartoon eye-pop.** A gag: eyes spring out on stalks and snap back.
  - **E5, both together.** Just before the final clash, a split close-up: both fighters open their eyes at once, and each iris reflects the other fighter in a different style.
- **eyes_sheet.png** shows every eye-opening frame by frame. Use it to perfect them.

## Impact: the most important part of this brief

Every clash is built like a punchline. Use all of this, and use it with intent:

- **Anticipation, contact, follow-through.**
  - Each big clash has a wind-up the viewer can read: the coil, the grip tightening, the eyes, sometimes a beat of silence.
  - Then contact: blade on blade, sparks and a bright line of steel.
  - Then the follow-through: the fighters skid back through the grass, coats snap and debris flies.
- **Hit-stop.** At contact, freeze or nearly freeze both fighters for 2–8 frames, scaled to the clash's size, while sparks, shockwaves and the style cut keep moving.
- **Impact frames.** On the biggest clashes, use 1–3 frame impact frames: inverted, two-tone, silhouette or cracked. They must stay within the flash limit.
- **Camera.** Use crash zooms, whip pans, Dutch angles and push-ins. Shake is directional, along the clash's force, with fast decay, never random jitter. Pull way back after a big clash to show what it did.
- **Time.** Ramp speed: slow motion into contact, a hard snap back to full speed, and occasionally a held frame. Put quiet before loud and stillness before violence.
- **Shockwaves.**
  - Radial rings that distort the image behind them, grass flattening in rings, petals and leaves stripped from the tree, and dust walls.
  - On the hero clashes, a slash wave that cuts straight through the cloud sea below, leaving a long canyon in the clouds.
- **Destruction that escalates**, and stays:
  - grass, then the tree's leaves, then a branch, then the stone gate cracked and finally cut in two, then the cloud sea split to the horizon
  - nothing resets between shots
- **The hit list.** Plan it in TREATMENT.md with at least 10 clashes. For each, give its time, its scale from 1 to 10, the style it switches from and to, what breaks, and its sound.
  - The scale only goes up overall.
  - Mark the 3 hero clashes that get the full treatment, and make the final clash the biggest moment in the film by far.
- **Readability at speed.** In flurries, the viewer must still understand who struck whom. Clear staging, colour and screen direction beat chaos.

## The setting

- A high grassy ridge above a sea of clouds, with distant mountain peaks, one old, wind-bent tree, and a weathered stone gate standing alone on the ridge between the fighters.
- Wind in the grass, petals and leaves in the air.
- **Light:** from golden afternoon at the start, through dusk, to the moon rising over the cloud sea at the end.
- Each style redraws the same place its own way, so the viewer always knows where they are.

## Suggested shape (change it if you have something better)

Exactly 60.0 s. Times are targets.

1. **0–4 s, the hook.** E1, in a split frame of painted and ink.
2. **4–10 s, the standoff.** In the painted style: wind, grass, petals, the stone gate between them. B yawns, his sword on his shoulder. One beat of silence.
3. **10–18 s.** The first clash cuts the frame into modern sakuga. A fast exchange follows.
4. **18–26 s.** E2: B gets serious, and the world goes hyper-detailed. Hero clash 1 cuts the cloud sea.
5. **26–33 s.** A clash drives the world into ink manga, with E3's ink bleed and a flurry in black and white.
6. **33–39 s, the gag.** A clash turns everything into the bouncy cartoon: A's rubber sword, E4's eye-pop. A forces her eyes open to snap the world back.
7. **39–46 s.** Hero clash 2 turns the world into a woodblock print: blades locked in a mie pose, wooden clappers, and a great original wave of cloud rising behind them. Dusk.
8. **46–52 s, the climax building.** Every clash now switches style, faster and faster: the frame splits into bands of several styles at once, and then E5.
9. **52–55 s, the final clash.** Hero clash 3, the biggest moment in the film. The whole frame shatters into shards, each shard a different style showing the same instant. Hit-stop, near silence, and the shards fall away to reveal the moon rising.
10. **55–60 s, the ending.** Stillness. A sheathes her sword. B's ponytail, cut clean, slides off and drops into the grass. His face goes back to the dot-eyed deadpan doodle as he touches the back of his head. They bow. Hold on the last frame in the painted style under the moon.

## No text

- No words, letters, numbers or logos anywhere: no titles, credits, captions or speech bubbles.
- No onomatopoeia or sound-effect lettering, even though manga and cartoons love it.
- No seals or signatures on the woodblock prints, and no invented scripts either: at phone size they still read as text.
- The fighters don't speak. Wordless breaths and efforts only.

## Anime craft

- Output 1920×1080 at **24 fps**, exactly **60.0 s (1,440 frames)**.
- Animate the characters on twos (12 drawings per second) the way real anime does. Camera, effects and debris run on ones, and the big clashes and eye-openings go on ones.
- Each style also has its own timing: lazy in deadpan, snappy and elastic in cartoon, and held poses in woodblock.

## Music and sound

- **One original theme, re-orchestrated for each style** and switching on the same frame as the picture, within ±1 frame:
  - **Painted:** strings, woodwinds and piano.
  - **Sakuga:** driving drums, warm overdriven guitar (Karplus-Strong), bass and brass stabs.
  - **Ink:** taiko, a breathy bamboo flute and shamisen-like plucks.
  - **Cartoon:** a bouncy tuba, xylophone and pizzicato.
  - **Deadpan:** a tiny toy-piano version. **Serious:** full orchestra and choir.
  - **Woodblock:** koto and taiko, and the wooden clappers of kabuki marking the mie.
  - **The climax** combines them, and **the ending** returns to the painted version.
  - Use no borrowed melodies.
- **Each clash gets:**
  - a deep thump you feel
  - a short steel ring tuned to the music's key, kept under half a second
  - a body layer of air, cloth or stone, and a debris or wind tail
  - for the big ones, near silence just before contact
- **The mix.** Duck the music hard on every clash. Each clash's transient must land on its contact frame, within ±1 frame. Check this with an audit.
- **The eye-openings** each get their own small sound: a breath, a soft shimmer in key, a held note.
- **No ringing tinnitus tone** after the big clashes, and no harsh metallic screech. Heavy and thrilling, but pleasant.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements. Heavy and pleasant are not opposites: the weight comes from low-mid body and timing, not from harshness.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the music's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks unintentionally.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed. The steel rings in particular are short, tuned and low-passed.
  - The top end stays airy and quiet.
- **A balanced low end.**
  - The bass supports the mix and never booms.
  - Keep sub energy below 60 Hz for the big moments, and high-pass everything else.
  - An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space.**
  - A gentle stereo field and tasteful reverb.
  - Nothing hard-panned for long, and the mix must work in mono.
- **Dynamics.**
  - Quiet moments are quiet and big moments are full.
  - No jump of more than about 8 dB in short-term loudness, except a designed hit.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## Rules

- **Everything is made in code.** No image, video, audio, font or 3D-model files, no generative models, no network requests, and no third-party characters.
- **One self-contained `index.html`** that exposes `window.DURATION` and `window.renderAt(t)`.
  - Each frame must be a deterministic, pure function of t.
  - Render with three.js (core plus `examples/jsm` addons) at an exact pinned version from jsDelivr or unpkg, loaded via an import map. It is the only external dependency. Every model, rig, texture and sound is generated in code. You may use Python with numpy for the score and the offline tools.
- Capture frame-exact with headless Edge or Chrome and pipe the frames to ffmpeg.
- Do all of the work yourself in this session. Don't start subagents, delegate tasks or call other models.
- Keep VRAM use reasonable and never kill processes you didn't start.

## Process and checks

1. **Write TREATMENT.md first:**
   - the law of the styles, and all six styles described in detail
   - both fighters' designs, fighting styles and signature moves
   - the beats with timings, and the five eye-openings
   - the full hit list with scales and style switches
   - the music and sound plan
   - the 3 moments meant to make people rewatch
2. **Render `character_sheet.png`:** both fighters as 3D models in all six styles, plus a 3D turnaround and 3 key poses each in their home style, seen from varied camera angles. Check that they read as the same two people everywhere before animating.
3. **Block the whole film in rough form first, with the sound,** and judge the rhythm of the clashes and switches before polishing. Then build the film.
4. **Render the sheets:**
   - **`impact_sheet.png`:** for each of the 3 hero clashes, the frames from 8 before contact to 16 after.
   - **`eyes_sheet.png`:** every eye-opening, frame by frame.
   - **`style_switch_sheet.png`:** every style switch, frame by frame through the split.
5. **Do at least 3 critique passes.** In each one:
   - render a contact sheet (one frame every 2 s) and all three sheets, render clips of the big moments, and watch them in motion
   - find the 3 weakest clashes and make them hit harder, the weakest eye-opening and make it more beautiful, and the weakest style and make it more convincing
   - be honest: would a stranger flinch, gasp at the eyes and laugh at the switches, or does it look like generic effects and filters?
6. **Before delivery, save these in `checks/`:**
   - **Sync audit:** every clash's audio transient and every style switch's music change is within ±1 frame of its frame. List them, and show that a copy with the audio delayed by 2 frames fails.
   - **Flashes:** at most 3 per second, counting impact frames and any style switch with a big brightness jump. Count them in the frames.
   - **Luma audit:** no unintended brightness pops between frames.
   - **No text:** inspect every contact-sheet frame at full size for anything that reads as writing.
   - **Audio:** about −14 LUFS integrated, true peak ≤ −1 dBTP, no clipping, and the `audio_report/` above.
   - **Decode:** a full decode with `ffmpeg -v error` comes back clean, the frame count is 1,440, and the audio and video durations match.

## Deliver (all in the output folder)

- `index.html`, plus `src/` and `tools/` with your source.
- `drawn-swords.mp4`: H.264 High, CRF 16, yuv420p, +faststart, AAC 320k at 48 kHz stereo.
- `drawn-swords_x.mp4`: a smaller copy for X, around 8 Mbit/s.
- `soundtrack.wav`, `contact_sheet.png`, `thumbnail.png`, `character_sheet.png`, `eyes_sheet.png`, `impact_sheet.png` and `style_switch_sheet.png`.
- `checks/` and `audio_report/`.
- **TREATMENT.md and NOTES.md:**
  - what you built and how it renders
  - the hit list and the eye-openings, with frame numbers
  - every style switch, with frame numbers
  - the checks and their numbers, and the build time
  - your honest list of weak spots

Finish with a short reply giving:
- the file paths, duration, sizes and loudness
- the law of the styles in one line
- the biggest clash and when it lands, and the best eye-opening and when it happens
- the 3 weakest moments
