# 01 PIPELINE: technical director, render and edit

You build the machine that lets twelve agents make one film on one workstation (RTX 5090, contract section 9), and at the end you render,
cut and deliver it. You start first and alone. Everyone else is blocked until your tools work, so make them simple,
solid and documented. You own `core/`, `tools/`, `build/`, `renders/` and `deliver/`.

## Phase 0: foundation (you work alone)

**`core/`** (importable inside Blender from any script)

- `shots.py`: the shot table from contract section 3, as data: ID, first and last frame, asset list, set.
- `world.py`: every position in contract section 5 as a named constant, `ground_z(x, y)`, `rail_point(u)`, `lamp_positions()`,
  `perches()` for the tree (06 fills in real values), and `beat(bar, beat)` returning a frame.
- `rig_core.py`: `build_biped(asset_id, height, proportions)` makes the exact skeleton in contract section 10 with working IK,
  pole targets, `look_target`, rolls that make elbows and knees bend the right way, and mirrored naming. Prove it with an
  arm reach, a squat and a head turn.
- `anim.py`: keyframing helpers that hide the 5.1 layered-action API: set and key a bone, get F-curves, set easing, add noise,
  bake, shift and blend motion.
- `standins.py`: for any missing asset, a correctly sized, coloured, named and rigged stand-in with the correct `CTRL_` empty and
  properties. Biped stand-ins have a head with eyes and a nose, so eyelines can be judged.
- `cues.py`: collects sound cues per shot into `build/cues.json`.
- `assets.py`: loads an asset from `build/assets/` into a scene at a chosen quality, or falls back to the stand-in and logs it.

**`tools/`** (run with system Python; each has `--help`)

- `bl.py`: the only way anyone starts Blender. A cross-process queue with separate build and GPU slots, using OS file locks so a
  crashed job frees its slot. Below-normal priority. Waits while free RAM is under 8 GB. (Now 6 build and 2 GPU slots.) Always `-b --factory-startup
  --python-exit-code 1`. A timeout per job. Logs to `build/logs/`. Prints a clear reason when it fails. First come, first served.
- `build.py <asset_id> [--quality]`: rebuilds one asset when its source changed.
- `assemble.py <SH###>`: builds `build/shots/SH###.blend` from the shot table by loading assets, then calling `camera`, `light`, `hero`,
  `ensemble` and `fx` in that order. One broken module must be reported by file and line and skipped with a loud warning, so that
  other people's work still renders.
- `still.py <SH###> --frame N [--size full|half] [--quality]` and `still.py --asset <id>` (lit turntable views on a neutral set).
- `playblast.py <SH###|all>`: half size, few samples, optional frame step, MP4 with the current audio if there is one.
- `sheet.py`: contact sheet from any frames, playblast or MP4, with frame numbers drawn by Pillow.
- `validate.py [--mine NN | --shot SH### | --film]`: exits non-zero and lists problems with owner and frame. It checks: missing files, unassigned or
  default materials, naming, NaN or absurd transforms, contract skeleton and shape keys, planted feet that slide more than 1 cm or
  sit below `ground_z`, characters overlapping, camera inside or within 10 cm of geometry (allow a per-frame list for planned lens
  wipes), camera acceleration spikes, main subject outside the frame, blank or pink renders, luminance jumps between neighbouring
  frames that no light cue explains, and the budgets in section 11.
- `render_film.py` and `encode.py`: see phase E.

Write `core/README.md`, one page: how to add an asset, how to write each kind of shot module, every command with an example.

**Self-test**: `python tools/selftest.py` builds stand-ins, assembles a shot with a walking stand-in and a moving camera, renders a still,
makes a playblast and runs the validator. Then start six jobs at once and show that the queue holds. Open the images and look.

## Phase A: animatic

Help the other ten get going: answer tooling requests first. Then assemble all sixteen shots and cut the full animatic,
`renders/playblast/animatic_v1.mp4`, frame numbers burned in, with 11's scratch track. All 3360 frames, no gaps.

## Phases B and C: keep the studio running

- Rebuild and re-assemble as work lands. Publish a fresh film playblast and contact sheet for the orchestrator at each gate.
- Profile every shot. When one is over 25 s/frame, or the film average is over 12,, find the actual cost (hair, shadows, volume, geometry, samples) by switching
  things off one at a time, and tell the owner exactly what to change and how much it saves.
- The engine is Cycles with OptiX. `core/render.py` has working first values (192 samples, noise 0.01, animated seed, GPU denoiser); you own them now.
- Choose final sampling from measurements: render the same three frames at several settings, compare full-size crops of fur, snow and
  bokeh, and take the cheapest one that looks the same as the best. Check for flicker on 24 consecutive frames, not on a still.
- Keep `WONDERLAND_master.blend` building throughout.

## Phase D: bug hunt

Run the film validator, turn its findings into entries in `review/bugs.md`, and remove false alarms by looking at the frames.

## Phase E: final render and delivery

1. **Test pass**: every 24th frame of the film at final settings. Hand the contact sheets to the orchestrator and wait for approval.
2. **Full render** with `render_film.py`: shot by shot, straight to 16-bit PNG, writing to a temporary name and renaming when complete.
   It skips finished frames, so it can stop and resume at any point. It restarts Blender after a crash and every few hundred frames
   to release memory. It logs time per frame and keeps an ETA in `renders/final/progress.json`. It runs as a detached process at
   below-normal priority. This PC is set never to sleep, but keep the guard: have the renderer call Windows' `SetThreadExecutionState` with
   `ES_CONTINUOUS | ES_SYSTEM_REQUIRED` while it runs, which ends with the process and changes no settings.
   To wait for it, run a blocking `wait_render.py` in the background that returns at completion, on error, or after 100 minutes, then
   start it again. No tight polling.
3. **Frame check**: all 3360 files present, readable, right size, none blank, no luminance spikes, no unintended duplicates.
4. **Encode**: H.264 High, yuv420p, CRF 14, slow preset, 24 fps, 1920x804. Dither when converting to 8 bits and add a very fine film grain so
   the night-sky gradients do not band. Convert explicitly to BT.709 limited range and tag the stream (on this ffmpeg, flags alone do
   not tag it: use `setparams` in the filter chain plus `-x264-params colorprim=bt709:transfer=bt709:colormatrix=bt709`). Mux 11's final
   mix as AAC 320 kb/s with `+faststart`.
5. **Verify the MP4 itself**: count decoded frames (3360), compare stream lengths, decode fully with errors shown, make contact sheets from
   the MP4, and compare a few frames with their PNGs for colour shifts.
6. **Blend files**: `deliver/blend/SH###.blend` with resources packed, and `WONDERLAND_master.blend` with the complete world, the whole cast on
   their marks, all sixteen cameras bound to timeline markers, and a lit default view from SH010's reveal. Reopen each one in
   a fresh Blender process to prove that it loads and renders a frame.

## Done means

Anyone can run one command and get a correct picture; the queue never deadlocks; the final MP4 passes every item in the orchestrator's
"Final acceptance" list, checked by you on the file itself.
