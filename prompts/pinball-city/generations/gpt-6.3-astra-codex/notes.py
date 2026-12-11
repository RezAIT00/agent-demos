from pathlib import Path
import json,datetime,hashlib
def js(f):return json.loads(Path(f).read_text(encoding='utf8'))
v=js('work/ffprobe.json')
h=js('work/metrics.json')
a=js('audio_report/aac_bands.json')
s=js('audio_report/sync.json')['results']
run=js('work/continuity.json')
ledger=js('pinball/contact-audit.json')['summary']
l=js('work/live-test.json')
ps=js('work/playback.json')
s0=h['hook'];s1=h['overall']
size=int(v['format']['size'])
minutes=round((datetime.datetime.now()-datetime.datetime(2026,12,11,13,35,15)).total_seconds()/60,1)
txt=f"""# Pinball City

A 40-second procedural film and playable machine. The player meets a steel ball at the collar of a lit tower. Five skyscrapers retract in sequence, the right bat catches and relaunches it, and an elevated stadium starts multiball. The city becomes a cabinet seen from the arcade. The final flip returns the surviving ball to the same tower through a fixed relay.

Open [pinball-city.html](pinball-city.html) in a WebGL 2 browser. Three.js 0.180.0 loads from jsDelivr through an import map. An internet connection or a warm browser cache is needed for that one library. All geometry, textures, lighting patterns and sound are built in code. No lettering, recorded sounds or imported artwork are used. [pinball-city.mp4](pinball-city.mp4) is ready for offline playback.

## Operation

* Click the triangle for the film. Space pauses and resumes. T starts from the opening again. E enters Explore. The film also hands off to Explore at its end.
* In Explore, drag to orbit, roll the wheel to zoom, and click the city to move the orbit pivot and hear a nearby machine voice. Picking uses the clicked surface and nearest mechanism.
* P starts Play. Hold Down to draw the spring and release it to launch. Left and right Shift, or Z and slash, operate the gates. N nudges. Repeated nudges turn the warning lamp red and lock out the bats temporarily. C switches between the player and riding cameras. Hits brighten the inserts. A completed target bank adds a cluster of towers. The stadium releases multiball.
* Standard gamepad mapping uses the shoulder buttons, lower face button for plunger, left face button for nudge and upper face button for camera. A [simulated standard controller](work/continuity.json) verified plunger charge and release, camera switching and nudges through the tilt threshold. Physical controller hardware was not tested.

## Game and music

See [table](pinball/table.md), [geometry](pinball/geometry.json), [physics](pinball/physics.md), [inputs](pinball/inputs.json), [timing search](pinball/search.json), [clock](pinball/time.md), [score](pinball/score.md), [hit ledger](pinball/hits.json) and [loop](pinball/loop.md). The [format](https://pinballmakers.com/wiki/Construction), [pitch](https://sternpinball.com/wp-content/uploads/2018/11/Wheel_of_Fortune_Manual.pdf#page=21), [ball](https://www.marcospecialties.com/pinball-parts/PB116), [contact values](https://github.com/vpinball/vpinball/blob/master/docs/PhysicValues.txt) and [coil data](https://mayapinball.com/papers/pinball-coil-data/) inform the simulation. The board is 514.35 × 1,066.8 mm at 6.5°. At 1∶500 the steel sphere is a 13.49375 m meteor. Mass 80 g, sphere diameter 26.9875 mm, step 0.5 ms, peak recorded planar speed 3.7712 m/s. Slowdown ranges from 4.0404× to 22.36×. The free roll test measured 1.529500 s versus 1.529494 s predicted.

The layout, actuator settings and timed right-button holds were searched to obtain the run. The melody follows that run. The score was arranged around the measured strikes and the film clock was fitted to them. This does not demonstrate independently targeting a fixed melody with player input alone. All {s['notes']} logged events start a voice within one frame. The worst absolute scheduling offset was {s['largestAbsErrorMs']:.4f} ms. The [replay audit](pinball/contact-audit.json) separates 49 scored contacts, six switches and four releases. All 49 contacts meet the one-frame limit using the bumper firing ring. Comparing instead to the initial touch of the skirt gives 44 of 49. The longest intentional interval is 400 ms at the opening. The solver suppresses {ledger['quietSolverSteps']:,} low-speed steps and one repeat within the debounce period. Many of these steps belong to prolonged contact. [Instrumented synthesis](audio_report/voices.json) independently checked the 59 voice launches for part, MIDI and sample against the ledger and found zero mismatches. Subthreshold contacts are gated. The [AAC cross-check](audio_report/sync.json) measured up to {s['maxAACshiftSamples']} sample of local lag against the full master, with minimum local correlation {s['minimumCorrelation']:.5f}. It checks the mix and cannot isolate coincident voices. An [object visibility pass](pinball/visibility.json) rendered each ball in a distinct flat colour against opaque occluders at its scored frame. All 59 events had visible ball pixels, at least 458 per event. This check does not establish that a viewer can identify every mechanism in the wide shots.

## Picture and hook

[The ffprobe report](work/ffprobe.json) reports H.264 High, 1080 × 1350 progressive yuv420p, 60 fps, 2,400 frames, 40.000 s, {size:,} bytes. AAC-LC stereo, 48 kHz, 320 kb/s. BT.709 tags are set in the bitstream. The browser accumulated two temporal samples per frame at 1620 × 2025 with a short shutter and Lanczos downsampling. The first and last samples receive matching one-frame encodes. Decoded mean absolute RGB difference is {h['loop']['meanAbsolute8Bit']:.6f} on an 8-bit scale. The returned ball position and planar velocity are identical in the simulation. No end-of-shot ball correction was used. The last sample uses the opening camera, lighting and animation phase.

[Colour report](hook/colour.json) and [plot](hook/colour.png) use all 400 sixth-frame samples. FFmpeg expands limited-range BT.709 to full-range RGB before the HSV and luma checks. Each hue bin spans 30°, with S ≥ 0.35 and V ≥ 0.25. A bin qualifies at 3% of eligible pixels. Brightness averages V over the entire image. The first five seconds have a minimum {s0['bins']} bins and {s0['meanV']:.4f} value. Overall minima are {s1['bins']} bins and {s1['meanV']:.4f} value. The report also records a stricter all-pixel denominator with minima of {s0['strict']} and {s1['strict']}. There are {len(s1['failed'])} failed samples under the requested definition and {len(s1['strictExceptions'])} under the stricter definition.

The [luma plot](hook/luma.png) covers every frame. The largest adjacent change in normalized mean BT.709 luma is {h['maxMeanLumaChange']:.4f}. This measures whole-image brightness and is not clinical flash certification. Inspect the encoded [opening](hook/phone_0s.png), [second impact](hook/phone_2s.png), [one-second review](work/review.jpg) and [endpoints](stills/14-loop.png). The phone views retain a clear bright ball and distinct tower crowns.

## Sound

The [floating-point master](work/song.wav) comes from renderAudio(). The [master EBU reading](audio_report/master_ebur128.txt) is −14.0 LUFS and −3.7 dBTP. The decoded [AAC reading](audio_report/aac_ebur128.txt) is -14.0 LUFS and -3.6 dBTP. [Sample statistics](audio_report/aac_astats.txt), [short-term loudness](audio_report/aac_short_term.png), [spectrum](audio_report/aac_spectrogram.png), [octaves](audio_report/aac_octaves.png) and [numeric levels](audio_report/aac_bands.json) are included. Filtered seeded noise provides impact texture and a wind/crowd layer. The dominant horizontal lines in the spectrogram are the chord bed and pitched resonances in the lower register. The ramp produces the rising trace. The snare transients coincide with the slings. No persistent bright 2–5 kHz band stands out. The treble falls more steeply than pink noise. Energy above 12 kHz is {a['above12k_dBFS']:.1f} dBFS. Maximum change in three-second loudness over one 100 ms step is {a['max_3s_change_per_100ms']:.1f} LU. Measured channel means are {a['DC'][0]:.7f} and {a['DC'][1]:.7f} on the decoded track. The review relied on measurements. No human listening test was performed.

## Verification and limits

Edge reached ready in {l['readyMs']/1000:.2f} s in the live test and reported ANGLE Direct3D 11 on NVIDIA GeForce RTX 3090 through WEBGL_debug_renderer_info. The [repeat test](work/determinism.json) compared full RGBA buffers in one page. Every repeated time produced zero differing bytes. [Cross-process checks](work/checkpoints.json) found that some chunk hashes vary between launches. In a separate [pixel comparison](work/pixel-check.json) across two Edge instances, frames at 14 and 24 s varied by at most one code value per channel. The worst mean error there was 0.000534 on a 0 to 255 scale. Independent processes cannot be guaranteed bit-identical. The encoded endpoints are identical. [Live checks](work/live-test.json) sampled the 1080 × 1350 drawing buffer. The application submitted {l['playback']['renderedFps']:.1f} frames/s during playback, {l['explore']['renderedFps']:.1f} in Explore, {l['game']['renderedFps']:.1f} in Play and {l['street']['renderedFps']:.1f} while riding. A separate full run sampled the page loop once per second, with a minimum of {run['min']:.1f} submitted frames/s. The page switched automatically to Explore. The [lifecycle test](work/continuity.json) also checked controller mappings. The headless remote desktop's native animation callback cadence was {l['game']['meanFps']:.1f} Hz. Rendering throughput cannot guarantee a 40 Hz display or sub-frame hardware input latency. The automated, muted [full-speed playback test](work/playback.json) ran the MP4 at 1× for {ps['elapsed']:.2f} seconds in Edge and reported {ps['droppedVideoFrames']} dropped frames. Visual review used stills, contact sheets, targeted motion checks and measured luminance.

This is a procedural CG interpretation. In particular the human figures and arcade remain stylized and the people are simple articulated instances. Lighting uses analytic highlights, local emission, approximate contact shading and live reflection probes. Bloom uses a brightness threshold. It does not implement fully traced light transport, lens optics or every requested wear detail. The ball game uses a plane with explicit ramp, catch, lock and eject states. The city scenery is decorative. The exact mechanism limitations and engineering estimates are in the physics notes. In the cinematic sequence, the ball passes behind overhead rails, the skyline reset briefly occupies the frame without the ball and a few wide shots place flippers near the lower edge. The three-ball passage is more legible near the final convergence than in the highest aerial views. Both lost balls exit through the centre drain. The multiball release occurs just before 27 s. The simulated drains occur at 35.40 and 36.15 s. The cabinet and arcade share the deck reference frame. Some of the city detail, including pavement shadows, uses baked lighting. Rail highlights use a procedural environment. The chrome balls use rendered cube probes with an analytic approximation for inter-ball reflections. The display is a generated wave and ring pattern. No text was found in the 14 full-size stills.

## Rebuild on this machine

The working directory is the folder containing this file. Total build and verification time was approximately {minutes} minutes from 13:35:15 local. Use Node, the installed Edge browser, ffmpeg, ffprobe and Python with NumPy, SciPy, OpenCV and Matplotlib. The supporting scripts are build tools only. The HTML runs by itself with the pinned Three.js import.

~~~powershell
npm.cmd ci --no-audit --no-fund
node check.cjs
node data.cjs
node audit.cjs
node search.cjs
node sound.cjs
node validate.cjs
node determinism.cjs
node visibility.cjs
node pixel.cjs
python pixel.py
node capture.cjs
node capture.cjs --join
node match.cjs
python video.py
python audio.py
python audio.py aac
python sync.py
node live-test.cjs
node continuity.cjs
node watch.cjs
python notes.py
~~~

The capture script opens a local file URL with ?render=1, waits for ready, calls renderAt(frame / 60), reads RGBA and sends each frame to ffmpeg through a temporary loopback port in the 4xxxx range. It writes resumable chunks under work/delivery. Run node capture.cjs again to resume. Set the REDO environment variable to 1 before the command to rebuild cached chunks after changing the picture. It uses libx264 High, preset fast, CRF 15, no B frames and a fast-start remux. The two endpoint samples are independent single-frame segments. To preserve the AAC overlap at the seam, FFmpeg encodes three passes through the same master using the Windows Media Foundation AAC encoder and selects the middle 40 seconds with one frame of edit-list preroll. Rebuilding that exact audio encoding requires Windows.
"""
Path('NOTES.md').write_text(txt,encoding='utf8')

