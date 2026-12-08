# Sprite Cranberry Ad Recreation

[`prompt.md`](prompt.md) asks a coding agent to rebuild a real 30-second animated TV ad **shot for shot, as close to the original as possible, purely in code**. The ad is the 2017 Sprite Cranberry holiday spot, made by Aardman Nathan Love in a clay stop-motion style:
- A kid's mistletoe-carrying drone wrecks a family Christmas party.
- The hero arrives at the door with Sprite Cranberry, and magic transforms the house.
- It ends on the logo.

It asks for:
- **Code only:** three.js geometry and shaders, procedurally generated canvas textures and WebAudio synthesis. No downloaded or generated images, video, 3D models, textures, font files or audio samples. three.js from a CDN at a pinned version is the only dependency.
- **Fidelity:** the same framing, camera moves, timing, colours, lighting and staging in every shot, not a loose "inspired by" piece. The brief gives an 18-shot list with cut times and a cast of 13.
- **The reference as reference only:** the agent looks at the original's frames constantly, but the recreation must never load, sample or trace them.
- **Sound:** an original big-band holiday swing cue that matches the song's tempo, energy and hit points, with synthesized effects in sync. It must not reproduce the melody of the song the ad parodies or fake its lyrics.
- **Checking:** at least three full verification passes comparing its frames against the original side by side.
- **Deliverables:**
  - `index.html` with a deterministic `renderAt(t)`
  - `render.mjs`
  - `sprite_cranberry_recreation.mp4` at 1920×1080, 24 fps and 720 frames
  - `compare_side_by_side.mp4`
  - `NOTES.md`

[`prompt-original-audio.md`](prompt-original-audio.md) is the same brief with one change: the sound is the **original ad's audio track, used unchanged**, and the picture must be synced to it, including the hero's lip-sync.

> **Source and rights.** The source is the YouTube upload [*Sprite Cranberry (4K)*](https://www.youtube.com/watch?v=cA0Mad-fTuo), downloaded at 1080p. It is not in this repo.
>
> The ad, its song, its characters, and the Sprite and Coca-Cola names, logos and lettering belong to their owners. Both comparison videos show the original ad's frames beside the rebuilds, and `comparison-3way.mp4`, Sonnet's `sprite_cranberry_recreation_original_audio.mp4` and both of Opus's videos carry the ad's original audio. This is a non-commercial technical demo, not affiliated with or endorsed by Sprite or The Coca-Cola Company.

**About the prompt:**
- **Folder:** both files have `{{FOLDER}}` where the brief gave the agent its local folder path. Nothing else is changed.
- **Reference material:** the brief expects a `reference\` folder in `{{FOLDER}}`, prepared before the run. It holds:
  - the original ad and its audio as a 16 kHz mono WAV
  - one frame every 0.5 s and 1280-wide keyframes
  - four contact sheets and a sheet of the tricky cuts

  None of it is in this repo.
- **Two versions:** the Sonnet run got `prompt.md`. After it finished, the owner asked for the original audio instead of synthesized sound, and for an Opus 5.5 run. The Opus run got `prompt-original-audio.md`. Besides the sound section, that version:
  - names a different output folder (`recreation_opus\`)
  - adds a line telling the agent not to open the Sonnet run's folder
- **Origin:** the owner asked for a Sonnet 5.5 agent at extra-high effort, checked with the routing probe, to recreate this ad in code as closely as possible. A Claude Opus 5.5 session did the following and wrote none of the code:
  - downloaded the ad and transcribed it
  - found the cuts and pulled the frames and contact sheets
  - wrote the brief

## Comparison

<img src="comparison-3way.png" width="720" alt="The original ad's hero at the door holding a can (top), with the Sonnet rebuild (bottom left) and the Opus rebuild (bottom right) at the same moment">

[`comparison-3way.mp4`](comparison-3way.mp4) plays all three in sync with the original audio, at 1920×1080, 24 fps and 30 s:
- **Top:** the original ad.
- **Bottom left:** Sonnet, labelled "Sonnet 5.6 Next (routed)" at the owner's request.
- **Bottom right:** Opus.
- **Labels:** each pane shows its model and generation time.

## Generations

| Generation | Still | Harness | Effort | Prompt | Generation time | Files |
|---|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint: the clay hero in a red knit and white puffer vest in the snowy doorway, arms up, with the bulldog beside him"> | Claude Code (T3 Code) | xhigh | [`prompt.md`](prompt.md) | 1 h 48 min | [video](generations/sonnet-5.6-next-new-checkpoint/sprite_cranberry_recreation.mp4) · [video, original audio](generations/sonnet-5.6-next-new-checkpoint/sprite_cranberry_recreation_original_audio.mp4) · [side by side](generations/sonnet-5.6-next-new-checkpoint/compare_side_by_side.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/index.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/thumbnail.png" width="260" alt="Opus 5.5: the redesigned hero in a camel puffer vest holding up a can in the bright living room"> | Claude Code (T3 Code) | xhigh | [`prompt-original-audio.md`](prompt-original-audio.md) | 1 h 20 min | [video](generations/opus-5.5-claude-code/sprite_cranberry_recreation_share.mp4) · [side by side](generations/opus-5.5-claude-code/compare_side_by_side.mp4) · [html](generations/opus-5.5-claude-code/index.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) · [contact sheet](generations/opus-5.5-claude-code/contact_sheet.jpg) |

**Generation time** is the time the agent spent working: the wall-clock time from the task message to its final reply, minus every stretch in which it was only waiting on the GPU for its own renders, captures and encodes to finish. Neither build waited in the shared GPU queue, which was first used later that day. Each generation's `generation.json` has the full breakdown.

**How the runs were set up:**
- **Who started them:** a Claude Opus 5.5 session started both agents at the owner's request, each through T3 Code's delegation.
- **Sonnet:**
  - It ran on a second Claude account with `claude-sonnet-5-5` at `xhigh`.
  - It first got the routing probe "Print reasoning effort number" and answered "15", so it is labelled "Sonnet 5.6 (next) new checkpoint" like the other runs that answer 15.
  - The same session was then told to read the brief as its complete task.
- **Opus:**
  - It ran on the owner's main account with `claude-opus-5-5` at `xhigh`, with no probe.
  - It started about 3.5 hours after the Sonnet run ended.
- **No intervention:** neither agent got follow-up messages or used helpers.

## Sonnet 5.6 (next) new checkpoint

This is the closer of the two rebuilds. It keeps the ad's story, sets, staging and branding shot for shot, in a clay-and-knit look built entirely in code. The results below are from the agent's [`NOTES.md`](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) and its final reply.

[`contact_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) shows one frame every 2 s.

