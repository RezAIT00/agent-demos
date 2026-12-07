# DRAWN SWORDS: notes

60.0 s, 1,440 frames at 24 fps, 1920x1080, no words anywhere.

**The law:** only a held clash or an opening eye can change how the world is drawn.

> *Added by the coordinating session:* without the time this build sat waiting in the shared GPU queue with none of its own jobs running, the generation time is **2 h 13 min** (4 h 42 min wall clock from the task message to the final reply, minus 2 h 28 min of queue waits). See [`generation.json`](generation.json).

## What was built

- `index.html`: one self-contained page. The only outside dependency is three.js 0.170.0 through an
  import map. `window.DURATION` is 60, `window.renderAt(t)` draws the frame for time `t` and depends
  on nothing but `t` (see the determinism check for the one exception in pixels). Opened normally it
  plays the picture; the sound is in the MP4 and the WAV.
- `src/`: geometry, fighters, faces, eyes, effects, choreography, compositing. `tools/build.mjs`
  joins it into `index.html`.
- `tools/`: headless capture (Chrome DevTools protocol into ffmpeg), the numpy synthesiser, the
  checks, the sheets.
- No image, video, audio, font or model files are loaded, and no generative models were used.

## How a frame is rendered

1. The ridge, grass, boulders, gate, pine, peaks and both fighters are real geometry. Each style draws
   a G-buffer of it at 2x supersampling.
2. Sky, cloud sea and the canyon cut into it are ray-marched per style.
3. A per-style surface and line shader turns that into a picture. The painted style adds a brush-dab
   pass; ink makes screentone and hatching; woodblock makes flat blocks, bokashi and grain.
4. World-space effects (leaves, stone, dust, blade trails, rings), then a 2D overlay (bursts, focus
   lines), then depth of field and bloom where the style has them.
5. During a switch, two complete renders are live and are divided by a real plane through the contact
   point (clash) or by an ink edge growing from the iris (eye).

Eyes in close-up use their own stage: eyeball, refracting cornea over an iris with depth, individual
lashes, wet tear line, and the opponent drawn into the reflection.

Rebuild:

    node tools/build.mjs
    node C:/demos/_gpu/turn.mjs --name drawn-swords -- node tools/capture.mjs 0,1,2,3,4,5
    python tools/audio.py && python tools/audio_report.py
    node C:/demos/_gpu/turn.mjs --name drawn-swords -- bash tools/deliver.sh
    node C:/demos/_gpu/turn.mjs --name drawn-swords -- python tools/checks.py

## Hit list

| clash | frame | time | what happens |
|---|---|---|---|
| C1 | 264 | 11.00 s | first contact, grass and leaves |
| ticks | 288, 300, 312 | 12.0-13.0 s | three light parries, no switch |
| C2 | 336 | 14.00 s | B stops a leaping cut one-handed |
| **C3 (hero 1)** | 552 | 23.00 s | ridge cracks, the cloud sea is cut into a canyon |
| C4 | 768 | 32.00 s | A is thrown into the air |
| **C5 (hero 2)** | 948 | 39.50 s | the gate is cut, a printed wave rises |
| C6, C7, C8 | 1104, 1128, 1146 | 46.0-47.8 s | the exchange accelerates |
| C9, C10, C11 | 1160, 1172, 1184 | 48.3-49.3 s | the cuts stack |
| **C12 (hero 3, biggest)** | 1272 | 53.00 s | the frame shatters into seven styles of one instant; 52-frame hold |

Big clashes have three held impact frames (552-554, 948-950, 1272-1274).

## Eye-openings

| | lids start | time | what opens |
|---|---|---|---|
| E1 (hook) | 33 | 1.38 s | A's eye, with B in the iris |
| E2 | 444 (snap) | 18.50 s | B's dot eyes become serious ones |
| E3 | 677 | 28.21 s | A's eye; ink floods from the pupil |
| E4 | 866 (pop 871) | 36.08 s | cartoon eye-pop on stalks |
| E4b | 912 | 38.00 s | A forces their eyes open |
| E5 | 1214 | 50.58 s | both, split screen, each iris holding the other in another style |

`eyes_sheet.png` shows every one frame by frame.

## Style switches

