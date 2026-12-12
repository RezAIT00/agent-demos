# The Great Turn · Team build

[Play online](https://rezait00.github.io/agent-demos/prompts/world-slices-xxl/generations/gpt-6.3-astra-codex-team/world-slices-xxl.html) · [Offline HTML](world-slices-xxl.html) · [Source](src/) · [Film contact sheet](stills/contact-sheet.jpg) · [Live views](stills/live-contact.jpg) · [Team brief](../../prompt.md)

Open the saved HTML directly in a recent WebGL 2 browser. Both camera routes, all 16 landscapes and the synthesized score are in the file. The page builds the geometry and compiles the shaders on first load. The first play also prepares audio. On the test RTX 5090 the page took 16.24 seconds to reach first control, then ran at about 55 fps in five 1080p views. [Measurements](qa/perf.json)

## Explore the world

Drag to orbit, right-drag to pan and scroll or pinch to approach. Choose **Explore** for the touch controls, working rooms, street views and cutaways. Press **0** to see all the wedges. Drag the arc to stop the Turn midway while the world keeps moving.

| Key | First side | With Shift |
|---|---|---|
| 1 | Japan | Italy |
| 2 | Egypt | Norway |
| 3 | Iceland | Indonesia |
| 4 | Brazil | China |
| 5 | United States | Peru |
| 6 | India | Mexico |
| 7 | Australia | France |
| 8 | Kenya | Canada |

- **B** rolls the eight wedges and **L** changes the horizon. **C** approaches the ring of water. **R** cycles the three train viewpoints.
- **F** enables free flight. Use WASD, Q/E and Shift. **G** lands for walking.
- **Space** freezes time without locking the camera. **T** rejoins the film and **M** toggles sound.
- Try **2 → Explore → Working interior → Open the bread oven**. In Canada, try **Shift+8 → Action → Macro detail**.

## Build the offline page

Run commands in this generation directory with Node.js 24 and npm. The lockfile pins three.js and esbuild. The browser needs no server, downloaded models or external images. The [three.js license](THREE-LICENSE.txt) accompanies the bundled library.

```powershell
npm.cmd ci
node build.mjs
Get-FileHash .\world-slices-xxl.html -Algorithm SHA256
```

The released page has SHA-256 `2193ba51eed63eab131d068e4e0347cc74d500f4b5d4fbda4ed28dce84103829`. [build.mjs](build.mjs) lists the active modules. Files in [countries](src/countries/) use IDs 0 through 7 for the first side and 8 through 15 for its reverse. Each of the eight [sections](src/sections/) connects a pair. The [shared contract](CONTRACT.md) describes the interfaces used during development. The [starter](../../starter/) is the earlier single-agent implementation.

## Render the two films

The team used Windows, Edge with hardware acceleration, Python 3.14, FFmpeg and FFprobe on PATH. These steps reproduce the offline captures in a clean copy of this folder. The tools write local outputs and replace check reports.

```powershell
node qa-task.mjs audio.mjs
node production.mjs vertical wide
python meter.py qa/wide.wav qa/vertical.wav world-slices-xxl.mp4 world-slices-xxl-vertical.mp4
python check.py
```

The capture driver renders explicit frame times in resumable chunks of 480 frames. It checks the build hash before reusing chunks. The wide view downsamples 3840 × 2160 to 2560 × 1440. The portrait route has its own staging, cuts and mix. The production files use H.264 High and 48 kHz stereo AAC. The original [frame counts, timestamps, loudness and hashes](qa/verified.json) describe the local masters. The MP4s are omitted from this source release.

| Route | Runtime | Image | Frames |
|---|---|---|---|
| Wide | 192 seconds | 2560 × 1440 at 60 fps | 11,520 |
| Portrait | 24 seconds | 1080 × 1920 at 60 fps | 1,440 |

In capture mode add `?render=1`. Await `window.ready`, set the size with `window.size(width, height)` and call `await window.renderAt(seconds, 'wide')` or `await window.renderAt(seconds, 'vertical')`. Use `window.renderAudio(mode)` for offline sound. The loopback socket in the capture driver transfers frames to the local encoder.

## Tests and optional exports

Run `node qa-task.mjs offline.mjs` to test offline touch controls in Edge. Other checks include `node qa-task.mjs live.mjs`, `node qa-task.mjs determinism.mjs` and `node survey.mjs`. For the atlas, install the Python packages in [requirements.txt](requirements.txt), run `node qa-task.mjs views.mjs`, then `python atlas.py`. The atlas also uses the Windows fonts Georgia, Segoe UI and Consolas.

The first version supplied the rail alignment, the rotating frames and parts of the controls and capture system. The team revised the landscapes, buildings, cutaways, train, wildlife, lighting, camera route and music. The strongest close views are the Rio waterfront, the Nile landing and the Kenya crossing. The results are stylized. Crowd poses repeat, water optics and shadows are approximate, and some transfers between countries are very fast. Headless Edge skipped some presentations at real-time speed. The encoded streams passed frame-count and timestamp checks.