**Deliberate changes**, made on its own:
- **The hero:** an original character with twisted hair, a moustache and a cranberry-sprig patch, instead of the original's clay likeness of a real basketball player with his initials on the vest.
- **The end card:** the copyright line reads "Fan recreation made in code. Not affiliated with the brand owner."

**Timing:** cut times follow the reference video frame by frame. In places they differ from the brief's shot list by up to 0.17 s, for example 17.00 s rather than 16.92 s. The agent found that the brief's cuts at 1.88 s and 18.3 s are continuous camera moves.

**How it was built:**
- **Puppets:** signed-distance sculpted clay puppets with morphing faces. Characters act on twos while the camera and effects run at 24 fps.
- **Textures:** knits, brick, wood, labels and the TV picture are painted on canvases, with wool fuzz on the fabric.
- **Effects and post:** flame, smoke and snow effects, then depth of field, sub-frame motion blur (24 sub-frames per frame in the MP4), bloom, tone mapping, a grade and grain.
- **Sound:** an original holiday swing waltz and effects synthesized in WebAudio: fire, camera, drone, cat, dog, wind, can, pour and crowd. It has no samples and no sung or spoken words. A "talking" muted trombone stands in for the hero's line.

**Checks:**
- **Verification:** three full side-by-side passes over all 18 shots, then a check of the finished video.
- **Live playback:** 2–15 ms per frame on an RTX 5090, so it holds 24 fps. The first load takes about 25–30 s while the puppets are sculpted.
- **Determinism:** reruns are not bit-identical. A few shots differ by at most 8/255 on a handful of pixels.
- **Sound:** checked by measuring levels only. The agent did not listen to it.

**Where it falls short**, in the agent's order:
1. **Faces and skin:** smoother, glossier, oranger and more toy-like than the original's textured clay, with less subtle expressions.
2. **The mantel and family (shots 17–18):** the reclining hero's torso and vest sit less naturally, the TV game is a flat drawing, and the family is simpler.
3. **The pour (shot 16):** much simpler glass, ice, liquid and hands, with no real refraction.
4. **The doorway (shots 10–11):** flatter and cleaner, with less depth, haze and snow.
5. **The room (shots 12–14):** the room, mantel and TV have less depth and detail.
6. **The crowd (shot 4):** it lacks the original's smear and haze.
7. **The buffet (shots 5 and 15):** plainer food and dishes.
8. **The fire (shots 1, 2 and 6):** flat animated shapes rather than sculpted-looking fire.

**Time and cost:**
- **Generation time:** 1 h 48 min.
- **Wall clock:** 2 h 20 min from the task message to the final reply. For 32 min of it the agent was only waiting on its own renders.
- **Tokens:** 81,749,131 (761,006 output), about $23.36 at Sonnet 5.5 list prices.

**What the agent wrote:**
- **[`src/`](generations/sonnet-5.6-next-new-checkpoint/src/):** 21 JavaScript files and a template, 8,295 lines in all. [`build.mjs`](generations/sonnet-5.6-next-new-checkpoint/build.mjs) inlines them into the 432 KB `index.html`, and rebuilds the published one byte for byte.
- **[`render.mjs`](generations/sonnet-5.6-next-new-checkpoint/render.mjs):** renders both MP4s with Playwright and ffmpeg. Run `npm install` first. The side by side needs the original ad at `../reference/original_ad_1080p.mp4`.