| first frame | both live until | from → to | trigger |
|---|---|---|---|
| 46 | 70 (radiates) | ink → painted | E1 |
| 266 | 281 (plane sweeps 274-281) | painted → sakuga | C1 |
| 338 | 352 (346-352) | sakuga → deadpan | C2 |
| 452 | 470 (radiates) | deadpan → serious | E2 |
| 556 | 573 (566-573) | serious → sakuga | C3 |
| 680 | 704 (radiates) | sakuga → ink | E3 |
| 770 | 785 (778-785) | ink → cartoon | C4 |
| 918 | 934 (radiates) | cartoon → sakuga | E4b |
| 954 | 975 (966-975) | sakuga → woodblock | C5 |
| 1105 | 1119 | woodblock → serious | C6 |
| 1129 | 1143 | serious → cartoon | C7 |
| 1147 | 1159 | cartoon → ink | C8 |
| 1161 | 1200 | ink → deadpan | C9 (stacked) |
| 1173 | 1200 | deadpan → painted | C10 (stacked) |
| 1185 | 1200 | painted → sakuga | C11 (stacked) |
| 1200 | 1247 | split: sakuga and serious | E5 |
| 1248 | 1271 | split: painted and woodblock | the last rush |
| 1272 | 1324 | all seven, as shards | C12 |
| 1325 | end | painted, night | the shards fall |

E4 (the eye-pop) deliberately changes nothing. `style_switch_sheet.png` shows every switch frame by
frame.

## "Way more 3D": test frames and critique

Early look tests of the 3D world in six styles were rendered before choreography began. The three
frames the owner asked for are saved in `tests_3d/` from the finished build, so they are proof of the
result rather than a gate I stopped at before animating. The 3D character sheet is
`character_sheet.png`.

- **Low angle past a blade** (`tests_3d/low_blade.jpg`): B's back and raised blade fill the near
  field, A is small and low beyond, the mountain and clouds fall out of focus. Critique: the near
  fighter still reads as a jointed figure, with tube sleeves and a simple neck.
- **Orbit mid-clash** (`tests_3d/orbit_clash.jpg`, four moments of one hit-stop): gate, rocks and
  fighters move against each other, so the space is unmistakable. Critique: the sword contact is small
  in frame once the orbit pulls out.
- **Eye close-up** (`tests_3d/eye_closeup.jpg`): lids wrap a ball, the iris sits under the cornea, the
  highlight and reflection move differently from the iris. Critique: the skin around it is smoother
  than the eye.

Verdict: the world and camera are clearly 3D; the weakest part of "way more 3D" is the fighters'
anatomy, not the space.

## Critique passes

1. **First full capture.** The sword-draw insert was unreadable, the canyon wide had the fighters out
   of frame and the canyon looked like ice, the kneel read as sitting. Reframed the insert and the wide,
   made the canyon walls billow, replanted the kneel on the sword.
2. **Weakest style and eye.** The painted style looked like a soft 3D game: added the brush-dab
   renderer. The eye-pop was small: made it bigger. A static woodblock hold, a distant last rush and a
   missing moon were fixed.
3. **Weakest clashes and eye.** Clash bursts sat over the faces for up to 16 frames (worst: C5); they
   now collapse to a small glint within 5 frames. C1 barely registered: bigger two-colour burst and
   focus lines. The eye-pop read as goggles and left the frame: longer stalks, three-quarter camera.
   The cartoon sun showed a single ray: fixed.
4. **Full-size inspection.** The deadpan shard that crosses B's head was torso-sized and looked like a
   pasted card: now a head-sized tumbling shard. The ink style drew the cloud canyon as a smooth grey
   gradient: now tone and hatching. Dust puffs read as boulders: flattened, lighter line (better, not
   solved). In the last shot B's head was a blank ball (the brush pass erased the dot eyes) and the cut
   ponytail sank into the ground, leaving a brown lump: the dots are now drawn over the brush pass and
   the hair lies flat on the grass with its tie.

Earlier checks also failed once and were fixed: changes of orchestra were masked by ducking (they got
their own accent bus), and one second around C3 held four flashes (impact frames are now held, not
alternated).

## Checks

All reports are in `checks/`.

| check | result |
|---|---|
| sync | PASS. 15 clashes and 16 orchestra changes within 0.10 frames of the picture; a copy delayed by 2 frames fails 31 of 31 |
| flashes | PASS. At most 3 general flashes in any second (at the limit, around C3), at most 1 red |
| luma | PASS. No blank or black frames outside the impact frames; darkest frame 549 (44.9 of 255) |
| decode | PASS. Both MP4s decode without errors: 1,440 frames, video and audio 60.000 s |
| text, assets | PASS. No text calls, fonts or asset loading in the code; no lettering seen in full-size frames |
| sound | PASS. See below |
| determinism | 9 of 10 sampled frames bit-identical across render order. The shatter (1272-1324) varies by up to 8 of 255 on under 0.1% of pixels, along shard edges, even between two fresh renders |

