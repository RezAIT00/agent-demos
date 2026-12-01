# Whopper Ad Recreation

[`prompt.md`](prompt.md) asks a coding agent to rebuild a real 30-second TV ad one to one, with every picture element built in code. The ad is Burger King's "Whopper Whopper (Extended)". The rebuild must have the same shots, the same cuts to the frame, and the same type, colours, motion and transitions. The ad's original audio is then laid over the rebuild in sync.

It asks for:
- **A code-only picture:** three.js and WebGL, GLSL shaders, canvas 2D, SVG and HTML/CSS. It must not use frames from the original, AI-generated images or video, stock photos, or downloaded textures, models or HDRIs.
- **What's allowed:**
  - tracing shapes, positions, colours, framing and lettering from the original's frames into vector paths
  - measuring anything in the frames
  - Google Fonts or installed fonts in place of Burger King's custom typeface, as long as each substitution is named
- **Photographic shots rebuilt in 3D:** the broiler, flames, searing patty, melting cheese, lettuce, pickles, ketchup, bacon, hero burgers and trays. The live-action man is rebuilt as a stylised 3D character or a careful illustration.
- **A method:**
  - load the `reverse-any-video` skill and follow it
  - write a shot list with exact frame ranges
  - map the audio's onsets and the sung words
  - make at least two improvement passes after the first full render, measured with SSIM
- **The original audio:** muxed with zero offset, and the sync checked.
- **Deliverables:**
  - `recreation.mp4` at 1920×1080, 24000/1001 fps and 722 frames
  - `comparison.mp4`, with the original on the left and the recreation on the right
  - `comparison-sheet.png`
  - the editable `project/`
  - `REPORT.md`

> **Source and rights.** The source is Burger King's official upload, [*Whopper Whopper (Extended)*](https://www.youtube.com/watch?v=9cPxh2DikIA), downloaded at 1080p. It is not in this repo; to run the prompt, put it at `{{FOLDER}}/source/whopper-original.mp4`.
>
> The ad, its jingle, and the Burger King, Whopper and Impossible names, logos and lettering belong to their owners. `recreation.mp4` carries the ad's original audio. `comparison.mp4` and `comparison-sheet.png` show the original ad's frames beside the rebuild. This is a non-commercial technical demo, not affiliated with or endorsed by Burger King.

**About the prompt:**
- **Folder:** `prompt.md` has `{{FOLDER}}` where the brief gave the agent its local folder path. Nothing else is changed.
- **Marked private:** the brief told the agent the work was private and not to upload or publish anything. The agent published nothing. The repo owner decided afterwards to publish it here.
- **Local skills:** the brief relies on skills installed on the repo owner's PC (`reverse-any-video` and the `hyperframes` family), so a run elsewhere won't have them.
- **Origin:** the repo owner asked for a 30–50 second Wendy's, McDonald's or Burger King ad to be rebuilt one to one in code. A Claude Opus 5.5 session picked this ad and wrote the brief, adapting a brief written for an earlier ad recreation.

## Generations

| Generation | Still | Harness | Effort | Build time | Mean SSIM | Files |
|---|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="260" alt="Sonnet 5.6 (next), the orange WHOPPER title card over two burgers on a gold tray, rebuilt in code"> | Claude Code (T3 Code) | xhigh | 2 h 20 min | 0.750 | [recreation](generations/sonnet-5.6-next/recreation.mp4) · [comparison](generations/sonnet-5.6-next/comparison.mp4) · [sheet](generations/sonnet-5.6-next/comparison-sheet.png) · [report](generations/sonnet-5.6-next/REPORT.md) · [source](generations/sonnet-5.6-next/project/) |

Build time is wall-clock time from the agent's recorded start to its report. Mean SSIM is ffmpeg's `ssim` (All) over all 722 frames, recreation against original; 1.0 would be identical. The generation's [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details, including what the label rests on.

**How the run was set up.**
- **Who started it:** a Claude Opus 5.5 session started the agent at the repo owner's request.
- **Check question:** the agent first answered the owner's short no-tools check question with "Anthropic".
- **The brief:** the same agent was then told to read the brief in its folder (this `prompt.md`, with its folder filled in) as its complete brief, after a one-line lead-in. No instructions were sent during the build.
- **Shared GPU:** while it ran, up to five other agents rendered on the same RTX 3090, so the build time is not a clean speed measure.

## Sonnet 5.6 (next)

These results are from the agent's [`REPORT.md`](generations/sonnet-5.6-next/REPORT.md):
- **Cuts:** all 26 hard cuts land on the same frame index as the original, and the whole-film motion signal lags by 0 frames.
- **Audio:** the original AAC stream is copied unchanged. Its MD5, all 1,299 packets and their timestamps match, and the decoded samples are identical. Cross-correlation finds 0 samples of lag at 42 anchor points. It plays at the ad's own level, −22.4 LUFS, which is quieter than the other films in this repo.
- **Similarity:**
  - **Mean SSIM:** 0.750. It was 0.741 after the first complete render, then rose through four improvement passes.
  - **Best:** flat graphics. The JUNIOR card scores 0.938 and single stripe-wipe frames up to 0.998.
  - **Worst:** the photographic close-ups. The spatula shot is lowest at 0.577.
