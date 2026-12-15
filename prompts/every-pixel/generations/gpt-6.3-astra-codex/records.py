from pathlib import Path
import math,json
def read(p):
 return json.loads(Path(p).read_text(encoding="utf-8-sig"))
def save(p,x):
 Path(p).write_text(x.rstrip()+"\n",encoding="utf-8")
law=read("work/law.json")
checks=read("pixel/measurements.json")['comparison']
stats=read("work/stats.json")
decoded=read("work/decodedMeans.json")
def triplet(row,d=3):
 return " ".join(f"{v:.{d}f}" for v in row)
names=['Cape and beacon','Lantern lane','Reef passage','Basalt falls','Salt road','Lantern release']
l='''# One measured pixel, one measured world

The reference is the pixel from a **normal 1080 × 1350 render of the parent at its entry time**. The comparison is the mean of all 1,458,000 pixels of a second full, normal render at the next entry time. Neither measurement uses a colour read from the inside of an aperture. Coordinates are integer pixels, with the origin at the upper left.

## How the construction guarantees it, in plain words

- **At the entry frame the parent pixel is one thread of a real 3D textile** (the kite, parasol, sail, lily, rug or lantern) whose dye is a fixed number in a table embedded in the HTML. That number was solved at build time *from the child world*: render the child's whole entry frame, average it in linear light, invert the tone curve to get a starting dye, then re-render the parent and adjust until its exact pixel matches in every channel. The child world is never tinted or scaled to fit the parent. Only the parent's thread is dyed to match the world it holds.
- **During the zoom the same square shows the child camera's actual rendered frame**, mapped onto the square and mip-filtered in linear light. Magnifying an image does not change its area average, so the mean over the square stays equal to the child frame's mean, which is the thread colour.
- **The build is gated on an independent measurement.** `verify.py` reads the normal 1080 × 1350 PNG of each parent frame as rendered by `renderAt`, takes the exact pixel the zoom enters, reads the normal PNG of the child at the handoff, averages all 1,458,000 pixels in linear light and fails the build if any channel differs by more than 1/255. The film was rendered from the HTML whose SHA-256 is recorded in [measurements.json](measurements.json).

So the match is guaranteed by solving each parent thread from its child world and then refusing any build that does not measure within 1/255. It is not a property of the optics alone: change a world and its parent thread has to be solved again.

## Construction in detail

1. Each camera starts at a specific distance and field of view. The centre of the object it will meet is projected to that camera. The fractional principal point is adjusted by less than half a pixel so the centre of one stitch coincides with the centre of the chosen sample. A stitch has side length `2 × axial depth × tan(vertical FOV / 2) / 1350` metres. The 9 × 9 middle of the model faces the entry camera so each cell is exactly one pixel at that view.
2. I chose the subjects, sky, material dyes, sun, environment lighting and photographic exposures first. Then I measured the worlds and worked back to the physical inlay. For each colour channel I inverted the fitted ACES response to get a starting thread value. I varied that value during authoring, re-rendering and reading the exact **parent** pixel after the lens, grain, quantisation and downsampling. The lowest observed error per channel determined the fixed material table. Each parent contributes only 81 pixels of that next world’s 1,458,000, so changes at the next level have little influence around the cycle. The final separate measurement below includes that influence.
3. The fixed table is embedded in the HTML. At the entry frame the shader reads the inlay material. There is no recursive camera bound to it at that time. No automatic calibration runs on load, during playback or during final export. In particular no colour transformation of an incoming frame makes it match. I designed the pixel and its subject together. This construction does not promise a match for an arbitrary point chosen after the fact.
4. Once the pitch resolves, the original cell shows the complete incoming 3D camera in the model’s local coordinates. A normalised area average is invariant under uniform magnification. The square maps the entire camera onto its face. When its width reaches the film edges the horizontal texture scale becomes `1.25 × pitch / frame height`. That maps the **visible width** to the complete source, so widening the square never crops away part of the composition. The last sample is a 1:1 mapping of the incoming gate. This changes the aspect ratio during the approach. Nested light is filtered and downsampled in linear space, skipping a second tonemap. The scene clock advances by at most 8 ms either side of the entry pose while inside this square, and lands exactly on that pose.
5. The handoff guarantee is a build condition. The independent checker rejects a film if any channel exceeds one sRGB code step. Exact continuous-space area preservation describes the projection of a fixed image. Small animation, interpolation, partial coverage of edge pixels, grain and 8-bit rounding still affect a finite sample. The interior checks are observations at the specified times, not a proof for every fractional edge at all possible times or for interactive clicks.

## Reproduce with the normal renderer

The six lossless reference PNGs below are outputs of `renderAt(t)`, before H.264 compression. The proof command in the notes writes these and 10 further full-size PNGs. The independent Python checker reads the PNG bytes with OpenCV, changes BGR order to RGB, samples the coordinate, and builds per-channel histograms over the second image. Its arithmetic does not call the HTML's averaging function. The two computations must agree within 0.00001 of a code value. [Numerical results and the neighbouring fields](measurements.json) include the HTML checksum and unrounded measurements. The [original PNGs](parents/) and [lossless crops of all ten sampled squares](zoom-samples/) let you run `python verify.py` again without a browser. That recheck reads the saved pixels for all 16 comparisons and checks the stored repeatability and neighbour results. It takes a fresh render to repeat the neighbour and time tests.

For each normalised sRGB component x, decode as x/12.92 when x ≤ 0.04045, otherwise ((x+0.055)/1.055)^2.4. Average those **linear** numbers with equal weights, apply the inverse transfer once and multiply by 255. Error is the largest absolute difference from the parent byte, over R, G and B. The limit is 1 in these units. See the [W3C conversion equations](https://www.w3.org/TR/css-color-4/#color-conversion-code).

| Parent PNG | Parent time | x, y | Pixel RGB | Child time | Encoded linear mean RGB | Max error / 255 |
|---|---:|---|---|---:|---|---:|
'''
for a in checks[:6]:
 i=a['world']
 l+=f"| [{names[i]}](parents/w{i}.png) | {a['refTime']} | {a['xy'][0]}, {a['xy'][1]} | {triplet(a['parent'],0)} | {a['time']} | {triplet(a['child'],4)} | {a['maximum']:.5f} |\n"
