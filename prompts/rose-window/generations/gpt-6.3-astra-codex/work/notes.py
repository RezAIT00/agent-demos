from pathlib import Path
import json,datetime,hashlib
read=lambda p:json.loads(Path(p).read_text(encoding='utf-8-sig'))
p=read('work/probe.json')
video,audio=p['streams']
live=read('work/live.json')
gpu=read('work/gpu.json')
pback=read('work/playback.json')
det=read('work/determinism.json')
sky=read('work/records.json')
colour=read('hook/colour.json')
loop=read('work/loop.json')
filesize=int(p['format']['size'])
mask=colour['frames']
lufs=Path('work/ebur128.txt').read_text().strip()
duration=datetime.datetime.now()-datetime.datetime(2026,12,11,13,33,9)
assert len(mask)==400 and all(x['passed'] and x['bins_over_3pct_all_pixels']>=(4 if x['frame']<300 else 3) for x in mask)
assert hashlib.sha256(Path('rose-window.html').read_bytes()).hexdigest()==det['html']
assert video['nb_frames']=='2400' and audio['duration']==video['duration']=='40.000000'
report=f"""# Rose Window

A camera starts on the canal of a miniature city, rises toward the coloured glass, descends through a gate and under four bridges, then looks back over the city at sunset. The moon and dawn return the camera to the canal. There is no typography in the image. The clock faces have dots and hands.

## Files and playback

Open [rose-window.html](rose-window.html) in Edge or Chrome with WebGL 2 and network access to jsDelivr for Three.js 0.180.0. The import map is the only runtime dependency. All meshes, surface patterns, glass, ephemeris tables and sample synthesis are in the HTML. [rose-window.mp4](rose-window.mp4) is the finished offline film. The stills directory contains fourteen full-resolution PNGs.

| Control | Action |
|---|---|
| Play icon | Start the film with sound |
| Space | Pause or resume |
| T | Restart the film |
| E | Explore, or leave street flight for orbit |
| Drag and wheel | Orbit and zoom |
| Up and Down | Move the clock in five-minute steps |
| Left and Right | Shift the date by one day, or fourteen with Shift |
| Click in the nave | Drop to the floor under the pointer |
| WASD and mouse | Fly and steer, with Shift for speed and the wheel for elevation |

The page enters exploration after playback. The film uses the audio clock. Street flight in exploration is a free camera, with bounds on the nave and floor height. It can pass through miniature structures. Click picking intersects the floor and steps, so an elevated town on a pier needs manual steering. The fixed film route was reviewed visually and checked against the town meshes.

## Coordinates and scale

The scale is 1 to 200. A person is about 8.5 mm high, and a tall townhouse is about 70 mm. The camera moves continuously. From 16.08 to 24.13 s it flies **{sky['distance']:.4f} m** over the floor, representing {sky['distance']*200:.1f} m across town. The distance is the sum of XZ displacements sampled at 600 Hz. The peak angular speed of the optical axis was {max(sky['speed']):.2f} degrees per second in the same survey.

| Quarter | Location and construction |
|---|---|
| Bell and canal | East floor near X −0.863, Z −7. A clock tower, wedding bridge, rising paper lanterns and punts straddle a ribbon of water. |
| Hanging streets | Clustered pier drums with rings of houses and timber supports. The north-east drum carries spiral galleries and a cable car. |
| Harbour | The lowest chancel step near Z −1. A three-level race falls by the mill and square-rigged ships. |
| Labyrinth | Concentric waterways on the inlaid pavement around X −2, Z 3, with breaks, cross bridges and a fountain. |
| Crossing | A small twin-towered church, striped awnings, fish, cloth, fruit, a flower basket, a fountain, a raised portcullis and the main street. Children follow a dog past the stalls. A smith works by the gutter. The flight begins at Z 1.073. |
| Choir and memorials | Oak benches support shops and boats. Fruit trees and small houses cover the tombs. |
| Western nave | Districts flank a sinuous river, with orchards, mills, towers and a small fair. |

During the flight, a separate check tested the optical centre at 1,933 times against 83,782 nearby oriented bounding boxes in the fully raised town. It followed the main translations for boats, pedestrians, carts, birds and the dog. No sampled position lay inside a box. The closest approach was 0.475 mm as the camera passed the washing line at 18.697 s. This check omits small limb motions, variable rise heights, rotations and the physical size of a lens. See [the measurements](work/clearance.json).

## Sky and projection

The scene is set on 23 September 2010 at 49° N, 0° longitude. [NASA lists full moon at 09:17 UT](https://eclipse.gsfc.nasa.gov/phase/phases2001.html). The solar transit altitude is 40.857°. The three light notes describe [the sky, exposure and loop](light/sun.md), [measured optical sources and fitting](light/glass.md), and [projected geometry](light/projection.md). The fastest clock rate was {sky['max']:,.1f}×. The sampled nominal disc blur spans 2.43 mm to 37.15 cm. The apparent solar direction is corrected by 0.38911° at the seam. The uncorrected positions are recorded separately.

At a 6\u00b0 solar altitude, the ray from the opening canal meets the east wall only 0.74 m above the floor. The central lower lancet supplies its three colours. The high rose is visible above and lights elevated stonework. Western lancets also supply much of the low light at sunset. The town layout is fixed. Its boats and pedestrians run on a separate clock from the sky.

## Capture and checks

The capture used {det['gpu']}. The production scene contains 389,221 generated mesh instances in 607 batches. The water reflects a second rendering of the scene, clipped at the nearest canal surface and distorted by ripples and the motion of the boats. The renderer uses a depth pass, receiver-space glass sampling, a finite source footprint, shadows, ambient occlusion, volume integration, a depth-based lens, two or four temporal samples, fitted ACES and grain. There are no external image, model or audio assets.

Edge loaded the live scene in {live['ready']/1000:.2f} s on this run. The PC's Microsoft Remote Display Adapter runs at 32 Hz and imposes a 32 fps presentation ceiling even when the scene is idle. An uncapped Edge test used the physical RTX 3090. A separate 1080 × 1350 throughput test rendered twelve poses per second of film with a synchronous GPU pixel read after each frame. It averaged {gpu['average']:.1f} frames/s, with {gpu['min']:.1f} frames/s for the slowest group. This measures rendering capacity. Actual displayed fps depends on the active display and browser.

Each of 2,400 video frames calls renderAt(frame/60). Capture renders at 1620 × 2025. A GPU Lanczos-2 pass downsamples to 1080 × 1350 and packs limited-range BT.709 planar 4:2:0. A loopback WebSocket on a random port from 40000 to 49999 carries frames to ffmpeg. Twenty independent two-second chunks are encoded by libx264, High profile, CRF 14, preset fast. Stream-copy concatenation adds BT.709 metadata and faststart. Resumption skips finished chunks. Use an empty work/film directory after any source change.

- ffprobe verified 1080 × 1350, 60/1, 2,400 frames, yuv420p, H.264 High, BT.709 primaries, transfer and matrix. Video and audio durations are 40.000000 s. File size is {filesize:,} bytes.
- AAC-LC is stereo at 48 kHz. The measured average is {int(audio['bit_rate'])/1000:.3f} kb/s. The native encoder undershot its nominal request on this sparse synthetic signal. The mux script uses a higher rate setting and disables several optional coding tools to bring the encoded average to 320 kb/s rounded.
- The final video render took {det['wall_seconds']:.1f} s. The full build and review took approximately {round(duration.total_seconds()/60)} minutes, starting at 13:33 local time on 11 December 2026.
- Repeat renders of 0 s and 21.875 s matched SHA-256 after unrelated seeks. The final raw frame is identical to the opening. After decoding, mean absolute difference is {loop['mean_8bit']:.4f} per 8-bit RGB channel, or {loop['mae']*100:.3f}% of scale.
- Edge played the encoded stream end to end at 1× in {pback['wall']:.2f} s, reporting {pback['totalVideoFrames']} total, {pback['droppedVideoFrames']} dropped by playback and {pback['corruptedVideoFrames']} corrupt frames. The playback test was automated and muted. Visual review used decoded images at every second, full-size stills and the two phone crops. No visible writing was found.

## Hook

[Per-frame values](hook/colour.json) and [the plot](hook/colour.png) use the decoded 1080 × 1350 RGB frames. The 12 hue intervals are 30° wide. Eligible pixels have S ≥ 0.35 and V ≥ 0.25. The primary count requires 3% of eligible pixels. The secondary count requires 3% of all pixels. Brightness is mean V across every pixel.

| Interval | Minimum bins | Minimum bins against all pixels | Minimum brightness |
|---|---:|---:|---:|
| First five seconds | {colour['opening']['qualifying_bins']} | {colour['opening']['bins_over_3pct_all_pixels']} | {colour['opening']['mean_value']:.5f} |
| Entire film | {colour['overall']['qualifying_bins']} | {colour['overall']['bins_over_3pct_all_pixels']} | {colour['overall']['mean_value']:.5f} |

All 400 samples passed both counting methods. See [the opening](hook/phone_0s.png) and [the lift](hook/phone_2s.png) at 432 × 540.

## Score

The original D-major setting has 20 two-second bars. Wave tables supply organ stops, vowels and bowed strings. A circular sample buffer holds the note releases and an eight-delay feedback network with eight seconds of pre-roll. The mid-frequency target of seven seconds comes from the 500 Hz measurement described in [Sound Scattering by Gothic Piers and Columns of the Cathédrale Notre-Dame de Paris](https://www.mdpi.com/2624-599X/4/3/41). It models a space of similar character. The impulse response of the imaginary nave has not been measured.

The town uses tuned partials, filtered seeded noise and distance/pan curves. Quarter effects sample the aperture at their location. Reverberation recedes during the street passage. The [spectrogram](audio/spectrogram.png) shows the main tonal voices below 2 kHz with short higher-frequency environmental textures. The decoded stereo correlation is {read('work/sound-check.json')['corr']:.3f}. The 2–5 kHz band is {read('work/sound-check.json')['2_5_kHz_energy_dB']:.1f} dB relative to total fold-down energy. No prominent sustained upper band or broadband click was apparent in the plot.

Decoded ffmpeg ebur128=peak=true summary

```text
{lufs}
```

## Reproduction

Run these commands in the delivery directory using PowerShell. The helper files in work are build and audit tools. Normal playback needs only the HTML and the pinned Three.js import. The build used Node 25, Python 3, the local Edge installation and ffmpeg 8.1. Python dependencies include pyswisseph, scipy, numpy, matplotlib and OpenCV.

```powershell
npm.cmd ci --no-audit --no-fund
python work/sky.py
node work/build.cjs
node work/audio.cjs
New-Item -ItemType Directory -Force -Path work/film | Out-Null
node work/encode.cjs
& .\\work\\mux.ps1
ffprobe -v error -show_streams -show_format rose-window.mp4
ffmpeg -hide_banner -i rose-window.mp4 -vn -af ebur128=peak=true -f null -
python work/review.py
node work/records.cjs
node work/instrument.cjs
python work/docs.py
node work/clearance.cjs
node work/gpu.cjs
$env:UNCAPPED='1'
node work/live.cjs
node work/playback.cjs
python work/notes.py
```

## Scope and remaining limitations

The result is a stylized procedural miniature. The volume, optics and materials are approximations. Distant houses use simplified geometry and shader details. Figures, boats and the tomb carvings are visibly simplified at close range. The street flight, hanging district, altar town and market are staged for the camera. Some requested vignettes, including working locks, the lamplighter's full route and the ship-loading crews, are absent or suggested with sound and small props. The little church has a coloured floor detail in place of a recursive projection. Most practical lights use emissive surfaces and approximated bounce without independent shadow maps. No claim of full photorealism, calibration of every surface, uninterrupted collision avoidance in free flight or formal photosensitivity certification is made.
"""
Path('NOTES.md').write_text(report,encoding='utf8')

