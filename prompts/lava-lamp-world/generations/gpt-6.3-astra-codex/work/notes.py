from pathlib import Path
import json,datetime as dt,re,wave,numpy as np
def load(f):return json.loads(Path(f).read_text())
p=load('work/probe.json')
a=load('hook/colour.json')
live=load('work/check.json')
play=load('work/playback.json')
qu=load('work/validation.json')
cov=load('work/coverage.json')['counts']
rt=load('work/realtime.json') if Path('work/realtime.json').exists() else None
summary=Path('work/loudness.log').read_text(errors='replace').split('Summary:')[-1]
LUFS=float(re.search(r'I:\s+(-?[.0-9]+) LUFS',summary)[1]);peak=float(re.search(r'Peak:\s+(-?[.0-9]+) dBFS',summary)[1])
with wave.open('work/score.wav','rb') as wav:
 f=np.frombuffer(wav.readframes(wav.getnframes()),'<i2').reshape(-1,2).astype(float)/32768.
jump=abs(f[-1]-f[0])
spectrum=abs(np.fft.rfft(f.mean(axis=1)))**2
energy=10*np.log10(spectrum[80000:200000].sum()/spectrum.sum())
now=dt.datetime.now().astimezone();elapsed=now-dt.datetime.fromisoformat('2026-12-11T13:51:13-06:00')
note=f"""# Lava Lamp World

One self-contained HTML page and a 40-second, 4∶5 movie. The runtime uses Three.js 0.180.0 and the RoundedBoxGeometry addon via the import map. It needs network access to jsDelivr on a fresh load. All scene construction, surface functions, animation and sound synthesis live in the page. No external media, lettering, font or recorded sound is used.

## Watch and explore

Open the HTML and press the central play triangle to start the film and audio. Space pauses or resumes, T starts again, and E or the end of the film enters Explore. Drag to orbit, wheel to zoom, and click a town to track it. Click space around the lamp to pull back. The arrow keys ↑ and ↓ adjust simulated heating between 30 and 40 W in 2 W increments. The upper limit follows the Premier rating. This range is a software control only. Light changes with the setting, and the circulation rate eases toward the ratio of the recomputed thermal cycle periods, 57.18 s at 30 W and 52.86 s at 40 W.

The file also supports ?render=1, window.ready, synchronous window.renderAt(t) and async window.renderAudio(). The latter returns a copy of the complete PCM WAV. Capture mode uses two exposures at t and t + 1/480 s per frame, 1620 × 2025 RGBA pixels, followed by Lanczos resampling. Live display uses a single time sample at 1080 × 1350. A local Chrome run reported an NVIDIA GeForce RTX 4070 Ti via ANGLE D3D11. The file opened in {live['startup']:.2f} s and the opening averaged {live['playing']['fps']:.1f} animation callbacks/s over a moving 1.8 s window. This short headless measurement covers the opening only.

{"The [full live run](work/realtime.json) averaged %.1f animation callbacks/s at 1080 × 1350 with a minimum of %d in one film second. Its 99th percentile frame interval was %.2f ms and its longest interval was %.2f ms. Startup took %.2f seconds including the offscreen glass shader warmup. Chrome entered Explore at the end. These are headless browser timings. Actual presentation depends on the display and other GPU load."%(rt['avg'],rt['min'],rt['frame_interval_ms_p99'],rt['max_frame_interval_ms'],rt['startup']) if rt else ''}

## Model at a glance

The 414 mm Premier reference uses a nominal 40 W A15 bulb. Its manufacturer specifications, material tables, patent, comparable lamp speed and optical data are linked individually in [fluids.md](lamp/fluids.md). The simulation uses a 20 ms step. Wax and carrier densities in kg/m³ go from 996.67 and 992.22 at 40 °C to 978.89 and 983.22 at 60 °C. The rising wax typically reaches 14–15 mm/s and settles at about 8–10 mm/s on its way down. The shared simulation clock spans 52.86 physical seconds over 40 film seconds. The rate varies smoothly from 0.121× to 4.960×.

The scene has five main harbour towns and 30 smaller settlements. A resident is roughly 0.34 mm tall. At 1∶5,000 a 29 mm blob spans 145 metres in the town. Each pair meets at a shared surface. The joining ports have a simulated drainage delay, and the bridge halves separate at 18.6 s. The capillary time uses tension and viscosity. The timing and pairing of the contacts are prescribed.

## World and photography

See [fluid inputs and sources](lamp/fluids.md), [exposure clock](lamp/time.md) and [scene counts](lamp/worlds.md). The film follows two meeting ports, a red-roofed market, the heating coil, a splitting bridge, the winter settlement and a pull through the glass to the bedside. Town seeds create distinct buildings, residents, market stalls, pine trees, docks and tethered ferries. The lens pass takes a depth-weighted spiral sample over a thin-lens circle of confusion with a virtual 4.8 mm sensor, focus distance from the camera target and an effective f/42. Radius is limited for readability. The lighting pass includes depth-based contact shadows, multiscale bloom, an ACES fitted curve, vignetting and deterministic grain.

The result has a stylised miniature quality, particularly in the people, foliage, ships and building templates. It does not achieve photographic realism. The towns are detailed at their closest passes. The outer islets and distant architecture use reduced detail. The extended street passages include the port, market, bridge deck and winter avenues. People's size changes substantially even during those passes. Some motions and occlusions are rapid, especially around the coil. Traffic can intersect. The source of heat and light is modelled below the pool. Scattering, ambient bounce, glass, reflections and light shining through windows are approximated analytically. An independently moving virtual viewpoint for the refracted view keeps the column on screen as the lens crosses the glass. The bridge and ridge use authored contact constraints with a capillary time scale. They do not reproduce arbitrary coalescence, conserve wax volume exactly or simulate every neighbouring drop interaction. The carrier is water-like and the wax is a fitted surrogate. The model uses a fitted density crossover because the commercial formula is proprietary.

## Checks on the deliverable

* [Character visibility](work/coverage.json) uses a separate depth-tested ID pass over the same generated geometry and camera at 10 Hz and 1080 × 1350. Each citizen must have 14 or more visible pixels above the lower 12% of the picture. At least three individuals reach a vertical extent of 12 pixels for {cov['12']['3']:.1f} s, 16 pixels for {cov['16']['3']:.1f} s and 24 pixels for {cov['24']['3']:.1f} s. At least ten reach 32 pixels together for {cov['32']['10']:.1f} s. Projected size is a proxy for legibility. Defocus and overlap can reduce legibility and the outer view is excluded. The diagnostic allocates one unique tag per resident and verifies the tag count against the scene census.
* Video is H.264 High CRF 15, BT.709 limited range 4∶2∶0, 1080 × 1350, 60/1 fps, {p['streams'][0]['nb_frames']} frames, {p['streams'][0]['duration']} s, with fast-start metadata. The movie contains {int(p['format']['size']):,} bytes. AAC-LC stereo at 48 kHz averages {int(p['streams'][1]['bit_rate'])/1000:.3f} kb/s. I set the AAC encoder to 327.1 kb/s to obtain the requested 320 kb/s average after measuring its undershoot. Full stream metadata is in [probe.json](work/probe.json).
* [Colour audit](hook/colour.json) covers 400 frames, decoded every 0.1 s. The first five seconds have at least {a['opening']['min_bins']} bins and a mean V floor of {a['opening']['min_mean_value']:.4f}. The full film has at least {a['overall']['min_bins']} bins and a mean V floor of {a['overall']['min_mean_value']:.4f}. There were {len(a['overall']['failures'])} failures. See [colour plot](hook/colour.png) and the [phone frames at 0](hook/phone_0s.png) and [2 s](hook/phone_2s.png).
* [Luma](hook/luma.png) uses all frames and normalized nonlinear BT.709 coefficients. The range is {a['luma']['min']:.4f}–{a['luma']['max']:.4f}. Largest consecutive mean change was {a['luma']['max_delta']:.4f}, ending at frame {a['luma']['max_delta_frame']}. A second screen at 108 × 135 counted the largest fraction of blocks changing luma in one direction by at least 0.10 per frame, {100*a['luma']['max_fraction_same_direction_delta_0_10']:.2f}%. The plot and block-change test are descriptive checks only.
* [Determinism and controls](work/check.json) records full-resolution SHA-256 hashes after out-of-order seeks. Opening, last exposure and 40 s match uncompressed. Mean absolute decoded RGB difference from first to last frame is {a['mean_absolute_RGB_loop_error']:.4f} code values on the 0–255 scale. The last captured exposure is identical to frame zero. To eliminate predictive codec drift, assembly reuses its opening IDR packet for the last sample. Compare [the two endpoints](stills/loop_pair.png).
* Chrome played the muted encode end to end at {play['rate']}×. It reported {play['frames']} frames and {play['dropped']} dropped. A frame callback sampled the playback four times a second for visual inspection. I reviewed the encoded frames and crops visually through image tools. There was no human sound audition or continuous human viewing.

The [opening](stills/00_opening.png), [meeting of the two towns](stills/02_confluence.png), [coil](stills/04_coil.png), [pool](stills/05_pool.png), [neck](stills/07_neck.png), [column](stills/09_column.png) and [bedroom](stills/10_bedroom.png) come from the decoded movie. The four native-resolution detail crops show [the port crossing](stills/detail_merge.png), [festival](stills/detail_summer.png), [runners](stills/detail_bridge.png) and [winter street](stills/detail_winter.png). No text or signage was visible in the inspected stills. The height of the street crowds and the magenta ridge make the opening readable at phone size. The full shape of the lamp becomes explicit during the pullback.

## Score

Twelve bars in D major at 72 bpm. Additive bell keys, softly detuned pads and filtered bass swells follow a common clock. Only the opening merge introduces a bass fundamental below 60 Hz. The bass swells with the depth of the two joining islands. An arpeggiation opens the crossing, a short A lands at 18.6 s, and the last bar reduces to D major. Oscillator and echo writes wrap modulo 1,920,000 samples. The filter state is primed from the tail. The two-channel boundary step in the source is {jump[0]:.6f} and {jump[1]:.6f} full scale. The composition loops in PCM. The decoded AAC boundary steps were {qu['audio_loop_step'][0]:.6f} and {qu['audio_loop_step'][1]:.6f}. Player handling of AAC padding and seeking can affect a repeat. The mono PCM energy from 2 to 5 kHz measured {energy:.1f} dB relative to the full band.

[Timing and spectrum validation](work/validation.json) checked all 2,400 presentation intervals and the fast-start atom order. The decoded AAC gave 1,920,000 samples per channel in the edit. Left-right correlation was {qu['LR_correlation']:.3f}. The largest spectral component above 2 kHz over overlapping 500 ms Hann windows was {qu['peak_dbfs_above_2khz_500ms_hann']:.1f} dBFS.

FFmpeg ebur128 with peak=true on the final AAC stream measured **{LUFS:.1f} LUFS integrated and {peak:.1f} dBTP**. See [the log](work/loudness.log).

## Reproduction

Run the following in the delivery directory with local Node, playwright-core, installed Chrome, FFmpeg, ffprobe and Python with OpenCV, NumPy and Matplotlib. The capture driver binds only to 127.0.0.1 at a random port in the 40000s. It uses the advertised rendering API, checks WEBGL_debug_renderer_info, sends RGBA data to the local pipe and resumes by skipping completed 120-frame chunks.

```powershell
node work/build.cjs
node work/capture.cjs film 0 2400
node work/capture.cjs audio
python work/assemble.py
python work/audit.py
node work/check.cjs
node work/playthrough.cjs
node work/coverage.cjs
node work/screen_live.cjs
python work/validation.py
node work/stats.cjs
python work/notes.py
```

The standalone HTML is already built. The first command reassembles it from the optional source sections. Use a fresh chunks directory when rendering changed imagery. The final chunk adds `-force_key_frames expr:eq(n,119)` before its output filename so the closing IDR occupies the last presentation and decode slot. The other chunks use this invocation with a distinct filename each time.

```text
ffmpeg -hide_banner -loglevel error -y -f rawvideo -pix_fmt rgba -s 1620x2025 -r 60 -i pipe:0 -an -vf vflip,scale=1080:1350:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v libx264 -crf 15 -profile:v high -preset fast -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart work/chunks/0000.mp4.part.mp4
ffmpeg -v error -y -i work/chunks/0000.mp4 -frames:v 1 -c:v copy work/loop.mp4
ffmpeg -v error -y -i work/chunks/2280.mp4 -frames:v 119 -c:v copy work/last.mp4
ffmpeg -v warning -y -f concat -safe 0 -i work/parts.txt -i work/score.wav -map 0:v:0 -map 1:a:0 -c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -profile:a aac_low -ar 48000 -ac 2 -aac_ms 0 -aac_is 0 -aac_pns 0 -b:a 327100 -t 40 -movflags +faststart lava-lamp-world.mp4
ffprobe -v error -show_streams -show_format -of json lava-lamp-world.mp4
ffmpeg -hide_banner -nostats -i lava-lamp-world.mp4 -vn -af ebur128=peak=true -f null -
```

Build and review elapsed time was {str(elapsed).split('.')[0]} from the initial environment check on 11 December 2026 through {now.isoformat(timespec='seconds')}.
"""
Path('NOTES.md').write_text(note,encoding='utf-8')
print('score',LUFS,peak,energy,jump,'time',elapsed)