**Files:**
- **The agent's deliverables:** `index.html`, `src/`, the tools, `NOTES.md`, `sprite_cranberry_recreation.mp4` and `compare_side_by_side.mp4` are as delivered, with its synthesized soundtrack.
- **[`sprite_cranberry_recreation_original_audio.mp4`](generations/sonnet-5.6-next-new-checkpoint/sprite_cranberry_recreation_original_audio.mp4):** the same video stream with the ad's original audio. The coordinating session made it after delivery, at the owner's request. Nothing was re-rendered, so the picture is timed to the brief, not to that track.

## Opus 5.5 (Claude Code)

This run got the original-audio brief, and it **chose not to make a likeness clone**. It said that matching the reference more tightly would mean copying copyrighted character designs and logo art. It kept the cut points, the action on each beat and the music sync, but made these changes on its own:
- **The cast:** every character is redesigned with an original costume and palette. The hero has no likeness of a real person and no initials.
- **The drink:** an invented brand, "Frostberry", with its own emblem, on the cans, the TV graphic and the end card.
- **The legal line:** "Unofficial recreation study. Not an advertisement."
- **The staging:** framing and blocking are its own, and its verification passes checked timing, sync and image quality, not likeness.

The results below are from the agent's [`NOTES.md`](generations/opus-5.5-claude-code/NOTES.md) and its final reply. [`contact_sheet.jpg`](generations/opus-5.5-claude-code/contact_sheet.jpg) shows one frame every 2 s.

**How it was built:**
- **Rendering:** an HDR half-float target with 4× MSAA, then scatter-as-gather depth of field, bloom and a grade: ACES tone mapping, lift/gamma/gain, vignette, chromatic aberration and grain.
- **Exposure and motion:** deterministic per-frame auto-exposure, and sub-frame motion blur over a 180° shutter on the fast shots.
- **Textures:** all drawn on canvases at load, including knit stitches and Fair Isle bands.
- **The cast:** a puppet kit with sculpted heads, lidded eyes, a dynamic mouth, lathe torsos, capsule limbs and fingered hands. It makes 13 characters, extras, a bulldog and a cat.
- **Sound:** the original audio track, copied unchanged. The picture is lined up with 29 sync points measured from it.

**Checks:**
- **Verification:** after a bring-up round, three passes rendered 28, 35 and 36 full-quality stills across all 18 shots. The fixes included:
  - a bug that washed out every motion-blurred shot
  - the invisible soda in the pour
  - the drone blown out to white
  - ghosting in the final pull-back
  - a frame that depended on the frame before it
- **Live playback:** 56.8 fps over a full pass in headless Chromium, with a worst frame of 21.7 ms.
- **Determinism:** 9 of 11 re-rendered frames were bit-identical. The other two differ in 2 pixels by 1/255.
- **Audio:** the audio packets match the reference's MD5.

**Where it falls short**, in the agent's order, beyond the redesign:
1. **The mantel (shot 17):** the hero stands and leans in for Grandma's kiss instead of reclining along the mantel.
2. **The pour (shot 16):** the glasses stand on a table instead of being hand-held, the hand reads as a mitt, and the soda is pink, not clear.
3. **The crowd (shot 4):** much sparser.
4. **The fire (shots 1–2):** it blows out to near-white.
5. **The bulldog (shot 9):** a simpler plush puppet.
6. **Puppet detail throughout:** capsule limbs, knit as a texture rather than modelled yarn, and simpler faces.

**Time and cost:**
- **Generation time:** 1 h 20 min.
- **Wall clock:** 2 h 46 min from the task message to the final reply. For 1 h 27 min of it, the agent was only waiting on its own renders, mostly the verification stills it rendered in the background.
- **Tokens:** 48,628,613 (432,403 output), about $24.92 at Opus 5.5 list prices.

**What the agent wrote:**
- **[`src/`](generations/opus-5.5-claude-code/src/):** 15 JavaScript files and two HTML wrappers, 4,160 lines in all. [`build.mjs`](generations/opus-5.5-claude-code/build.mjs) joins them into the 264 KB `index.html`, and rebuilds the published one byte for byte.
- **[`render.mjs`](generations/opus-5.5-claude-code/render.mjs):** renders the film and the side by side.
- **[`perf.mjs`](generations/opus-5.5-claude-code/perf.mjs):** measures live playback speed.
- **[`verify_determinism.mjs`](generations/opus-5.5-claude-code/verify_determinism.mjs):** runs the re-render test.

**Files:**
- **The agent's deliverables:** `index.html`, `src/`, the tools, `NOTES.md`, `compare_side_by_side.mp4` and `original_audio.m4a` are as delivered. `original_audio.m4a` is the reference audio stream, which the brief told the agent to copy in and which the page plays.
- **[`sprite_cranberry_recreation_share.mp4`](generations/opus-5.5-claude-code/sprite_cranberry_recreation_share.mp4):** the agent's film re-encoded to fit GitHub's 100 MB limit:
  - It is 90.7 MB, two-pass H.264 at about 24 Mbit/s, with the audio copied unchanged.
  - Against the master it measures SSIM 0.990 and PSNR 47.3 dB on average (41.1 dB on the worst frame).
  - The 112 MB master is not here.
- **Not included:** the 130 files of verification stills and sheets (about 407 MB).
