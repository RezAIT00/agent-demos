# Camera geometry

For each handoff the initial frame maps one stitch to one pixel. The film travels a total magnification of 1350, about 7.21 natural-log units. I used an accelerating flight through the people, then locked to the stitch for the fastest section. The average rate across a whole level is about one e-fold per second. It is faster than that during the final approach.

| Route | Start (s) | Lock begins (s) | Handoff (s) | Vertical field | Stitch (mm) | Mean rate (/s) | Axial rate (/s) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cape and beacon | 0.0 | 2.38 | 6.0 | 50° | 6.8973 | 1.2013 | 1.8969 |
| Lantern lane | 6.0 | 9.87 | 12.8 | 51° | 6.6823 | 1.0600 | 2.2151 |
| Reef passage | 12.8 | 16.74 | 19.6 | 61° | 20.1147 | 1.0600 | 1.8643 |
| Basalt falls | 19.6 | 23.55 | 26.4 | 60° | 11.2208 | 1.0600 | 2.0936 |
| Salt road | 26.4 | 30.32 | 33.2 | 55° | 11.6823 | 1.0600 | 1.9961 |
| Lantern release | 33.2 | 37.10 | 40.0 | 54° | 7.6245 | 1.0600 | 2.1466 |

The approach uses a time-weighted cubic interpolation of eye and target. The change to the optical axis takes 0.69 seconds. Once on axis the fraction of frame height covered by the pixel is exp(−k × remaining time), with k given in the last column. The eye lies one stitch width divided by twice this fraction times the tangent of half the field angle from the target. In the final 0.14 seconds the remaining time is multiplied by a cubic smoothstep so the camera comes to rest on the new image. The closing approach finishes one frame early so the last delivered frame is also frame zero.

The nested scene uses the full incoming camera, linearly filtered through mip levels in its own geometry. The surround is visible until the expanding square meets the top and bottom of the gate. There is no opacity animation. Once the square covers 80 percent of the frame height, horizontal remapping takes the visible image from square back to 4:5. A shutter pair spaced 3.36 ms apart and two small aperture offsets around the focus plane are used during travel. The shutter closes for the optical comparisons and for the last 1.81 seconds of each zoom.
