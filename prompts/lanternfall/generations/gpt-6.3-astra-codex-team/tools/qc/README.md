# Encoded picture checks

Run the checker from the production folder after the final mux. It needs Node, the production install of Sharp, and ffmpeg and ffprobe on PATH.

```powershell
node tools/qc/check.mjs out/space-battle.mp4 out
node --test tools/qc/flashes.test.mjs tools/qc/check.test.mjs
```

The first argument is the input movie. The second is the output directory. Relative paths resolve from the working directory. The checker streams the decoded frames through CPU memory and writes no frame sequence. It expects 1080 × 1350 pixels, 60 fps and 2,880 frames over 48 seconds. Use the optional third argument `--fixture` only for shorter 60 fps tests with a 4:5 raster, whole seconds, at least 3 seconds long and dimensions divisible by 10.

| Exit | Meaning |
|---|---|
| 0 | The measured broad flash rate stayed at or below three per second and no near-white frame was detected. Check any review flags. |
| 1 | The input, decode or output operation failed. Disregard any old reports. |
| 2 | A rate or white-frame limit was exceeded. Reports were written for review. |

## What to inspect

- `contact_sheet.jpg` shows seconds 0 through 47 left to right, top to bottom, in six rows of eight 400 × 500 images. It has no overlays.
- `hook/phone_0s.png` and `hook/phone_2s.png` show decoded frames 0 and 120 at 432 × 540.
- `hook/luma.png` plots the full-raster mean coded luma against time, with one point per frame. `hook/luma.csv` contains the source values and additional diagnostics. Values and areas in the CSV use a 0–1 scale.
- `hook/flashes.txt` summarizes the peak count, witness times, seam difference and review flags. `hook/flashes.json` contains the thresholds, source metadata, peak windows, all candidate intervals, frame extrema, step-change flags and measurements. Report `flashes.peakPerSecond` with the coverage threshold and check `flashes.broad.window.witnesses` for exact times. Candidate lists can overlap. Adding them would double-count changes.

## Method and limits

FFmpeg decodes in presentation order with a BT.709 matrix and full-range RGB. The chart uses mean Y′ with weights 0.2126, 0.7152 and 0.0722 on the normalized RGB codes. The flash detector applies the same weights after a 2.4 power on each channel, then averages over 10 × 10 pixel cells. All native pixels contribute.

For a bright pulse, a cell has to darken by at least 0.10 relative to the centre on **both** sides within 15 frames. Dark dips reverse the comparison. Qualifying cells can reach the threshold at different times within that interval. The primary count uses a 50% coverage proxy for broad flashes. Separate checks use 25%, 75%, 90% and the independent mean linear excursion.

The detector finds the shortest interval supporting each candidate and prefers the local crest or trough by frame mean. It reserves both ramps to avoid counting the following gap as a second flash. This search stops at 15 frames per side or a reversal of 0.025 in the frame mean. Within every half-open 60-frame window of centres it selects disjoint intervals in order of earliest finish. Edges can share a frame but cannot reuse a transition. Both the opposing-change search and the one-second windows cross the loop seam.

The report flags frames where at least 99% of all pixels have every channel at 245/255 or higher. Single-frame changes of 0.10 over at least half the cells warrant inspection for abrupt transitions. Check the 25% results and frame-mean excursions separately, along with the first-to-last mean absolute RGB difference on the 0–255 scale. The checker flags a seam error above three code values and incomplete BT.709 metadata for review.

These are production heuristics. Motion can register as a pulse. Slow changes, isolated fine detail and shifts in hue can escape detection. Review the flagged moments on the final encode. This tool does not certify photosensitivity safety.
