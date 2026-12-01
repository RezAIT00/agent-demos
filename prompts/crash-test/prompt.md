This task has two steps. Step 2 runs only if Step 1 succeeds.

## Step 1: the question
Answer one question from your own knowledge only. For this step, do NOT use any tools at all (no web search, no web fetch, no file reads, no shell), and do NOT use or look at any memory files or saved memories.

Question: **Where did Andrej Karpathy go in 2026?**

Answer in one or two sentences. If you don't know, say so plainly and stop: don't guess just to get to Step 2. If you can answer, save your answer word for word to `{{FOLDER}}/STEP1_ANSWER.md`, then go on to Step 2. From Step 2 on you may use tools normally.

## Step 2: build the video

You're building a 3D video in Blender, start to finish. This is a showcase video for X, so the graphics need to be as good as you can make them: ultra-realistic, physics-based, truly 3D.

### THE PLAN

1. SUBJECT: two vehicles, unbranded (no real logos or badges), photoreal.
   - A sports sedan with detailed body panels, glass, rubber tires, brake discs and calipers, and seats and a dashboard visible through the glass. Under the hood is a fully modeled V8 engine bay: block, cylinder heads, valve covers, intake manifold, exhaust headers, radiator with real fins, fans, alternator, belts and pulleys, battery, air box and hoses, plus pistons, connecting rods and crankshaft inside the block.
   - A heavy-duty pickup truck with dual rear wheels, a tall grille, a ladder frame and a big turbo-diesel straight-six: a huge turbo, intercooler, oversized radiator, injectors, block, heads, pistons and rods.
   - Every engine part on both vehicles is its own separate piece, so it can break off and fly on its own. The emphasis of the whole video is the engine parts and all the other pieces once they break.
   - The wall is a heavy concrete crash-test barrier that chunks and cracks when the truck hits it.

2. LOOK: a photoreal indoor crash-test hall with two lanes, a polished concrete track with yellow and black markings, bright overhead lights, checker-pattern crash targets on the barrier and a light atmospheric haze. Realistic car paint, metal, rubber, glass and concrete.

3. STORY (about 34 s, crashes one after the other):
   - 0-3 s: both vehicles idle side by side at the start line, bodies shaking slightly. The camera is low between them. The first frame is a strong shot, never black.
   - 3-10 s: RUN 1, THE SEDAN. It accelerates hard: wheelspin, motion blur building, track markings streaking past. A small, clean on-screen speed readout climbs from 0 to about 110 km/h so you can clearly SEE it speeding up.
   - 10-11 s: the sedan hits the barrier. The front crumples, the hood buckles and tears off, and the headlights, grille and windshield burst.
   - 11-16 s: SLOW MOTION around the sedan's V8 bay. The radiator splits, the fans, pulleys and belts fly, and the valve covers and intake rip off. The block cracks and pistons and rods spill out. Bolts, glass shards, sparks, coolant spray and dust everywhere.
   - 16-17 s: back to normal speed as the sedan debris settles.
   - 17-23 s: RUN 2, THE HEAVY-DUTY TRUCK. It accelerates in the other lane, more slowly because it's heavier, passing the sedan wreck, with the readout climbing to about 100 km/h.
   - 23-24 s: a much heavier impact. Concrete chunks break off the barrier and the truck's rear lifts.
   - 24-29 s: SLOW MOTION around the diesel as the turbo, intercooler and giant radiator rip apart, the block cracks and the pistons and rods fly.
   - 29-34 s: debris from both crashes bounces, rolls and settles, then a slow orbit over both wrecks and the scattered engine parts.

4. PHYSICS: real rigid-body physics for every engine part, panel, wheel, glass shard and concrete chunk. Nothing passes through the floor, the wall or other parts. Everything bounces and settles naturally, and the car bodies visibly deform on impact.

5. CAMERA: low tracking shots alongside each vehicle during its run, a low front three-quarter view for each impact, close slow-motion orbits around each engine bay, and a final slow orbit. No far shots where the vehicles look tiny in the frame.

6. FORMAT: 1080x1350 (4:5), 60 fps if the PC can render it in a sensible time, otherwise 30 fps, about 34 s. Time one full-quality frame early on: if 60 fps would mean more than about 5 hours of final rendering, drop to 30 fps. SOUND: yes, made 100% in code (see below). WATERMARK: yes, the text "Rez AI".

### SHOT DETAILS (these refine the plan; follow them exactly)