l+='''
## Ten random measurements during zooms

The seeded generator starts at 85471. The first six selections cover each transition once. The last four select both transition and pitch. I drew even pitches from 216 through 1008 pixels so the two borders lie on whole-pixel boundaries. The inverse of the camera curve gives the corresponding non-integer time. The whole central square in the **actual parent zoom image** is compared against the one pixel measured in the entry PNG. There is no inset margin.

| Parent | Time (s) | Pitch (px) | RGB reference | Encoded linear mean RGB | Max error / 255 |
|---|---:|---:|---|---|---:|
'''
for a in checks[6:]:
 l+=f"| {names[a['world']]} | {a['time']:.8f} | {a['boxXYXY'][3]-a['boxXYXY'][1]} | {triplet(a['parent'],0)} | {triplet(a['child'],4)} | {a['maximum']:.5f} |\n"
l+=f"""
The worst handoff was **{max(a['maximum'] for a in checks[:6]):.6f}/255** and the worst interior sample was **{max(a['maximum'] for a in checks[6:]):.6f}/255**. I also used WebGL readback to compare all 480 neighbouring pixels against their complete 118 × 118 rendered areas at a pitch of 118 pixels. Their maximum was **{max(a['error'] for a in law['satellites']):.6f}/255**. The 118-pixel projection is the calibration view for those neighbours. Their angular coverage and lighting vary slightly as they move. Each of the six grids is a finite 9 × 9 field.

## Transport and repeatability

The final pose at 2399/60 s differs from frame 0 by {law['last']:.6f} average code values. The difference between 40 s and 0 s is {law['loop']:.6f}. Rendering 14.125 s again after rendering 36.4 s changes the image by {law['repeat']:.6f} on average. The last frame is encoded using the identical first intra frame.

The codec uses limited-range 4:2:0 chroma. An isolated pixel in the compressed copy can share chroma with its neighbours. The precision claim applies to the rendered parent pixel. This table separately compares that pixel with the mean after delivery encoding.

| Handoff (s) | Decoded MP4 mean RGB | Max difference / 255 |
|---:|---|---:|
"""
for i,a in enumerate(checks[:6]):
 b=decoded[(i+1)%6]['srgb']
 l+=f"| {a['time']} | {triplet(b,4)} | {max(abs(x-y) for x,y in zip(a['parent'],b)):.4f} |\n"
save("pixel/law.md",l)


