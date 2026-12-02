# Notes

The agent didn't write a NOTES.md. The first part below is its final report, with local paths shortened to paths inside this folder. The rebuild steps at the end were added at publishing time and checked against a clean copy of these files.

## The agent's final report

The final video is done and checked: 35 s at 1920x1080 and 24 fps, with sound at -13.9 LUFS and -2.5 dBTP measured after AAC encoding. The flash peak is 3 per second, which is right at the warning threshold, so I'd add a photosensitivity warning.

The story: two fighters on a stone causeway above a sea of clouds at sunset. They power up, dash at each other, and their fists collide. The first impact turns the world crimson and blows a ring out of the cloud sea. A lock-up follows, then a second impact sends up a pillar of light and turns the palette violet and gold. The ending is a crane reveal. The black bars stay on until the hit, then blow open to full frame, and close again at the end.

Against the quality bar:
- **Fighters:** both are fully shaded and lit in every shot, including the dash and the lock-up. The lock-up camera orbits around them.
- **Bodies:** poses are animated with cloth simulation on the scarf, coat tails and ponytail, plus hair moving in the wind.
- **Ending:** a crane move, not a held wide.
- **Sound:** about -14 LUFS with true peak under -1 dBTP.

**The render hang:** frame 38 locked up inside skia's path boolean operations, which can loop forever on a near-degenerate shape like a ~20 px character in the wide shot. I removed that risk from the drawing code. The final render uses a per-frame watchdog (`src/render_frames.py`) that kills and respawns a stuck worker. All 840 frames rendered in 186 s with no hangs.

- **Length:** 35.0 s, 840 frames, stereo 48 kHz AAC.
- **Loudness and true peak:** -13.9 LUFS integrated and -2.5 dBTP, measured on the final MP4 with ffmpeg ebur128 (peak=true). ffmpeg's built-in AAC encoder pushed the true peak to +0.3 dBTP, so I encoded with the Windows Media Foundation AAC encoder (`aac_mf`) at 320k instead.
- **Peak flashes per second:** 3, in the window starting at 13.7 s (the contact and impact frames). Every quarter of the screen also peaks at 3. Saturated-red flashes peak at 2 per second. I measured this with my own script (`src/flashes.py`) following the broadcast flash guideline (ITU-R BT.1702), not a certified analyzer.
- **My three weakest moments:**
  1. **Bodies in the lock-up and aftermath (19.4–24.7 s, 29.8–31.8 s):** limbs are smooth tubes with no anatomy or cloth folds, the fists are mitten-like, and Vael's coat tails render as flat slabs.
  2. **Vael blown away (28.2–29.8 s):** he drifts almost horizontal in a held pose, so it reads floaty rather than violently thrown. The cut into the pillar shot at 25.0 s also passes through a washed-out white frame.
  3. **The final crane (31.8–34.5 s):** it moves, but lands on a mostly flat dark sea with the arena tiny. It's the least detailed image in the film and a soft finish. The over-the-shoulder shot at 3.5–5.5 s is also nearly static.