Flashes: the detector counts pairs of opposite swings over a quarter of the frame at 192x108. It is
not a certified photosensitivity tool.

Delivered video: H.264 High, 1920x1080, yuv420p, CRF 16 (29.6 Mbit/s, 222 MB); AAC set to 320 kbit/s,
which the encoder filled at 283 kbit/s, 48 kHz stereo. The X copy is 8.2 Mbit/s, 62 MB.

## Sound

One theme in D minor at 120 BPM, ending in D major, synthesised in numpy (`tools/audio.py`). It is
re-orchestrated on each switch frame: strings, flute and piano (painted); drums, plucked guitar, bass
and brass (sakuga); taiko, bamboo flute and pluck (ink); tuba, xylophone and pizzicato (cartoon); toy
piano (deadpan); strings, brass and choir (serious); koto, taiko and clappers (woodblock).

Measured on `soundtrack.wav` (details and plots in `audio_report/`):

| measure | value |
|---|---|
| integrated loudness | -14.1 LUFS (the same in both MP4s) |
| true peak | -1.7 dBTP in the WAV, -1.6 dBTP in the MP4s |
| loudness range | 5.6 LU |
| clipped samples, DC offset | 0, 0.000000 |
| short-term loudness | -20.5 min, -15.0 median, -9.6 max LUFS |
| largest short-term change within 1 s | +4.3 dB, -4.2 dB |
| L/R correlation, mono fold-down | 0.776, -0.52 dB |
| longest steady tone above 2 kHz | 0.32 s at -48 dBFS (0.73 s counting down to -66 dBFS) |
| largest 2-5 kHz bump | +1.3 dB |
| octave bands against pink noise | 63 Hz +1.0, 125 +0.3, 250 +0.9, 500 +1.0, 1 k -2.3, 2 k -10.1, 4 k -16.9, 8 k -27.9, 16 k -47.8 |

The 0.73 s figure is above the 0.5 s target only for a tone about 50 dB below the programme. Whether
the soundtrack is pleasant is a matter for ears: these numbers rule out harshness, not dullness.

## Build time

About 4 hours 45 minutes of wall clock in one session, including waits in the shared GPU queue. The
change of direction to full 3D arrived about 40 minutes in; the 2D work before it was set aside.

## My own calls

- Ticks never change the style, and the rubber blade "cannot cut": A has to force an eye open.
- C9-C11 stay open far longer than the 4-12 frames of the other cuts, so that they pile up.
- Impact frames are held for three frames instead of inverting back and forth, to stay inside the
  flash limit.
- The thumb-on-the-guard insert looks from across the line of action. Only the hilt is in frame.
- After the shatter B's face stays deadpan, as if one shard never left.
- The cloud sea is a ray-marched height field, which is what lets a slash cut a canyon in it.

## Honest weak spots

1. **The kneel (f624-671).** A's drop after the biggest hit so far is the flattest beat in the film.
2. **The stacked flurry (f1161-1199).** Four styles, short holds and moving cuts: it reads as noise on
   first viewing, which is only partly intended.
3. **Fighters in medium shots (e.g. f270-287).** Tube limbs, simple hands, and B in rear three-quarter
   has next to no face. They look more like well-dressed mannequins than drawn characters.

Also: figures get very small in the pull-backs; B's face is androgynous; dust puffs in the wide shots
look like white pebbles; the music has been measured, not listened to by anyone.

## References

No web searches were made and nothing was downloaded. The styles come from general knowledge of the
traditions: gouache background painting as in Japanese hand-painted animation, sakuga impact frames
and smears, manga inking and screentone, American squash-and-stretch cartoons and their eye-pop take,
deadpan gag manga, gekiga hatching, and Edo-period woodblock printing (flat blocks, bokashi, mie
poses). No existing work, character or shot was copied.

## Temporary files

The capture chunks, browser profile and test renders are deleted. `.tmp/` keeps the music stem that
the sync audit reads, some small review images and patch scripts, the set-aside 2D sources, and
`.tmp/t/` (14 MB of early test renders), which I meant to delete: Claude Code's removal safety check
refused that command, and I did not work around it.
