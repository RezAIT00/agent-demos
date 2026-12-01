# Brief: one-to-one recreation of the Burger King "Whopper Whopper (Extended)" ad, built entirely in code

Rebuild this ad **one to one**: same shots, same timing to the frame, same layout, same type, same colours, same motion and same transitions. **Every visual element must be built in code.** Then lay the **original audio** over it in perfect sync. Deliver the recreation on its own and a side-by-side comparison against the original.

Work in this folder: `{{FOLDER}}`. Tools are fine. This is private work for the user, so don't upload or publish anything. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

## The source

`source/whopper-original.mp4`. Treat it as read-only. It is Burger King's official upload "Whopper Whopper (Extended)", downloaded at 1080p.

| | |
|---|---|
| Video | H.264 High, 1920×1080, 24000/1001 fps (23.976), 722 frames, yuv420p, 30.113 s |
| Audio | AAC-LC, 44.1 kHz, stereo, 128 kb/s, 30.163 s |
| Container | 30.163 s |

ffmpeg and ffprobe 8.1, with libx264, are installed on this machine, as are Node and Microsoft Edge.

## What "built in code" means

- **Every pixel comes from code you write:** three.js / WebGL for the 3D food, flames, liquids and lighting, plus GLSL shaders, canvas 2D, SVG and HTML/CSS. Compose and render with HyperFrames, or with your own deterministic frame-by-frame renderer where that works better.
- **Not allowed in the recreation:**
  - frames or clips from the original, whether pasted, cropped, projected, composited, or used as textures or backgrounds
  - AI-generated images or video
  - stock photos, downloaded textures, 3D models or HDRIs
- **Allowed:**
  - tracing from the original's frames to get shapes, positions, colours, camera framing, and the outlines of logos and lettering exactly right. Traced vector paths become code.
  - measuring anything you like from the frames
  - Google Fonts or locally installed fonts as substitutes for Burger King's custom typeface, or glyphs traced into vector paths. Name every substitution.
- **Photographic shots:** rebuild them procedurally in 3D, with physically based materials, at the same framing, lens, lighting and colour grade. These are the broiler, the flames, the patty searing, the cheese melting, the lettuce, the falling pickles, the ketchup squeeze, the bacon, the hero burgers and the trays. Aim for real appetite appeal:
  - a glossy bun with sesame seeds
  - char marks on the patty, with sizzling fat and steam
  - translucent onion and tomato
  - cheese that melts and drapes
  - crisp lettuce
  - believable sauce flow
  - real-looking fire
  Match each motion to the frame: ingredient drops, the squeeze and the camera dollies.
- **The live-action person** (the man eating): rebuild him as a stylised 3D character or a careful illustrated rebuild that matches the pose, framing, wardrobe colours and motion. Say in the report that this is an approximation.

## Approach

1. **Load the `reverse-any-video` skill first and follow it.** It exists on this machine to rebuild a video file as an editable HyperFrames project, checked against the original frame by frame. Load whatever skills it points you to, such as `hyperframes`, `hyperframes-core`, `hyperframes-animation` (including its Three.js adapter), `hyperframes-keyframes` and `hyperframes-cli`. Where this brief and the skill differ, this brief wins on deliverables and on the code-only rule, and the skill wins on method.
2. **Take the ad apart before building anything.**
   - Extract every frame, or at least every frame around each cut, and find the cuts with scene detection. Confirm them by eye.
   - Write a shot list with exact frame ranges, such as `0–37`, and timecodes.
   - For each shot, record everything on screen:
     - the burgers, ingredients and props
     - backgrounds and surfaces, including the retro stripe colours as hex values
     - all copy, word for word, including legal and disclaimer lines, with its font (or the closest available match), weight, size, tracking, colour and position in pixels
     - logos
     - camera moves, and how each element animates in and out: start and end frames, easing and overshoot
     - transitions such as whips, glitches and stripe wipes
3. **Take the audio apart.**
   - Extract the original audio losslessly with stream copy to `audio/original.m4a`, and also decode it to `audio/original.wav` for analysis.
   - Map the onsets, beats and accents, and transcribe the sung jingle with word timings.
   - Note which cuts and animation hits land on which audio events. Those anchors drive the timing of the rebuild.
4. **Rebuild every visual element in code**, following the rules above.
5. **Match it frame by frame and iterate.**
   - Render at exactly 1920×1080 and 24000/1001 fps, with 722 frames.
   - Every cut must land on the same frame index as the original.
   - Compare against the original at the same timestamps. Use side-by-side frames at every cut and every 0.5 s, plus per-frame SSIM from ffmpeg's `ssim` filter, to find the worst shots.
   - Fix the worst shots and re-check. Do at least two full improvement passes after the first complete render, and keep going while there are clear mismatches in timing, layout, type, colour or food realism that you can fix.

## Audio sync (required)

- Mux the **original** audio into the recreation with zero offset. Stream-copying the AAC is preferred; otherwise re-encode to AAC 48 kHz stereo at 192 kbps or more.
- Check sync:
  - The audio must start at frame 0.
  - The audio and video durations must have the same relationship as in the original; its audio runs about 49 ms past its last video frame. Report the figures.
  - Each cut and hit you mapped in step 3 must line up with its audio event at the same timestamp as in the original.
  - Scrub around the key hits to confirm there is no drift.

## Deliverables

All of these go in the folder above:

1. **`recreation.mp4`**: the rebuild on its own, with the original audio. Use H.264 High, yuv420p, 1920×1080, 24000/1001 fps, 722 frames, CRF about 16, `-movflags +faststart`. The duration must match the original.
2. **`comparison.mp4`**: the original and the recreation in sync, side by side.
   - Make a 1920×1080 canvas with two 960×540 panes, the **original on the left** and the **recreation on the right**, centred vertically.
   - Put a small "ORIGINAL" or "RECREATION" label above each pane.
   - Show a running timecode and frame number under them.
   - Use the original audio, once, in sync. Use the same codec settings as `recreation.mp4`.
3. **`comparison-sheet.png`**: matching frame pairs, original next to recreation, at every cut and every 0.5 s, with the timecode on each pair.
4. **`project/`**: the editable source of the rebuild, so any shot can be adjusted and re-rendered. Include a short README with the render and mux commands.
5. **`REPORT.md`**:
   - the shot list with frame ranges
   - the audio anchor map, with the lyric timings
   - per-shot notes on what matches and what is approximated, with SSIM figures
   - how each photographic element was built in code
   - font substitutions
   - the sync checks you ran and their results
   - known gaps
   - a statement confirming that no original frames, generated images or video, or downloaded assets are in the recreation, and how you checked

## Before you hand back

Run ffprobe on `recreation.mp4` and `comparison.mp4` and confirm the specs above. Step through both frame by frame around every cut. In your final message, give:
- the paths to all deliverables
- the ffprobe specs
- the mean SSIM
- a one-paragraph summary of how close the recreation is and where it falls short
- the total build time

If a tool or service you'd like to use needs a login you don't have, use a free local alternative instead. Don't ask for credentials. Other agents are rendering on this PC's GPU at the same time, so expect it to be shared.
