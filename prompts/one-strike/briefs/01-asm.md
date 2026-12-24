# ASM: assembly and render

Model: Claude Opus 5.6, high. Sent 09:16 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are ASM.

Your first job blocks ten other people, so do it in ~12 minutes: write `core/shot.py`, the one way every shot is assembled and rendered.
- A shot is `shots/Sxx.py` with `def build(S):`. S gives simple helpers: S.scene, S.info (entry from core/shots.json), S.n (frame count), S.env(court=True, backdrop=True, only=[...]) , S.samurai('A','CLASH') (publish/SAM_A_CLASH.blend, falls back to grey mannequin from publish/BODY.blend if missing), S.katana('A'), S.append(blend, collection), S.camera() (from core/shots.json / core/cams/Sxx.json, format agreed with CAM), S.look() (core/look.py by LOOK), S.rain(...) (core/rain.py by RAIN), S.wet(objs) (core/wet.py by WET). Missing pieces must fall back to something visible with a warning, never crash.
- Command: `venv/Scripts/python.exe tools/q.py gpu -- --python core/shot.py -- S06 --frames 1,40,80 --scale 0.5 --spp 32 --out stills/ME`. Also `--range 1-108 --step 4` for motion previews (then an mp4 / contact sheet via ffmpeg), `--crop x0,y0,x1,y1`, `--grade` to run LOOK's post/grade.py on the result, `--save` to write a self-contained render/scenes/Sxx.blend, `--stats` that prints seconds per frame, VRAM peak and memory.
- Create a starter shots/S01.py..S10.py that already renders with mannequins and mail ALL (one short message) how to use it.
Then: build the final render farm `render/farm.py`: renders approved shots from saved self-contained scenes to half-float EXR (combined + depth/mist + whatever LOOK's grade needs) at 1920x1080 with 24 fps 180 degree motion blur, persistent data on, resumable (skips finished frames, writes to temp then renames), restarts on crash, logs seconds per frame, can run 1-2 processes at once if that is faster on this RTX 5090 32 GB, and can be told to pause/reorder through a json file. Only the DIRECTOR approves shots for it (file render/APPROVED.json).
Then: be the speed and noise expert. Find sampling/denoise settings that are clean and flicker free at under 6 s per frame (light tree, adaptive sampling, clamping, bounce counts, OptiX vs OIDN GPU denoiser, noise pattern per frame). Profile each shot as it comes together, tell owners what costs time, fix memory. Verify that rendering a single frame alone equals the same frame in a sequence.
Send your first end-of-turn report at about 10:10.
