# One measured pixel, one measured world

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
| [Cape and beacon](parents/w0.png) | 0 | 676, 343 | 137 76 49 | 6 | 136.6066 75.9240 48.9176 | 0.39345 |
| [Lantern lane](parents/w1.png) | 6 | 576, 673 | 97 145 143 | 12.8 | 97.1988 144.7045 142.9777 | 0.29550 |
| [Reef passage](parents/w2.png) | 12.8 | 505, 703 | 98 124 111 | 19.6 | 97.8102 123.7349 111.3605 | 0.36052 |
| [Basalt falls](parents/w3.png) | 19.6 | 636, 1040 | 178 140 90 | 26.4 | 178.3320 139.5608 90.4060 | 0.43920 |
| [Salt road](parents/w4.png) | 26.4 | 594, 704 | 112 72 91 | 33.2 | 112.3190 72.0148 90.5581 | 0.44193 |
| [Lantern release](parents/w5.png) | 33.2 | 592, 742 | 147 123 114 | 40 | 146.9200 122.8180 114.4001 | 0.40011 |

## Ten random measurements during zooms

The seeded generator starts at 85471. The first six selections cover each transition once. The last four select both transition and pitch. I drew even pitches from 216 through 1008 pixels so the two borders lie on whole-pixel boundaries. The inverse of the camera curve gives the corresponding non-integer time. The whole central square in the **actual parent zoom image** is compared against the one pixel measured in the entry PNG. There is no inset margin.

| Parent | Time (s) | Pitch (px) | RGB reference | Encoded linear mean RGB | Max error / 255 |
|---|---:|---:|---|---|---:|
| Cape and beacon | 5.47847415 | 502 | 137 76 49 | 136.6084 75.9260 48.9223 | 0.39157 |
| Lantern lane | 12.59957279 | 866 | 97 145 143 | 97.2086 144.7124 142.9862 | 0.28758 |
| Reef passage | 19.18948872 | 628 | 98 124 111 | 97.8166 123.7454 111.3693 | 0.36930 |
| Basalt falls | 26.01741221 | 606 | 178 140 90 | 178.3448 139.5711 90.4102 | 0.42892 |
| Salt road | 33.02184355 | 946 | 112 72 91 | 112.3156 72.0144 90.5558 | 0.44416 |
| Lantern release | 39.40248928 | 388 | 147 123 114 | 146.9547 122.8413 114.3798 | 0.37978 |
| Basalt falls | 25.73285767 | 334 | 178 140 90 | 178.3412 139.5705 90.4121 | 0.42955 |
| Lantern release | 39.75108249 | 820 | 147 123 114 | 146.9532 122.8329 114.3625 | 0.36254 |
| Lantern lane | 12.32175029 | 468 | 97 145 143 | 97.2043 144.7135 142.9897 | 0.28653 |
| Lantern release | 39.71690895 | 762 | 147 123 114 | 146.9577 122.8339 114.3565 | 0.35649 |

The worst handoff was **0.441929/255** and the worst interior sample was **0.444162/255**. I also used WebGL readback to compare all 480 neighbouring pixels against their complete 118 × 118 rendered areas at a pitch of 118 pixels. Their maximum was **0.501517/255**. The 118-pixel projection is the calibration view for those neighbours. Their angular coverage and lighting vary slightly as they move. Each of the six grids is a finite 9 × 9 field.

## Transport and repeatability

The final pose at 2399/60 s differs from frame 0 by 0.000000 average code values. The difference between 40 s and 0 s is 0.000000. Rendering 14.125 s again after rendering 36.4 s changes the image by 0.000000 on average. The last frame is encoded using the identical first intra frame.

The codec uses limited-range 4:2:0 chroma. An isolated pixel in the compressed copy can share chroma with its neighbours. The precision claim applies to the rendered parent pixel. This table separately compares that pixel with the mean after delivery encoding.

| Handoff (s) | Decoded MP4 mean RGB | Max difference / 255 |
|---:|---|---:|
| 6 | 135.4544 74.7275 48.7809 | 1.5456 |
| 12.8 | 96.3210 143.3920 142.5144 | 1.6080 |
| 19.6 | 97.0878 122.3061 110.8382 | 1.6939 |
| 26.4 | 177.7078 138.3444 90.0327 | 1.6556 |
| 33.2 | 111.1952 70.9400 90.2108 | 1.0600 |
| 40 | 145.7029 121.4640 113.8807 | 1.5360 |