t=[0,6,12.8,19.6,26.4,33.2,40]
descriptions=[
"Warm wheat and rose. The low sun catches the sea, terracotta roofs, long stems of grass and an ochre raincoat. A red kite dips and tugs the child's arm. A tower with a metal gallery stands on its own breakwater.",
"Copper red. Sunset reaches between tiled eaves. Lit windows and red paper lanterns line the stalls. A woman turns with a lamp, a merchant carries a basket, and a parasol stands across the lane.",
"Turquoise. An aerial plunge between palm-covered islands catches the light reflected by the lagoon and scattered in the shallows. A net hangs over the port side and a second sailor works a running line. The next gate is in the sail.",
"Green. A flight through the canopy follows broken skylight on vines, wet ledges and the falling water. Three figures stand among the stream rocks with offerings and prayer beads. An oversized pink water lily contains the next opening.",
"Honey gold. Dune crests catch a low sun. The caravan crosses the sand while a group with staffs stands by six shelters and dyed rugs. A hanging textile opens onto the roof.",
"Violet. The camera rises to follow a lantern released above a canal. Warm light on silk, paper and timber interrupts the deep blue sky and mauve shadows. The largest lantern holds the headland."
]
a="# Six places\n\nThese are counts at construction, including the distant geometry and people on board vessels. Visibility changes during the flight. Tents, boats, market awnings and the miniature views inside the stitches are excluded from building totals. The beacon counts as one building.\n\n"
for i,d in enumerate(stats):
 others=', '.join(f"{v} {k.replace('skyLanterns','flying lanterns')}" for k,v in d.items() if k not in ('people','buildings') and v)
 a+=f"## {t[i]:.1f} s · {names[i]}\n\n{descriptions[i]}\n\n{d['buildings']} buildings, {d['people']} people, {others}. Entry mean expressed in sRGB is ({triplet(checks[(i-1)%6]['child'],2)}).\n\n"
a+="## Beyond the chosen cell\n\nEach location has 80 separate neighbouring 3D views, with one chosen view in the centre. Each seed combines the field address and the selected pigment. It controls sun angle, sky, camera elevation, terrain, buildings, tree distribution, sailing rigs and motion. The eight nearest locations in a single field are assigned different scene families. The 12 families include a lighthouse, two waterfronts, a snowy inlet, a balloon valley, an arched bridge, a pagoda, coastal cliffs, an alpine channel, a jetty, a suspension bridge and a wooded landing. Geometry routines are shared across families. Each camera has a depth region, a sun shadow map and reflected scene geometry. The smaller worlds have simpler modelling than the six principal ones.\n"
save("pixel/worlds.md",a)
z="""# Camera geometry

For each handoff the initial frame maps one stitch to one pixel. The film travels a total magnification of 1350, about 7.21 natural-log units. I used an accelerating flight through the people, then locked to the stitch for the fastest section. The average rate across a whole level is about one e-fold per second. It is faster than that during the final approach.

| Route | Start (s) | Lock begins (s) | Handoff (s) | Vertical field | Stitch (mm) | Mean rate (/s) | Axial rate (/s) |
|---|---:|---:|---:|---:|---:|---:|---:|
"""
times=[2.53,4.02,4.09,4.1,4.07,4.05]
cells=[.006897272822447615,.006682301838290056,.020114721445074427,.01122075691665383,.011682304958161045,.00762448967827728]
for i,fov in enumerate([50,51,61,60,55,54]):
 length=t[i+1]-t[i]
 k=math.log([5.34,3.31,2.67,2.77,2.61,2.74][i]*2*math.tan(math.radians(fov*.5))/cells[i])/(length-times[i])
 z+=f"| {names[i]} | {t[i]:.1f} | {t[i]+times[i]-.15:.2f} | {t[i+1]:.1f} | {fov}° | {cells[i]*1000:.4f} | {math.log(1350)/length:.4f} | {k:.4f} |\n"
z+="""
The approach uses a time-weighted cubic interpolation of eye and target. The change to the optical axis takes 0.69 seconds. Once on axis the fraction of frame height covered by the pixel is exp(−k × remaining time), with k given in the last column. The eye lies one stitch width divided by twice this fraction times the tangent of half the field angle from the target. In the final 0.14 seconds the remaining time is multiplied by a cubic smoothstep so the camera comes to rest on the new image. The closing approach finishes one frame early so the last delivered frame is also frame zero.

The nested scene uses the full incoming camera, linearly filtered through mip levels in its own geometry. The surround is visible until the expanding square meets the top and bottom of the gate. There is no opacity animation. Once the square covers 80 percent of the frame height, horizontal remapping takes the visible image from square back to 4:5. A shutter pair spaced 3.36 ms apart and two small aperture offsets around the focus plane are used during travel. The shutter closes for the optical comparisons and for the last 1.81 seconds of each zoom.
"""
save("pixel/zoom.md",z)

