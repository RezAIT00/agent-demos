# Projection and scale

## Geometry

Coordinates are metres. Positive X is south, positive Y up, negative Z east. The nave is 16 m wide and 36 m long. The east and west fronts are at Z = −14 and +22. Their roses are centred 10.61 m above the datum with a glazed radius near 5.83 m. Three lancets extend from Y = 0.22 m toward the lower rim. The north and south walls are at X = −8 and +8, with roses centred at Z = 0 and Y = 7.36 m. The clustered piers stand at X = ±4.64 m every 4 m except at the crossing. The floor rises to Y = 0.065 m over the three steps between Z = −0.94 and −0.80 m.

For a surface point P and unit source direction d, intersect P + t d with the two vertical wall planes facing the source. Keep the nearest positive distance t and use the in-plane horizontal coordinate and the hit height to sample the aperture. Finite disc size gives a transverse footprint of about **0.0093 t** for a nominal 0.53° diameter. Mip selection is log2 of this width times 128 texels per metre. The finest level limits spatial resolution to about 7.8 mm. A 25 m throw therefore gives 232.5 mm, a 7 m throw about 65.1 mm. The beam footprint along a horizontal floor is foreshortened in reverse by 1/sin h, with 11.47× stretch at 5° and 9.57× at 6°.

The opening canal lies near (−0.863, 0, −7). Its ray travels about 7.09 m and crosses the east glass close to 0.74 m high. At this elevation the lowest part of the circular rose itself would reach a horizontal floor more than 45 m away. I used the low coloured lights of the central east lancet for the opening triplet, and the west lancets for much of the long sunset light. The high rose illuminates elevated masonry. This is a departure from attributing the opening directly to the circular window.

## Sampled throws

The reproducible survey in work/instrument.cjs samples every sixth frame on a 10 cm floor grid and 10 × 20 cm end-wall grids using the generated aperture alpha, the active direction and the simplified pier test. It accepted 7,812,278 sample rays. The values below are sampled extrema for these receivers, including moonlight, before the minimum texture-filter width. They do not bound every possible point arbitrarily close to the glass. Broadening is transverse to the ray.

| Case | Film s | Receiver (X, Y, Z) m | Throw m | Disc width mm |
|---|---:|---|---:|---:|
| Shortest | 26.3 | (7.90, 3.900, -13.99) | 0.2618 | 2.43 |
| Longest | 36.7 | (-7.90, 0.000, -13.20) | 39.9469 | 371.51 |
| East maximum | 34.9 | (-4.60, 0.100, 21.99) | 39.5572 | 367.88 |
| West maximum | 36.7 | (-7.90, 0.000, -13.20) | 39.9469 | 371.51 |
| South maximum | 6.6 | (-1.30, 0.065, 21.90) | 37.0943 | 344.98 |
| North maximum, moon | 31.8 | (-5.80, 1.100, 21.99) | 35.1696 | 327.08 |

## What the shaders do

Stone receives the aperture at its own surface coordinates. Miniature components share the sample at their foundation to keep a house attached to the ground. Paving rises first, architectural mass follows, and the small inhabitants and lamps use a higher threshold. Falling light traverses those ranges in reverse. Different parts of a building can share a threshold. The limited number of stages and footprint samples can be seen along fast edges.

The analytic pier test approximates a cluster by a 0.54 m radius cylinder. A camera-centred 2048² orthographic map follows the selected source for direct shadows. A depth-aware 24-sample volume integral draws the shafts with seeded density, with additional geometry for motes. The implementation does not ray-trace every carved occluder for every scatter sample. Occlusion, coloured spill and emissive bounce are approximations. The north aperture casts no direct solar image on this date. The far edge of the south projection can reach toward the north side, where the strip of floor against the wall is bare.

The vertical sensor dimension in the lens approximation is 24 mm. The camera derives focal length from angle of view and computes a circle of confusion using subject distance, focus distance and f-number. A finite disc gather approximates bokeh and is capped at 19 render pixels. Offline rendering accumulates two or four linear-light samples before tone mapping, reducing the shutter interval during the fastest camera moves. A deterministic fine grain follows conversion to display colour.