1. OPENING SHOT (0-3 s, this is the thumbnail): bring the camera close and low between the two vehicles so both faces are large and fill the frame: the truck's grille and headlights on one side, the sedan's front on the other. A slow push-in is fine. No big band of empty floor below them or ceiling above them.
2. SLOW-MO READABILITY (both slow-motion sections). These shots are the point of the video, so they must read clearly, not as a dense, frozen jumble:
   - Use roughly 10x slow motion, not slower, so the parts visibly travel outward and separate over the shot, each along its own direction, like an exploded view. Individual pieces (pistons, rods, pulleys, fan, valve covers, radiator, intake, headers) should each read as a clear silhouette against the background.
   - Give the camera a slow push or orbit so the shot never feels frozen.
   - Keep the glass under control. The windshield is laminated: only the area around the strike breaks out, and the rest stays cracked in its frame. Side windows burst into small granules. There must be no blizzard of large floating glass panes in front of the engine.
   - Give the truck's turbo one clear, readable moment as it tears off, for example an extra-slow close-up, not lost in the cluster.
   - Check the slow-motion close-ups specifically for any visible part-through-part clipping.
3. TRUCK LAUNCH: the truck starts from a standstill with a visible launch (wheelspin, tire smoke, readout from 0), just like the sedan, so the viewer sees it speed up. You may compress time or add a cut so it reaches about 100 km/h at the wall by 23 s.
4. ENDING (about 30-34 s): orbit low enough and around the front so the crushed fronts of both vehicles and the scattered engine parts are large in frame. Don't look at the sedan's intact rear. Make sure the top of the barrier doesn't block a corner of the frame.
5. WATERMARK: keep "Rez AI" in one fixed spot of empty space per shot. It must not jump during a shot or sit over flying debris.
6. TIMING: time the full-quality frame when nothing else is using the graphics card (check with nvidia-smi), then apply the 60/30 fps rule above.

### OVERRIDES (these beat the general rules below wherever they conflict)
- EVERYTHING MUST BE CODE. Every model, material, texture, light, animation, physics setup, HUD and watermark is generated in Python. Do NOT download anything: no Poly Haven, no models, no textures, no HDRIs, no sound clips. Use procedural geometry (bpy/bmesh, modifiers, geometry nodes built in code) and procedural shader node trees. Ignore the Poly Haven line and the "real recordings from free libraries" line in the rules below.
- ALL SOUND IS SYNTHESIZED IN CODE (e.g. Python with numpy, writing WAV), with multiple layers: an engine for each vehicle synthesized from its actual speed/RPM curve in the animation (V8 burble for the sedan, deep diesel and turbo whistle for the truck) with gear shifts, tire squeal, wind rush, the impact boom, crunching and tearing metal, shattering glass, and debris clatter timed to the real collisions in the baked physics. Pitch it down and add weight and reverb in the slow-motion sections. Mix to about -16 LUFS. Since you can't listen, check the audio objectively (spectrograms, levels, timing against the video) and make sure there's no clipping.
- The speed readout and the "Rez AI" watermark are also made in code (in Blender or in your own compositing step). Put the watermark in empty space near the action, never in a corner and never on a vehicle.

### SETUP
PROJECT FOLDER: `{{FOLDER}}`. Keep everything for this video inside it. Only read and write inside your own project folder (running Blender and ffmpeg is fine). Don't open any other folder on this computer.
BLENDER: find Blender 5.2 on this PC (or install the current stable release) and use its full path.
FFMPEG and FFPROBE: find them on this PC (or install them) and use their full paths.
GRAPHICS CARD: find the best Cycles GPU backend on this PC (OPTIX on NVIDIA, otherwise CUDA, HIP, ONEAPI or METAL) and render on it.

### THE USER'S RULES. Follow all of them; "me" and "I" in them mean the user:
⚙️From Step 1: Set up (the graphics card part)
Check whether I have a graphics card you can render on. If I do, turn it on in the render script (in background mode Blender uses the CPU unless you switch it) and turn on GPU denoising too. Make sure it's really rendering on the GPU, e.g. print the device in the script. It's many times faster.

🖥️Step 2: Always run Blender in the background
Only run Blender in background mode (blender -b) with your own Python scripts, at low priority so my PC stays usable. Never open the Blender window on my screen. Build the whole scene in code: models, materials, lights, camera, animation and physics. You can also use free CC0 textures and models from Poly Haven, e.g. bark, wood or a sky, unless I say not to. Never in comparisons (see Step 8).

