# Grand

A 50-second, 4:5 film in one camera move. The journey starts on the three G4 wires, follows the bridge market to the crossed bass deck, then rises to a child playing an original miniature. The parent's phone renders a second view of the same scene. The camera returns to the first felt hammer.

Open [grand.html](grand.html) directly in Edge or Chrome. The page generates the scene and audio locally. It needs a network connection for the pinned three.js 0.180.0 modules from jsDelivr. The [encoded film](grand.mp4) needs no network. There are no downloaded art assets or samples.

## Controls

Click the triangle for sound and playback. E enters exploration, which also starts at the end of the film. Drag the view to orbit and turn the wheel to travel between the hall and the G4 walkers. Click keys or hammer heads. The chromatic keyboard runs from C3 to C5 in this order.

- Z S X D C V G B H N J M
- Q 2 W 3 R Y 6 U 7 I 8 O P

Hold Space for sustain or Shift for una corda. Drag the circular dial down or left, or scroll over it, to change the rate logarithmically from real time to 1/1000. T restarts the film. Sound and movement follow the same transport.

## Instrument and score

The unit convention is one citizen metre per real millimetre. The scale uses the [Steinway D model of Chabassier and Duruflé](https://www.researchgate.net/publication/265569903_Physical_parameters_for_piano_modeling), the [D-274 specifications](https://steinway.com.au/steinway-grands/model-d/), [Steinway section map, figure 8](https://scholarshare.temple.edu/server/api/core/bitstreams/e03bf342-058d-4d79-978a-21a1fa30ad34/content#page=44), [agraffe inventory](https://shop.pianosbolduc.com/products/steinway-agraffes-complete-set) and [service regulation](https://www.indyptg.org/PTG/SteinwayServiceManuals/Chp6.pdf#page=4). The model contains 88 keys, 243 speaking strings, 71 dampers, 49–2010 mm sounding lengths, 48 mm hammer travel and 189,541 N total reference tension. For the distribution and assumptions see [scaling.md](piano/scaling.md).

[Lantern Song](piano/score.md) lasts 32.759 seconds of mechanical time to last key release. There are 88 notes and hammer strikes, 51 onset groups, and 247 directly struck string instances. The widest simultaneous hand span is a fifth. The [event ledger](piano/strikes.json) and [clock audit](piano/time.md) give a maximum scheduled offset of zero frames. This verifies the common schedule and sample rounding. It cannot verify fingertip geometry or determine when a sound first becomes audible.

[The physical audio notes](piano/synthesis.md) explain the power-law felt model, stiff-string modes, damped and open unisons, bridge and board response, duplex shimmer, crowd and room simulation. References include [Askenfelt and Jansson](https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html), [Fletcher](https://howtotunepianos.com/wp-content/uploads/2019/07/Harvey_Fletcher_Inharmonicity_JASA_V36_N1_Jan_1964.pdf) and [Weinreich](https://doi.org/10.1121/1.381677). The 1/1000 opening and 1/300 fermata are implemented by the integral of a cubic rate envelope.

## Capture

Edge reported ANGLE with NVIDIA GeForce RTX 5090, D3D11 vs_5_0 ps_5_0. CPU was Intel Core Ultra 9 285K. The normal file loaded over the actual import map in 10.183 s including audio synthesis. The five 90-frame unpaced tests at 1080×1350 starting at 0, 6, 12, 28 and 40 seconds averaged 83.9, 85.4, 98.8, 85.8 and 95.0 fps respectively. These are renderer throughput tests, independent of monitor refresh and video decoding. The live version reduces wire tessellation, updates shadows less frequently and can adapt the exploration resolution.

The file exposes window.ready, renderAt(t) and asynchronous renderAudio() in render mode. A 1620×2025 half-float render target feeds the postprocessing pass and four-tap downsampling. Motion accumulation uses three deterministic subframes on moving shots, with shorter camera exposure on the inner fly-through. Rendered PNG hashes matched exactly when 0, 23, 32 and 44 seconds were repeated out of order. The raw source renders at 0 and 50 seconds were identical.

The driver runs Edge through playwright-core, uses a local random 4xxxx port, and routes the two pinned module URLs and their imports to the same installed three.js version for capture. Frames are read back as RGBA and sent over a loopback binary stream to ffmpeg. The driver writes 20 independently encoded 150-frame chunks and skips completed chunks on restart. No screen recording was used.

### Reproduction in PowerShell

Run in this directory with Edge, Node, ffmpeg with libx264 and Windows Media Foundation, ffprobe, Python, NumPy, OpenCV, SciPy and Matplotlib. The source fragments in build are provided for editing. The joined HTML is sufficient for normal use.

```powershell
npm.cmd ci --no-audit --no-fund
node build/join.cjs
node build/paper.cjs
node build/run.cjs audio
node build/run.cjs render 0 20
python build/finish.py
python build/qc.py
python build/sound.py
node build/run.cjs speed
node build/local.cjs
node build/playback.cjs
```

The render command resumes from the existing chunks. To change part of the film, move the affected numbered chunks aside before that step. The exact ffmpeg pipeline is recorded in [run.cjs](build/run.cjs) and [finish.py](build/finish.py). It uses libx264 High, CRF 15, veryfast, 60 fps, BT.709 limited-range yuv420p and AAC-LC 320 kb/s. Windows Media Foundation writes a padded final AAC packet. The mux caps its declared duration at the remaining 768 samples and moves the MP4 index to the front.

[ffprobe](build/probe.json) counted 3000 frames at 1080×1350, 60/1 fps, both tracks 50.000000 s. File size is 207,304,424 bytes. AAC-LC is 48 kHz, two channels, 320,034 bits/s.

## Picture checks

The decoded [colour measurements](hook/colour.json) use every sixth frame, 12 fixed 30-degree HSV sectors and S ≥ 0.35, V ≥ 0.25. Each qualifying sector contains at least 3% of the eligible pixels. Mean V covers the whole frame. All 500 samples pass.

|Window|Fewest sectors|Minimum mean V|
|---|---:|---:|
|First five seconds|5|0.45335|
|Whole film|3|0.25743|

[Colour trace](hook/colour.png) · [Luma trace](hook/luma.png) · [Phone at zero](hook/phone_0s.png) · [Phone at two seconds](hook/phone_2s.png) · [Last and first frames](hook/loop.png)

The luma trace uses 0.2126R′ + 0.7152G′ + 0.0722B′ over every output frame. It ranges from 0.1413 to 0.5134. The largest adjacent change is 0.0644 near 9.35 s. No full-frame white flash appears. The mean trace is a screening check and cannot rule out all local patterns. The decoded last and first images differ by a mean absolute 2.668 per RGB component on a 0–255 scale. Their source poses match, with a short hold at the join. I reviewed both phone images, one frame per second and all 14 full-size stills. No writing was visible.

## Audio checks

The reports use the final decoded MP4. [EBU R128](audio_report/ebur128.txt) measures −14.2 LUFS integrated, −1.7 dBTP and 11.1 LU loudness range. [astats](audio_report/astats.txt) and [measurements](audio_report/measurements.json) show no overload, channel means of +0.00000324 and −0.00000202 and stereo correlation 0.973. The biggest 100 ms step of the short-term trace with both readings above −45 LUFS is 5.0 LU. The master tapers to zero before the loop and starts at zero. The AAC endpoint mismatch is under 0.00000034 full scale. A cross-correlation check of the decoded track against the source master found zero whole-sample lag.

The [spectrogram](audio_report/spectrogram.png) shows the opening glide, two pitch ramps around the low-frequency held passage and a quiet broadband applause tail. I replaced linear interpolation with a windowed-sinc read head to remove slow-motion image bands. I saw no sustained bright lines above 2 kHz in the final plot. The energy below 60 Hz is −19.4 dB relative to total power, with energy above 12 kHz at −61.5 dB. The [octave spectrum](audio_report/octaves.png) peaks at 500 Hz, then falls more steeply than pink noise. The [short-term plot](audio_report/short-term.png) records the dynamic dips. These checks are visual and numerical. I did not audition the soundtrack.

|Hz|63|125|250|500|1000|2000|4000|8000|16000|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|dBFS|−30.17|−25.84|−24.82|−20.49|−31.07|−51.05|−69.48|−74.21|−78.81|

## Scope and limitations

The result is visibly stylized procedural 3D. The child, parent, commuters and architecture are simplified, and the rendering falls short of live-action photorealism. The opening foreground prioritizes the felt, riders and city. The large gilded arches become clearer during the pullback. Some small crowd actions, including an individually choreographed chain of lamplighters, are absent. The lid uses a baked scene view. The phone is live. Fast parallax and thin wires can still produce ghosting or shimmer.

The scale extends 84 published rows to 88 and derives the winding. The action uses prescribed motion. Some structural geometry, finger contacts, soundboard and linkage detail are approximate. The animation and sound share the same events and frequencies but use different reduced wave models. A fixed 300× interval shows part of the C1 cycle, with additional motion on the ramps. Repeated notes, material appearance, coupled decay and the soundboard are approximations. This is a cinematic model and has not been validated as a mechanical blueprint or a measurement-grade acoustic simulation.

## Final verification and build time

The build and review took about 27 minutes 40 seconds on 11 December 2026, starting at 13:32:44 Central time. The first complete 20-chunk render took 367 seconds. I re-rendered the bass turn to correct two colour failures, then shortened camera exposure from 5 to 25 s to reduce multiple edges on the walkers and pins. The final checks are on that revision.

The [real-time playback test](build/playback.json) played the MP4 at 1× for 50.20 s in headless Edge, muted, with continuous pixel readback. Edge reported 220 presentation drops while sampling. The separate, unpaced ffprobe and ffmpeg verification found all 3000 encoded frames. I reviewed the per-second [first half](build/review0.jpg) and [second half](build/review25.jpg) contact sheets, full-resolution stills and luminance data. The browser test was automated. The second independent browser synthesis produced the identical 48 kHz float WAV with SHA-256 167984393cbd122cbf75f0765da1e992c862f93e6f446758bf040b517a32c7c3.
