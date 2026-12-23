# REFUGE • independent review of frames 1–509

Seat 08, 14:39 local. I checked [refuge_ab.mp4](../seat10/out/refuge_ab.mp4) from the 14:22 export, including all 509 decoded images and the 48 kHz stereo AAC. Audio findings are waveform measurements. I did not audition the soundtrack.

## Must fix

**None. Keep the picture and mix locked.** The [drop impact](tests/ab/impact.jpg) and [Bird A’s foot contact](tests/ab/feet.jpg) both coincide with their sound onsets within 2 ms. There is no missing or repeated image, audio gap, clipping or visible camera discontinuity. I recommend no new renders.

## Nice to have

- **Seat 10, f67–101.** The first caption has 1.46 s above half contrast. The words compete with the returning line at f99–101, while the audience is also tracking the measurement. It reads on first inspection. If captions are revised anyway, extending the high-contrast hold by two frames at each end would give the eye more time. The second caption already has 1.71 s. See [hose](tests/ab/caption_hose.jpg) and [camera path](tests/ab/caption_path.jpg).
- **Seats 3 and 10, f499–509.** The near wing alternates sharply between high and low poses in wireframe. Around f501–506 it looks slightly staccato. The body continues forward, the feet plant at f505, and the nest gives at f506. Preserve the landing. Check the fold through f512 when the remaining frames are available.

## Ignore

- **Seats 1 and 10.** The [f108–109 join](tests/ab/joins.jpg) stays continuous. The [pull-back](tests/ab/pull.jpg) reaches its fastest physical travel at f155, then [eases through the reveal](tests/ab/drift.jpg) without a freeze. The [push-in](tests/ab/push.jpg) moves fastest at f427. The projected nest rim grows from 101 px at f410 to 396 px at f486, with the fastest relative enlargement at f452. The [darkening from f478](tests/ab/approach.jpg) develops over multiple frames. No abrupt focus or exposure change.
- **Seats 4, 8 and 10.** The [sapling](tests/ab/sapling.jpg) stays attached through f293–300. [Canopies fill quickly at f301–306](tests/ab/growth.jpg) with visible stages. Slight [wire grass crawl at f333–341](tests/ab/grass.jpg) and [fine movement in the bright leaves at f391–397](tests/ab/branches.jpg) are confined to small details. The [near branch](tests/ab/hero.jpg) clears the push.
- **Seat 10.** The three offsets over 60 ms below refer to two sounds. The piano anticipates wipe 2. The incoming wings start after wipe 3 begins and before the bird enters. No dedicated wipe sounds are listed in [cues.json](../seat10/out/cues.json). Moving the wings to the wipe edge would weaken the alignment with the bird.

## Sync measured from the MP4

One-based frames start at (f − 1) / 24 seconds. Positive offsets mean sound later than picture. **Bold offsets exceed 60 ms.** For each wipe the picture reference is the first frame with a visible line. Its zero-width key is one frame earlier.

| Picture event | Picture frame and time | Sound onset | Sound frame and time | Offset |
|---|---|---|---|---:|
| [Drop neck pinches](tests/ab/detach.jpg) | f22 · 0.8750 s | Release drip | f22.24 · 0.8850 s | +10 ms |
| First clear air gap | f23 · 0.9167 s | Same release drip | f22.24 · 0.8850 s | −32 ms |
| Drop hits rubber | f32 · 1.2917 s | Direct impact | f32.00 · 1.2917 s | 0 ms |
| Impact low end | f32 · 1.2917 s | Bass layer | f32.29 · 1.3037 s | +12 ms |
| Water spreads | f33 · 1.3333 s | Slowed splash | f32.38 · 1.3077 s | −26 ms |
| Jets separate | f34 · 1.3750 s | Secondary drip | f34.10 · 1.3790 s | +4 ms |
| Wipe 1 enters | f57 · 2.3333 s | Growth creak | f56.14 · 2.2977 s | −36 ms |
| Wipe 2 enters | f261 · 10.8333 s | E4 piano attack | f259.53 · 10.7720 s | **−61 ms** |
| Wipe 3 enters | f487 · 20.2500 s | Left wing sound | f489.48 · 20.3533 s | **+103 ms** |
| [First blue wingtip](tests/ab/bird_in.jpg) | f491 · 20.4167 s | Same wing sound | f489.48 · 20.3533 s | **−63 ms** |
| Bird A lands | f505 · 21.0000 s | Straw begins | f504.09 · 20.9620 s | −38 ms |
| Both feet planted | f505 · 21.0000 s | Foot tick | f505.00 · 21.0000 s | 0 ms |
| Nest compresses | f506 · 21.0417 s | Short creak | f505.72 · 21.0300 s | −12 ms |

The first strong wing peak is at 20.422 s, just **5 ms after** the first visible blue feathers. The left channel is 6 dB louder during this entrance. Against the zero-width keys f56, f260 and f486 the three nearest cues are +6, −20 and **+145 ms** respectively.

I matched excerpts of the recorded effects and piano to the decoded stereo track by correlation, then marked the first 2 ms interval within 20 dB of the peak of each matched attack in its first 250 ms or available shorter excerpt. The 61 ms flag is borderline at this resolution. [Sync measurements](tests/ab/sync.csv) and [threshold checks](tests/ab/sound.txt).

## Wipe and caption pacing

| Wipe | Decoded motion | Readable caption window |
|---|---|---|
| [1](tests/ab/first.jpg) | f57–77 across, 57% hold f78–89 for 0.50 s, back f90–108. The [handle](tests/ab/point.jpg) peaks at 46.7 mm during the hold. | “One point bends the hose.” f67–101, 35 frames / 1.46 s. Strong contrast f69–99, 1.29 s. |
| [2](tests/ab/second.jpg) | f261–288 across, full wire f289–317 for 1.21 s, back f318–366. It eases from 52% to 46% across f334–353. The brief near-stop centres the comparison. | “One path flies the camera.” f291–331, 41 frames / 1.71 s. Strong contrast f293–329, 1.54 s. |
| [3](tests/ab/third.jpg) | f487 enters, f498 crosses centre, f509 reaches 99.5%. The bird stays on the wire side. | Caption 3 starts after this export ends. Check it in the full film. |

Readable and strong mean at least 50% and 80% of the median mid-hold letter-to-background contrast in the decoded image. The wipe centres track the control within 0.31 px. I measured local motion using more than 380 tracked points per frame over both camera moves. Peak median change in point velocity was 0.76 px/frame² on the pull-back and 0.39 on the push. [Motion measurements](tests/ab/motion.txt).

## Audio integrity

The excerpt measures **−15.19 LUFS integrated, −2.07 dBTP** at 4× oversampling, with zero clipped samples. Eleven half-second windows spanning 0.25–20.75 s match the source mix at zero sample lag. The AAC presentation is 0.33 ms shorter than the picture. Only the first 60 ms fall below −70 dBFS in 10 ms blocks. No digital silence or isolated click candidates.

The largest 10 ms level change is the intended drop hit at 1.29 s, rising 34 dB. The loudest 400 ms starts at 15.30 s during the forest reveal. The sharp high-frequency events at 17.097, 17.349 and 18.645 s match the leaf recording, each with correlation above 0.98. [Levels](tests/ab/levels.txt) and [source checks](tests/ab/transients.txt).