- **Closest to the original:** the type, flat graphics, title cards, stripe wipes, end card and timing.
- **Furthest from it:**
  - **The man on the porch:** an illustration, not a person.
  - **Food:** reads as high-quality CG in the macro shots, and the lettuce is the least convincing ingredient.
  - **Fire:** lacks the thin, wispy sheets of real flame.
  - **Kitchen:** behind the counter it's a simple 2D set.
  - **Camera:** moves are 2D zoom, pan and roll, so the macro slides have no true parallax.

**How it was built:**
- **Renderer:** the agent wrote its own deterministic frame renderer and drove it in headless Edge on the GPU. Each frame averages 24–48 jittered renders, which gives anti-aliasing, depth of field, soft shadows, sky occlusion and motion blur. HDR bloom, a highlight shoulder, vignette, seeded grain and a per-shot tone curve follow.
- **3D food:** procedural three.js geometry with custom GLSL shading:
  - lathed buns with crumb pores and instanced sesame seeds
  - lumpy patties with char and grill stripes, and draped cheese
  - translucent tomato, onion and pickle slices, and ruffled lettuce
  - sauces swept along traced paths, and bacon sheets spanned between traced edges
  - fire made from domain-warped noise and ribbon "tongues"
- **2D:** canvas 2D draws the man (about 2,600 drawn curls), the porch and the kitchen. Burger King's lettering, logo and wrapper print were traced from frames into 28 Bézier path outlines in [`project/src/text/traced.json`](generations/sonnet-5.6-next/project/src/text/traced.json).
- **Fonts:** Figtree 500 and 800 and Caveat 500, from Google Fonts, set the legal lines, wrapper copy and dial numerals.

**What comes from the original**, all allowed by the prompt:
- the audio
- the 28 traced outlines
- measurements: hex colours, silhouettes hand-traced as point lists, camera moves, text boxes, tray camera fits, rewind-bar rows and porch tracking offsets
- per-shot tone curves of 27 numbers, fitted so the colours match; they carry no spatial information

**Code-only checks:**
- **Agent's audit:** [`project/tools/audit.py`](generations/sonnet-5.6-next/project/tools/audit.py) was re-run on this published copy and reported 0 problems. It looks for:
  - image, video, audio or model files besides the three fonts
  - data URIs and long base64 runs
  - remote URLs, loaders, and image or video elements
  - pixel uploads, and `Math.random`, `Date.now` or `performance.now`
  - any reference to the source footage

  It also checks that the data files hold only numbers and the traced shapes only path commands.
- **Locked-down renders:** the renderer serves only `project/`, and the browser blocks every other request. The agent reports 0 blocked requests across its renders.
- **Isolation re-render:** the agent copied only `project/` to a temporary folder and re-rendered all 722 frames. 708 matched the delivered frames byte for byte, and the other 14 differ by at most 2/255 on about 4 pixels each.
- **Search at publishing:** a separate search of `project/src` and `index.html` found no remote URLs, data URIs or `Math.random`, and no bare imports other than three.js.
- **Not re-rendered:** the video was not re-rendered at publishing.

**Files in this repo:**
- **Deliverables:** `recreation.mp4` (71 MB), `comparison.mp4` (30 MB), `comparison-sheet.png` (87 frame pairs, 20 MB) and `REPORT.md`, all unchanged.
- **[`project/`](generations/sonnet-5.6-next/project/):** the editable source, unchanged. The publishing session added the two OFL licence files next to the fonts.
- **[`analysis/`](generations/sonnet-5.6-next/analysis/):** the measuring and tracing scripts and their small outputs. The frames, crops and sheets of the original that they read are not included.
- **[`audio/`](generations/sonnet-5.6-next/audio/):** the onset and transcription scripts, and the Whisper transcripts. The original audio files are not included; the same audio is in both MP4s.
- **[`render/`](generations/sonnet-5.6-next/render/):** the agent's check logs: SSIM for each pass, cuts, sync, the comparison check, the isolation re-render, the audit and the final mux command. The 722 rendered PNG frames and the two step-through sheets are not included.
- **`thumbnail.png`:** frame 50 of `recreation.mp4`.

**Rebuild:** follow [`project/README.md`](generations/sonnet-5.6-next/project/README.md). It needs:
- Windows with Edge, Node 20+ and ffmpeg
- Python 3.11 with numpy and Pillow

From `project/`, run `npm install`, then `node render_all.mjs --out ../render/frames` (the agent's README says this takes about 5 minutes on an RTX 3090), then `python tools/mux.py`. The mux step needs the original ad at `../source/whopper-original.mp4`, for the audio and the comparison.
