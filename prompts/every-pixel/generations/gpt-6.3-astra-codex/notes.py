from pathlib import Path
import json, re, datetime as dt
def read(p):
 return Path(p).read_text(encoding='utf-8-sig')
def js(p):
 return json.loads(read(p))
def hm(sec):
 a,r=divmod(int(sec),3600)
 return f'{a} h {r//60} min {r%60} s'
dat=js("work/ffprobe.json")
v,a=dat["streams"]
frames=js('hook/colour.json')
meter=js('audio_report/meters.json')
live=js("work/proof/live.json")
p=js("work/playback.json")
fact=js("pixel/measurements.json")
law=js("work/law.json")
test=fact["comparison"]
peak=max(r["maximum"] for r in test[:6])
inset=max(r["maximum"] for r in test[6:])
side=max(r["error"] for r in fact["neighbours"])
o,f=frames["opening"],frames["overall"]
rate=live["full"]["perSecond"]
eb=read("audio_report/ebur128.txt").split('Summary:')[-1]
lufs=re.search(r'I:\s+(-?\d+\.\d+) LUFS',eb)[1]
tp=re.search(r'Peak:\s+(-?\d+\.\d+) dBFS',eb)[1]
opening=dt.datetime(2026,12,13,10,5,32)
end=dt.datetime.now().replace(microsecond=0)
current=(end-opening).total_seconds()
elapsed=hm(current+85*60+54)
assert len(frames['frames'])==400 and not frames['failed']
assert v['nb_frames']=='2400' and v['duration']=='40.000000' and v['avg_frame_rate']=='60/1'
assert a['codec_name']=='aac' and a['profile']=='LC' and a['sample_rate']=='48000' and a['channels']==2 and a['duration']=='40.000000'
assert all(v[k]=='bt709' for k in ('color_space','color_transfer','color_primaries'))
assert v['profile']=='High' and v['pix_fmt']=='yuv420p' and (v['width'],v['height'])==(1080,1350)
assert live['fps']>40 and live['readyTime']<20
assert -15<=float(lufs)<=-13 and float(tp)<=-1 and meter['clipped']==0
assert max(peak,inset,side)<=1 and frames['encodedLoopMeanAbs8bit']==0
assert law['repeat']==law['loop']==law['last']==0
s=f"""# Every Pixel

[Watch the film](every-pixel.mp4) · [Open the live scene](every-pixel.html) · [Stills](stills/) · [Measurements](pixel/law.md)

A gust lifts a kite above a fishing village. The camera follows a thread through a lantern market, over the reef to a fishing boat, through a forest to a cascade, over a caravan setting out before the heat and onto a night terrace. One of the paper lanterns carries the original view of the coast. The film and the interactive viewer share the same generative scene code.

I used the first build’s HTML shell, geometry helpers, a musical sketch and its interaction model. I replaced all six locations, the light transport and water shaders, the camera paths, the people, the adjacent worlds and the measurement scheme. This project contains no recorded audio, photographs, fonts, external models or pre-rendered backgrounds. The live HTML imports [Three.js 0.180.0](https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js). Access to jsDelivr is needed on first open.

## The gate and the camera

The geometry uses metres. A cubic path moves the camera in three dimensions, then an exponential approach follows the surface normal. See [the projection and timing table](pixel/zoom.md). I aligned a real stitch at the centre of a pixel in each initial view, designed a world with its own colours and light and used its measured light to choose that thread’s optical value at authoring time. The parent’s material table is fixed in the HTML. The child keeps its original lighting, including while inside the parent. The camera approaches a complete 3D render of the child in the coordinates of the cloth or flower.

The comparison reads the original pixel at a recorded x, y in a normal lossless 1080 × 1350 entry frame and independently averages the following entry frame after decoding each RGB channel to linear light. The largest handoff error was **{peak:.6f}/255**. The ten seeded zoom measurements reached **{inset:.6f}/255**. All 480 adjacent cells were checked at a pitch of 118 pixels, with a maximum of {side:.6f}/255. See [the measurement table, sources of error and reproduction instructions](pixel/law.md) and [the actual reference frames](pixel/parents/). The check is for the authored choice of pixels. Quantisation and the 4:2:0 transport make a compressed single pixel a different reference.

The inlay holds 81 square views. The centre uses the next principal scene. The other 80 in each field come from colour and address seeds using twelve families of landscapes, with their own shadow, camera and reflected views. The export resolves the main gate at 2160 × 2700, distant fields at 256 pixels per cell and the nearest eight at 768 pixels per cell on approach. Mipmaps and a clamp within each cell filter the smaller views.

[The six locations and counts](pixel/worlds.md) list the physical contents. The first passage is at the child's height. Later movements descend to the planks of a working boat, follow a basket through wet basalt and rise with a paper lamp. People and their activities are in view for approximately 20–21 seconds if the approaches and departures are counted. The closest, unobstructed face and hand views occupy less time. [Full-pixel crops](stills/) show the gestures and contact points.

## Light and surface

The sun casts shadows into two depth maps. The fragment shader combines a microfacet highlight, diffuse sky from a generated environment map, bounced light, wrapped transmission for thin leaves and skin, and lights local to the scene. The camera samples visibility toward the sun through the air. Screen-space ambient occlusion uses reconstructed positions and a local normal. Planar scene reflection and refracted rays sample the geometry on and below the water. I modelled the surface motion, light absorption, broken crests and the wake separately. The forest combines moving leaves, wet rock, plunging sheets, spray and drifting mist. Material functions vary the wood grain, dust, mortar, folds, thread, paper, tiles and weathering across the geometry.

The focus calculation uses a 36 mm vertical gate and f/11, with the aperture reduced during the final approach. The offline shutter takes two samples at ±1.68 ms on the moving sections. The film uses a fitted ACES display curve, highlight diffusion, fine deterministic grain and linear filtering at 2× resolution on both axes. These are approximations to optical behaviour. The renders use rasterisation and additional light passes.

### References

{read("src/sources.md").strip()}

## Film and hook

[ffprobe output](work/ffprobe.json) reports {v['width']} × {v['height']}, {v['avg_frame_rate']} fps, {v['nb_frames']} frames, {v['duration']} s, {int(dat['format']['size']):,} bytes. H.264 High, CRF 15, yuv420p, BT.709, fast start. Stereo AAC-LC, {a['sample_rate']} Hz with a 320 kb/s target and {int(a['bit_rate'])/1000:.1f} kb/s reported. Both streams have the same 40-second duration.

The [400 decoded samples](hook/colour.json) use floating-point HSV in 30-degree bins over the eligible pixels, with saturation ≥ 0.35 and value ≥ 0.25. Each qualifying bin needs 3 percent of that population. Brightness is the mean value over **all** pixels. The first 50 samples had a minimum of {o['minimumHues']} bins and {o['minimumMeanV']:.5f} brightness. Across all 400 the minima were {f['minimumHues']} and {f['minimumMeanV']:.5f}. There were {len(frames['failed'])} failures. [Hue and brightness](hook/colour.png) · [Phone at 0 s](hook/phone_0s.png) · [Phone at 2 s](hook/phone_2s.png)

I checked [Rec. 709 luma at all 2,400 frames](hook/luma.png). Its range was {frames['lumaRange'][0]:.4f} to {frames['lumaRange'][1]:.4f}, with a maximum step of {frames['largestFrameLumaStep']:.5f}. [Adjacent frame measurements](work/adjacent.csv) record the mean absolute change and the area of larger changes after area downsampling. This is a visual and signal check, not a clinical certification.

The decoded last frame differs from the opening by {frames['encodedLoopMeanAbs8bit']:.6f} on an 8-bit absolute RGB scale. The native 2399/60 s and 40 s renders differ from the opening by {law['last']:.6f} and {law['loop']:.6f}. I also checked a 14.125 s render, sought to 36.4 s and returned to 14.125 s. The mean change was {law['repeat']:.6f}. The final intra picture is copied from the opening after an exact raw equality check. This avoids codec prediction differences at the seam.
"""
s+=f"""
## Sound

The soundtrack is synthesised offline by `renderAudio()` in the same HTML: one theme in six phrases (C, G, D, A minor, D minor, F), plucked and held partials with soft attacks, a marimba line, a counter-line over the rooftop, quiet low-passed ambience per world (surf, wind, birds, market murmur, falling water, night air) and a rising arpeggio shimmer at each opening. Partial generation stops at 1850 Hz, two high-pass stages keep the sub-bass out, and delay lines, notes and ambience wrap around one 1,920,000-sample circle so the end flows into bar one.

ffmpeg `ebur128=peak=true` on the delivered AAC track: **{lufs} LUFS integrated, {tp} dBTP true peak.** Short-term loudness runs from {meter['shortMin']:.1f} to {meter['shortMax']:.1f} LUFS with a largest step of {meter['maxJumpLU']:.2f} LU. Energy fractions: {100*meter['below60']:.2f} % below 60 Hz, {100*meter['presence']:.3f} % in 2–5 kHz, {100*meter['ultra']:.4f} % above 12 kHz. {meter['clipped']} clipped samples, DC offset {meter['aacDC'][0]:.2e} / {meter['aacDC'][1]:.2e}, left–right correlation {meter['corr']:.3f}. [Spectrogram](audio_report/spectrogram.png) · [short-term loudness](audio_report/short_term.png) · [ebur128](audio_report/ebur128.txt) · [astats](audio_report/astats.txt) · [meters](audio_report/meters.json)

## Live page

Opened normally the page shows one soft play triangle and no words. Click it to play the film in real time with sound in a 4:5 frame. When the film ends, or on **E**, explore mode starts: **drag** to orbit, **wheel** to zoom from the widest view toward the geometry under the cursor, **click** any pixel to dive into a world generated from that pixel's colour and a seed, **Backspace** to zoom back out, **T** to replay the film and **Space** to pause. A thin ring is the only loading indicator.

The live test ran headless Edge at 1080 × 1350 on the **NVIDIA GeForce RTX 4070 Ti** ({live['gpu']}), shared with nine other builds through the GPU queue. The page was ready in {live['readyTime']:.2f} s. Over the whole 40-second playback it averaged **{live['fps']:.1f} fps**; the slowest one-second interval (second {rate.index(min(rate))}) had {min(rate)} frames and the fastest {max(rate)}. {'Every one-second interval stayed at or above 40 fps in this run.' if min(rate)>=40 else 'The slowest interval is below the 40 fps target.'} Round 2's earlier live runs, under heavier shared load, dipped to 35 fps at the falls, so the margin depends on what else the GPU is doing. The scripted orbit, wheel zoom, click-to-dive, Backspace, T, Space and E checks all returned the expected modes ([live.json](work/proof/live.json)).

A muted real-time playback of the encoded MP4 in Edge (software decode, no WebGL) took {p['elapsed']:.2f} s for the {p['duration']:.3f} s file and reported {p['dropped']} dropped of {p['frames']} frames.

## Critique-and-improve passes

### Round 1 (GPT-6.3 Astra, 1 h 25 min 54 s)

{read("src/first-version.md").split(chr(10),2)[2].strip()}

### Round 2 (continuation, cancelled before its final render)

{read("src/critique.md").split(chr(10),2)[2].strip().replace(chr(10)+"### ",chr(10)+"#### ").replace(chr(10)+"## ",chr(10)+"#### ")}

## Reproduction

Everything runs from this folder. `src/*.js` are the scene modules; `python assemble.py --lock` builds `every-pixel.html` from `work/base.txt` and the modules and embeds the solved thread table from `work/design.json`. Every WebGL browser command and every video encode goes through the machine-wide queue.

```powershell
$env:WIDTH="1080"; $env:SS="2"
node C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs --name every-pixel -- node shoot.cjs fit fit     # solve thread dyes -> work/design.json
python assemble.py --lock
node C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs --name every-pixel -- node shoot.cjs preflight proof 0 2400   # law PNGs, 0.1 s colour survey, live test
python verify.py            # independent PNG check -> pixel/parents, pixel/measurements.json
.\capture.ps1              # six resumable 400-frame chunks, each its own queued turn
.inish.ps1               # concat (+ opening IDR as frame 2399), mux AAC, ffprobe, quality.py, sound.py
python records.py; python notes.py
```

Each chunk pipes `renderAt(frame/60)` RGBA buffers into `ffmpeg -f rawvideo -pixel_format rgba -video_size 1080x1350 -framerate 60 -i pipe:0 -vf vflip,scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p -c:v libx264 -threads 8 -preset fast -profile:v high -crf 15 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart`. The page renders at 2160 × 2700 (2×) with two shutter samples and downsamples to 1080 × 1350 before readback. The mux is `ffmpeg -f concat -i work/concat.txt -i work/music.wav -c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -c:a aac -aac_coder twoloop -aac_ms 0 -aac_is 0 -aac_pns 0 -profile:a aac_low -ar 48000 -ac 2 -b:a 320k -t 40 -movflags +faststart every-pixel.mp4`. The bitstream filter only writes the BT.709 colour description into the stream header. The native AAC encoder cannot fill 320 kb/s with this quiet, low-passed score; disabling its mid/side, intensity-stereo and noise-substitution shortcuts brings it to about 307 kb/s.

## Build time

Round 1 took 1 h 25 min 54 s. Round 2 ran from 10:05:32 to about 12:01 CST and was cancelled before rendering. The wrap-up ran from 12:05:46 CST to {end:%H:%M} CST. Total, counting the three spans: **{hm(85*60+54+(dt.datetime(2026,12,13,12,1)-opening).total_seconds()+(end-dt.datetime(2026,12,13,12,5,46)).total_seconds())}**, including GPU queue waits.
"""
s+=read("work/wrapup.md")
Path("NOTES.md").write_text(s.rstrip()+chr(10),encoding="utf-8")
print("NOTES.md",len(s))

