# Offline player

Run `node tools/playback/build.mjs` from the project root once all eight visual module entry points exist. This writes `out/space-battle.html` with all interactive code inlined. Keep the HTML and `space-battle.mp4` together. Open the HTML directly in Edge or Chrome and click play. The MP4 supplies both the mastered soundtrack and the full-quality picture. No web server or separate assets are needed.

- Click or press Space to pause and resume. Arrows step one second, Shift with arrows steps 1/60 second, and F toggles fullscreen.
- E freezes playback and opens the live 3D scene at the displayed frame. E or Escape returns to the saved playback state.
- Drag to orbit, right-drag to pan, point at the hull and scroll to zoom. Double-click a surface to centre it. Home returns to the fighter.
- The viewer uses preview-quality geometry and ACES, without the offline camera effects. It redraws on input and supersamples after motion stops. At 35,000 km the overview adds the other worlds to the current fold's coordinate system. Their off-screen spatial relationship is illustrative.

Run `node tools/playback/test.mjs --production` to check the final viewer logic on the GPU with a temporary two-second local test clip, including pause and resume, zoom, keyboard controls, lazy initialization, and offline asset isolation. Add `--stills` for inspection images in this folder. For early tests omit `--production` for full stubs or use `--stage` with the visual modules and the producer's stage. The test obtains the shared GPU lock and removes its temporary clip and test HTML.
