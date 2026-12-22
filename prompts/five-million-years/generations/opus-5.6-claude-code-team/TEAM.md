# TEAM.md: how we build Five Million Years together

Read `PROMPT.md` first: it is the bar. This file is the contract. Three builders work at once in this one folder. The manager (who started you) wrote the plan and checks the work.

| Who | Owns (edit ONLY these) | Job |
|---|---|---|
| **Lead** | `shared/`, `lead/`, `renders/`, `stills/`, `NOTES.md`, final files | timeline, camera, sun and sky, clouds and cloud shadows, **the sea** (swell, breakers, foam, depth colour, glitter), putting it all together, checks, final render, grade, MP4 |
| **Land** | `land/`, `sound/` | the landscape simulation and its maps, the terrain mesh and its materials (lava, rock, soil, sand, reef and lagoon floor), glowing lava flows, waterfalls and their mist; then the soundtrack |
| **Fire & Life** | `life/` | **first the eruption** (ash jets, column, lava fountain, flying bombs, steam, lightning, the light they throw), then forest, palms, grass and fern, birds, and the distant eruption at the end |

Need a change in someone else's file? Append one line to `REQUESTS.md` (`to: who | what | why`) and work around it. Read it every time you finish a round. Keep a short `STATUS.md` in your own folder: what works, what is next, and `READY` on the first line when your part is done.

## Clock

Started 16:42 local time (run `date`).
- **17:10** Lead has `shared/timeline.py` in place. Land and Fire & Life have loadable first versions, however rough, so that nobody waits.
- **17:45** Everything is in one scene and rendered once, at t = 0, 5, 9, 12.5, 17, 22 s. From then on, improve the weakest thing in the *joined* picture.
- **19:15** Land and Fire & Life are `READY` and end their turn with a report. The manager wakes you if there are notes.
- **20:00** Lead's checkpoint 1 (see below).

These are targets for getting things joined early, not a reason to hand in weak work. If a part needs longer to be right, say so in `STATUS.md` and take it. Do the work yourself: **no subagents**.

## Shared conventions

- Metres, Z up, 1 Blender unit = 1 m. Sea level is z = 0, the first vent is at the origin, +Y is north. The land's square is x, y from -4096 to +4096. Peak about 900 m, island about 3.6 km across at its largest, finished reef ring about 5 km across, sea floor falling away to -600 m or deeper at the edge of the square, then open ocean to the horizon.
- `shared/timeline.py` is plain Python with no Blender imports (Lead owns it, everybody imports it): `FPS`, `DURATION = 24.0`, `age(t)` in millions of years, `land_speed(t)`, `sun(t)` (direction, colour, strength), `camera(t)` (position, target, focal length), `wind`, `swell`, and a seed. **Everything takes film time `t` in seconds**, so that any frame can be rendered by itself, in any order, at 30 or 60 fps.
- Each part has `build(scene, quality)` and `update(scene, t, quality)` in `land/land.py`, `life/life.py`, `lead/sea.py`, `lead/sky.py`. `quality` is `draft`, `preview` or `final`. Put your objects in a collection with your own name. No part may set render settings, the world, the camera or another part's objects. A missing or crashing part must not stop the others: Lead's `lead/shot.py --t 12.5 --quality preview --parts land,life,sea,sky --scale 50` loads what is there, renders one still and prints how long each part took.
- **Land's maps** are the common truth: `land/maps/`, about 10 keys per second of film, 2048×2048, smoothly interpolated between keys. Layers: `height` (m), `lava` (glow 0–1), `age` (0 fresh black to 1 weathered red), `soil` (how much can grow, 0–1), `forest`, `grass`, `flow` (river discharge), `sand`, `reef` (living coral). `land/api.py` (numpy only) offers `sample(layer, x, y, t)`. Trees stand on `sample("height", …)` plus exactly the displacement that `land/land.py` adds, through one shared function, so nothing floats. Sea colour and surf read the same height. **Put a rough set of maps up in the first 20 minutes, with the final names and format**, and replace it with better ones as the simulation improves.
- Valleys, trees and reef are the same things from beginning to end. A tree has a fixed place and seed and only grows, sways or dies. Nothing may be re-scattered from one frame to the next.

## One machine, shared