- **Lumina sounds used:** all are rendered into `sfx/`, and nothing in the lumina-sfx checkout was changed. Every cue, with its frame and gain, is in [`lumina_cue_sheet.txt`](lumina_cue_sheet.txt).
  - **Wind:** `howling-wind-loop` as the bed under the whole film, and `wind-pushing-through-a-narrow-rock-slot-gust-front-arriving` for gusts.
  - **Cloth:** `jet-exhaust-ripples-loose-safety-flag` for the scarf and coat flapping.
  - **Lightning:** `electrical-arc-loop`, `electrical-arc-snap`, `decommissioned-conduit-arc` and `forked-lightning-with-a-late-hill-return`.
  - **Power-up and fire:** `capacitor-charge-up` (pitched down), `energy-blade-ignite`, `power-core-spool-up`, `cinematic-petrol-flare-and-falling-cinders` and `campfire-crackle-loop`.
  - **Stone:** `rock-pile-impact`, `stone-cairn-debris-shifted-under-load`, `stone-cairn-first-piece-gives-way`, `stone-cairn-fragments-land-below`, `stone-cairn-progressive-collapse` and `heavy-crunch-under-falling-weight`.
  - **Whooshes:** `arcade-supersonic-pass-open-air-departure`, `arcade-supersonic-pass-camera-pass-and-tail` and `arcade-rocket-camera-pass-and-tail`.
  - **Contact (14.1 s):** `steel-parry-and-release`.
  - **Impact 1 (14.2 s):** `deep-quarry-explosion-rock-slap`, `close-concussion-wave` and `cinematic-c4-pressure-front`.
  - **Shockwave (15.0–16.2 s):** `sonic-boom-doublet-over-open-water`, `thunder-isolated-rolling-strike` and `concrete-stair-tower-blast-followed-by-falling-debris`.
  - **Fist grind and lock-up:** `energy-blade-hum-loop` (down 12 semitones) and `spark-shower-across-steel-grating`.
  - **Break-through (24.1 s):** `glass-wall-collapse`, `window-glass-shatter` and `close-concussion-wave`.
  - **Impact 2 (24.7 s):** `close-alley-explosion-concrete-debris`, `deep-quarry-explosion-rock-slap` (down 5 semitones), `sonic-boom-doublet-over-open-water` and `cinematic-c4-pressure-front`.
  - **Pillar of light:** `jet-interior-takeoff-rumble` (down 4 semitones) and `thunder-isolated-rolling-strike`.
  - **Aftermath:** `explosion-through-plate-glass-shower` (slowed to 0.6x), `debris-falling-after-a-distant-blast` and `distant-blast-roll`.

The score (pads, choir, brass, taiko, string tremolo, risers, heartbeats) is synthesized in code, with a synthesized sub-bass under both impacts. Before the hit, everything drops to near-silence for the slow-motion windup.

The picture is entirely code. I didn't use subagents or other models, and didn't publish anything.

## Rebuild

Run everything from this folder. You need:
- **Python with these libraries:** skia-python, opencv-python, numpy, scipy and soundfile. The original used Python 3.14 with skia-python 144.1, OpenCV 5.1, numpy 2.5, scipy 1.18 and soundfile 0.14.
- **ffmpeg** on PATH.
- **Node 22.12+** and a checkout of [Lumina SFX](https://github.com/LuminaBench/lumina-sfx). The original used v1.5.0, commit `81939e5`.

```sh
# 1. Render the 38 Lumina sounds into sfx/ (bash; on Windows use Git Bash)
LUMINA=/path/to/lumina-sfx bash src/lumina_render.sh

# 2. Mix the soundtrack -> out/audio_final.wav and out/lumina_cue_sheet.txt
mkdir -p out && cd src && python audio2.py

# 3. Render the 840 frames with the hang-proof renderer (18 workers, 150 s per-frame timeout)
python render_frames.py ../frames 18 150 && cd ..

# 4. Encode the picture, then mux the sound
ffmpeg -framerate 24 -i frames/f%04d.png -c:v libx264 -preset slow -crf 14 -tune animation -pix_fmt yuv420p -r 24 out/video_final_noaudio.mp4
ffmpeg -i out/video_final_noaudio.mp4 -i out/audio_final.wav -map 0:v -map 1:a -c:v copy -c:a aac_mf -b:a 320k -ar 48000 -shortest -movflags +faststart out/impact_scene_v2.mp4

# 5. Check flashes
cd src && python flashes.py ../out/impact_scene_v2.mp4
```

`aac_mf` exists only in Windows builds of ffmpeg. With another AAC encoder, re-measure the true peak, because ffmpeg's built-in `aac` pushed it to +0.3 dBTP.

Single frames: `cd src && python render.py frames 380,500 ../tmp/review`.

These steps were checked before publishing on a clean copy of these files:
- **Sound:** steps 1 and 2 produced an `audio_final.wav` that matched the original sample for sample, and an identical cue sheet.
- **Picture:** two frames rendered with `render.py`, 380 and 500, were pixel-identical to the original frames.
