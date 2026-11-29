# Leviathan Engine — Sonnet 5.6 (next)

> This is the agent's final report, copied as written, with the output folder path replaced by `{{FOLDER}}`. The agent did not write a separate notes file. The MP4 in this repo is a two-pass re-encode at about 22 Mbit/s (81.7 MB). The agent's own CRF 16 render, which the report below describes, is over GitHub's 100 MB limit.

I built the LEVIATHAN ENGINE film and rendered it to a 1920x1080, 60 fps, 30.0 s MP4. It is a real film, but a few shots fall short of the brief (see Compromises).

I checked the stills and sampled video frames by eye, but did not iterate on every shot. The macro opening is soft, a rack-focus transition rather than a crisp single tooth. The title card is verified at full resolution.

## Files (all inside `{{FOLDER}}`)
- `index.html` — one self-contained file, three.js 0.160.0 via import map. It is built from the parts in `src\` by `build.mjs`.
- `render.mjs` — the Playwright and ffmpeg render script.
- `leviathan-engine.mp4` — the video.
- Stills in `stills\`: `poster.png` (eye hero shot at 28.5 s), `still_03s.png`, `still_12s.png`, `still_18s.png`, `still_24s.png`.
- `test_mesh.mjs` — the gear-meshing check.

## Verification
- **ffprobe:** h264 High, yuv420p, 1920x1080, 60/1 fps, 1800 frames, duration 30.000000 s, no audio stream, BT.709. File size is 125,332,248 bytes (about 120 MB, 33 Mbps). Encoded with x264 CRF 16 and faststart.
- **Render time:** 264 s inside the render script, 273 s wall-clock including launch and ffprobe. Each frame is drawn internally at 3840x2160 and downsampled to 1080p for antialiasing.
- **GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti (0x00002782) Direct3D11 vs_5_0 ps_5_0, D3D11)`. The script aborts if it is not NVIDIA.
- **Gear meshing:** 675 gear pairs (15 tooth counts, 3 angles each) over a full tooth pitch of motion gave zero interpenetration. A deliberately wrong phase made all 675 collide, so the test is not vacuous.
- **Determinism:** the scene is a pure function of t with seeded PRNGs, and `window.__renderFrame(t)` is exposed. Real-time play and the `O` orbit toggle were smoke-tested.

## Shots
- **0–4 s:** macro of a brass gear tooth with engraved guilloché, oil sheen and dust motes, rack-focusing to the meshing partner. The engraving shows, but the frame is soft.
- **4–9 s:** the camera accelerates back through a corridor of about 700 meshing gears, pistons and a ticking escapement. It exits through the glowing stained-glass porthole at 8.7 s.
- **9–15 s:** reveal of the 2 km whale over the golden-hour cloud sea. The flock wheels past the lens near 12 s and the whale's shadow falls on the clouds.
- **15–21 s:** the storm wall, rain, and branching lightning striking the dorsal antenna at 16.8 s and 19.1 s. Blue arcs crawl the hull and the panel seams light up.
- **21–26 s:** the dorsal plates hinge open in a staggered wave on their own hinges. Inside are a lit city and orrery, with 5,000 lanterns rising out.
- **26–30 s:** the camera arcs to the eye (rotating rings, an iris that dilates then contracts, lens flare), hard-cuts to black at 28.92 s, then the title.

## Scale
- 1,743 gears (about 9.4M triangles), 3,338 city buildings, 640 portholes.
- 2,000 birds and 5,000 lantern drones.
- About 1,300 hull plates with rivets, plus ribs, fins, flukes and pipework.

## Compromises
- **Sun direction:** I moved the sun partly toward the camera side to light the hull. Backlit god rays are therefore subtle, and I did not isolate them on their own.
- **Pass-by flock:** the birds that sweep past the lens at 12 s are analytic rather than boid-simulated. The other 1,700 birds are boids.
- **Rack focus:** the first seconds are soft. The tooth is not razor-sharp.
- **Stained glass:** it uses emissive glass; transmission was tried on the eye lens and dropped for looks and cost.
- **Antialiasing:** 2x supersampling replaces SMAA. FXAA is still in the real-time chain.
- **Real-time mode:** cloud and light quality are lower there.
- **Title:** the type is stroke-drawn on a canvas, with no font files.
- **Hull look:** from far away the hull plates read as a patchwork of brass and steel tiles. Rivets sink away beyond about 400 m.
- **Lightning flashes:** the flash frames at 18 s and 19 s are very bright and hazy.
- **File size:** film grain pushes the file to about 120 MB, which is below X's 512 MB limit but high for the bitrate.
