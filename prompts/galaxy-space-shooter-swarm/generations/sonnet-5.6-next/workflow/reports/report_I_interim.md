# WP-I interim report (09:38) - capture pipeline PASSED (target was 09:55)

**Test clip:** `D:\Ascendant\renders\test_pipeline.mp4` - 10.0 s, 1920x1080, 60 fps CFR (600 packets, pts 0/1000/2000.. @ 1/60000), H.264 High L4.2 yuv420p, BT.709 tags, CRF 14 slow, AAC 256k 48 kHz, -13.9 LUFS / -1.4 dBTP.
**Verified:** ffprobe + frame extracted & Read (`shots/i_pipeline_f510.png`); every one of 600 frames decoded back and compared against an in-canvas + DOM frame-index barcode -> 0 mismatches, 0 stale/dropped/duplicated frames, canvas==DOM on all frames; DOM sRGB swatches round-trip within 1/255 (BT.709 matrix correct); 2 segments concatenated seamlessly.
**Speed:** 21 fps at 1080p on the 3090 for a light scene (CDP PNG grab 33-45 ms/frame; canvas.toBlob 19 ms but misses DOM overlays/HUD; raw readPixels 185 ms). Full 3600-frame film ~3 min light / expect 10-15 min with the real game.
**Tool:** `node tools/capture.mjs dev/<scene>|ascendant [--preview] [--seg 10] [--seconds N]` - resumable segments, per-frame retry, browser auto-restart, progress/ETA, `--bench`.

## Integrator needs (for main.js; all cheap)
1. `import { installCapture } from './showcase/capture-hook.js'` (or `installShowcase` from `./showcase/index.js` - coming by 10:35) and call after all install*().
2. `?capture=1`: do NOT `engine.start()` (no rAF loop), skip title menu / pointer-lock / audio init, set `window.engine`, set `window.__ready = true` when booted. Boot must not depend on wall clock (engine.time ~ 0 at ready).
3. Expose `window.__game.scenario(name)` as briefed.
4. REQUEST WP-H: HUD DOM updates must be driven from `sync()`/engine.time, not setInterval/rAF/CSS transitions (frames are captured at arbitrary wall times).