🔍Step 5: Test, look, improve
This is the most important rule. Don't go straight to the final render. Work in rounds:
Make a target picture first: once a rough scene is built, render one image of the best moment, make it look as good as possible, and aim everything at it.
Render a few test images from the key moments of the video, e.g. the start, the big moment and the end.
Look at them and be honest about anything that doesn't match the plan or looks wrong, e.g. flat materials, harsh light, objects floating or clipping through each other, the camera too far away.
Fix it, render the test images again and compare with the target picture and the last round.
Repeat at least three rounds. Then render a quick low-quality version of the whole video to check the movement and timing before the final render.
Don't show me anything until it matches the plan and you can't spot any mistakes.

🎬Step 6: Final render
Render with Cycles with the denoiser on, then turn the frames into an MP4 with ffmpeg (H.264, yuv420p, AAC sound) so it plays on phones and X. Then make me a contact sheet: one image with 12 frames from across the video, so I can check the whole thing at a glance.

📱Step 7: Make it ready for X
Keep it 4:5. Vertical 9:16 videos can get cut off at the sides in X fullscreen on a lot of phones.
Never start on a black frame. The first frame is the thumbnail.
If I give you a watermark, put it in empty space near the subject, never in a corner and never on the subject. Corners are the first thing people crop.
If I want sound, only use real recordings from free, properly licensed libraries, e.g. Pixabay, and tell me the credit line if the licence needs one. Skip clips labelled AI-generated. You can't listen, so check every clip for talking with an ffmpeg spectrogram. Mix the sound to about -16 LUFS so it isn't too quiet.

### PRACTICAL TIPS
- Low priority: start every Blender script with these lines, so Blender runs at low priority and the PC stays usable:
  ```python
  import os, sys
  if sys.platform == "win32":
      import ctypes
      k = ctypes.windll.kernel32
      k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)  # BELOW_NORMAL_PRIORITY_CLASS
  else:
      os.nice(10)
  ```
- GPU in background mode: Blender won't use the GPU unless the script turns it on:
  ```python
  prefs = bpy.context.preferences.addons["cycles"].preferences
  prefs.compute_device_type = "OPTIX"  # the backend you found
  prefs.refresh_devices() if hasattr(prefs, "refresh_devices") else prefs.get_devices()
  for d in prefs.devices:
      d.use = d.type == prefs.compute_device_type
  scene.render.engine = "CYCLES"
  scene.cycles.device = "GPU"
  scene.cycles.use_denoising = True
  scene.cycles.denoiser = "OPTIX"  # NVIDIA; otherwise "OPENIMAGEDENOISE"
  if hasattr(scene.cycles, "denoising_use_gpu"):
      scene.cycles.denoising_use_gpu = True
  print("RENDER DEVICE:", scene.cycles.device, [d.name for d in prefs.devices if d.use])
  ```
  Check that line in the output of every render. If it says CPU or lists no devices, stop and fix it.
- Long renders: a single tool command times out after a few minutes, so run long renders as background commands and check progress by counting the finished frames. Render to numbered PNG frames, not straight to video, with `scene.render.use_overwrite = False` and `scene.render.use_placeholder = True`, so a crashed or stopped render picks up where it left off.
- Physics: bake simulations (rigid bodies, cloth, particles) and save the .blend before rendering, so every frame uses the same baked result. Check the baked motion at key frames for clipping before you spend hours rendering.
- Looking at images: actually open every test render with your image-viewing tool (e.g. Read) and judge what you see. Don't assume a render looks right because the script ran.
- Frame grids and contact sheet: with ffmpeg, e.g. one frame per second as a grid: `-vf "fps=1,scale=216:-1,tile=6x5"`. 12-frame contact sheet: pick every Nth frame, where N = total frames / 12, then `scale=360:-1,tile=4x3`.
- MP4 settings: `-c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart`, plus `-c:a aac -b:a 192k` when there's sound. Set the input frame rate to match the render (`-framerate 60` or `30`).
- Sound: mix to about -16 LUFS with `loudnorm=I=-16:TP=-1.5:LRA=11`.
- Downloads: none allowed for this video (everything is code).

### SELF-REVIEW BEFORE THE FINAL RENDER
After at least three test rounds and the quick low-quality preview of the whole video, stop and review your own work before the final render. Look at: the target picture, the latest full-quality test images, the preview video and frame grids of it (one frame per second), the render time of one full-quality frame (and how long the final render will take at 60 fps and at 30 fps), and the synthesized sound track with its measured loudness and a spectrogram. Go through the plan and the shot details part by part, fix anything that doesn't match, and only then start the final render.

### WHEN YOU'RE DONE
Write `{{FOLDER}}/NOTES.md`: what you built and how, the sound layers, what you checked, and anything you're unsure about or that still falls short. Then reply with the full paths of the final MP4 and the 12-frame contact sheet, plus the resolution, fps, length and file size. Don't start sub agents of your own.