Intel Core Ultra 9 (24 threads), 64 GB RAM with about 38 GB free, one RTX 5090 (32 GB, OPTIX). **Another film is rendering on this PC at the same time.**
- Run every Blender job with `python shared/run_blender.py --who <you> -- <script.py> [args]`. It keeps one GPU job at a time for the team and runs at low priority. Keep a test render under about 2 minutes, so that the others get their turn. `--cpu` skips the queue, only for work that never touches the graphics card.
- Never open the Blender window, never use a Blender connected through MCP tools, and never use paid or AI generators for models, pictures, video or sound. Never kill processes by name, and only stop ones you started.
- Keep each process under about 14 GB of RAM and the scene under about 20 GB of video memory.
- **Disk: 72 GB is all that is left.** The whole project stays under 30 GB: Land's maps 8, eruption volumes 8, final frames 8, everything else 6. Delete your own old versions as you go. Never delete anything you didn't make.
- Python 3.14 with numpy and scipy is installed. If you need numba, taichi, cupy or torch, make a virtual environment in your own folder (with an older Python through `uv` if necessary).
- Paths contain a space (`Blender Videos`): quote them.
- ffmpeg and ffprobe are on PATH.

## Hard parts, and where to be careful

- **Render time decides the frame rate.** Aim for 10 s a frame or less at final quality, everything included. Loading the scene, updating millions of instances and rebuilding their structure can cost more than the rendering itself, so measure both. Keep the scene in memory between frames (`use_persistent_data`), render long runs in one process, and split the picture into layers only if it really saves time.
- **Volumes** are the most expensive thing in the film. Simulate or build them once, save them as VDB, crop them tightly, and check noise and flicker in motion, not only in stills.
- **Denoiser flicker** on forest and foam ruins a film that looks fine as stills. Check 1-second runs of consecutive frames in every section, at final settings, before the checkpoint.
- **Terrain between keys** must move smoothly. Fine rock detail has to stick to the ground and not swim as the land rises and falls.
- **The rim of the simulated square** must never show against the open sea.
- **Repeating patterns** in water, forest and rock are obvious from the air. Look for them.

## THE USER'S RULES. Follow all of them; "me" and "I" in them mean the user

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

## Practical tips


- **Low priority:** start every Blender script with these lines, so Blender runs at low priority and the PC stays usable:
  ```python
  import os, sys
  if sys.platform == "win32":
      import ctypes
      k = ctypes.windll.kernel32
      k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)  # BELOW_NORMAL_PRIORITY_CLASS
  else:
      os.nice(10)
  ```
- **GPU in background mode:** Blender won't use the GPU unless the script turns it on:
  ```python
  prefs = bpy.context.preferences.addons["cycles"].preferences
  prefs.compute_device_type = "OPTIX"  # the backend named in the brief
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
- **Long renders:** a single tool command times out after a few minutes, so run long renders as background commands and check progress by counting the finished frames. Render to numbered PNG frames, not straight to video, with `scene.render.use_overwrite = False` and `scene.render.use_placeholder = True`, so a crashed or stopped render picks up where it left off.
- **Physics:** bake simulations (rigid bodies, cloth, particles) and save the `.blend` before rendering, so every frame uses the same baked result. Check the baked motion at key frames for clipping before you spend hours rendering.
- **Looking at images:** actually open every test render with your image-viewing tool (e.g. Read) and judge what you see. Don't assume a render looks right because the script ran.
- **Frame grids and contact sheet:** with ffmpeg, e.g. one frame per second as a grid: `-vf "fps=1,scale=216:-1,tile=6x5"`. 12-frame contact sheet: pick every Nth frame, where N = total frames / 12, then `scale=360:-1,tile=4x3`.
- **MP4 settings:** `-c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart`, plus `-c:a aac -b:a 192k` when there's sound. Set the input frame rate to match the render (`-framerate 60` or `30`).
- **Sound:** mix to about -16 LUFS with `loudnorm=I=-16:TP=-1.5:LRA=11`. To check a clip for talking, make a spectrogram with `showspectrumpic` and look for speech: stacked, wavy harmonic bands between roughly 100 and 4000 Hz in a syllable rhythm.
- **Downloads** (Poly Haven assets, sound clips): put them in their own subfolder of the project folder, e.g. `downloads/`, separate from your scripts.

(For this film "gentle, even studio light" does not apply. There is no watermark. Sound is wanted.)

## Checkpoints (Lead only; Land and Fire & Life just report when READY)

Stop and report to the manager by ending your turn, twice:
1. After at least three test rounds and a quick low-quality preview of the whole film, **before the final render**. Report: the target picture, the latest test images, the preview video and frame grids of it (one frame per second), what was fixed in each round, the render time of one full-quality frame in each section, and how long the final render will take at 60 and at 30 fps. The manager replies with notes or "go".
2. When the final MP4 and the 12-frame contact sheet are done. Report: paths, resolution, fps, length, size, sound and credit lines, and anything you're unsure about.

Give every path in full. Be honest about weak spots: the manager looks at everything anyway.
