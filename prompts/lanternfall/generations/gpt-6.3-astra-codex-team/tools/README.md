# LANTERNFALL production tools

Run commands from the production directory. Install dependencies with `npm.cmd ci`. The renderer needs WebGL2 on an NVIDIA adapter, Edge or Chrome, Node, FFmpeg with libx264 and ffprobe. Set `LANTERN_BROWSER` to use a particular Chromium executable.

## Scene and inspection

`index.html` imports pinned Three.js and `src/main.js`. The capture scripts run a short-lived loopback server on a high port. They close the browser and the listener after the last frame. The player in `out` runs directly off disk.

- `window.ready` resolves to the context with scenes, cameras, modules, film, drawPasses and device.
- `await window.renderFrame(seconds)` draws the film at an absolute time.
- `window.cues` is the film cue array. `await window.renderAudio()` renders stereo float arrays at 48 kHz.
- `window.LANTERN_CONFIG` accepts quality, width, height, manual, seed-independent camera overrides, module and object. The seed is fixed to 73193. Final jobs set strict mode so every production module must load.
- `src/stubs/index.js` supplies blocking stand-ins during construction. The studio in `src/stubs/stage.js` isolates a selected real model and creates the lights, shadow rig and procedural softboxes. `src/stubs/reserves.js` stages two production hulls using the shipyards' optional makeSupport methods.
- Use `node tools/gpu-lock node your-script.mjs` or import `withGpuLock` from `tools/gpu-lock.mjs` when writing a new capture path. The OS owns two independent loopback leases, released on process exit. Existing tools take a lease automatically.

```powershell
node tools/still.mjs 0 out/qa/intro.png --final
node tools/still.mjs 28 out/qa/hangar.png --module warden --object carrier --camera 126.5,1.75,-283:129,1,-237:60 --final
node tools/sheet.mjs 0 47 1 out/qa/review.jpg
node tools/turntable.mjs hollow flagship out/qa/ship.png --final --separate
node tools/inserts.mjs out/qa/details
```

The turntable shows 2 m, 20 m and full views. Distance is measured from a model anchor or, for large hulls, an actual surface intersection. The separate cockpit insert uses a camera verified against the glass mesh by the Fighters checks.

## Full run

```powershell
node tools/preflight.mjs
node tools/replay.mjs --diff
node tools/inspect.mjs out/qa/approved --all --repeat 0,13,17,27,38,43,0
node tools/deliver.mjs audio stills player
node tools/deliver.mjs render
node tools/deliver.mjs measure verify
node tools/qc/compare.mjs
node tools/playback/test.mjs --delivery
```

Review the one-second sheet, beat sheet and full-resolution plates before the delivery stages. The nine owner markers are required. Rebuild the approved review set after scene changes. The `render` stage can resume a completed segment when the source signature and frame count match. Source changes during a segment stop the job. The capture path hashes the uncompressed framebuffer at the review times. It redraws any exposure with GPU rounding differences up to eleven times. A persistent discrepancy stops the job for inspection. The receiver verifies the hash again. Resuming skips a segment only if all its reviewed frames still match the signed references.

Frames are immutable raw RGBA buffers sent from WebGL2 to a small ordered queue. FFmpeg consumes them directly. After every 32 transfers the browser collects completed Blob objects to keep temporary memory bounded. The comparison tool decodes the approved times and evaluates luma error against the review PNGs. The only temporary render media are encoded segments, the audio mix and the review set. The closing frame uses the original opening IDR. A separate decoder checks timing and first/last pixel identity. Detailed audio and flash methods are in `master/README.md` and `qc/README.md`.

After reviewing and verifying the movie, archive the render log and cues, then remove only the scratch directories `out/.render` and `out/qa`. Keep the selected stills, phone crops, plots, contact sheet, checks and decoded measurements.
