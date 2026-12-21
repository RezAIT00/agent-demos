# World 3: neon city, night rain

## Place
An invented avenue after three real ones: Nathan Road and Portland Street in Mong Kok (projecting signs, cages, air conditioners), Shinjuku (stacked vertical signs) and Wanhua in Taipei (scooters, arcades, awnings). Neon came to Hong Kong in the 1920s; most of the big signs are now gone and some are kept by [M+](https://www.mplus.org.hk/en/magazine/collecting-conserving-exhibiting-neon-signs-mplus-museum-hong-kong/).
There is no writing anywhere: signs are 20 tube pictures (bowl, fish, crab, lotus, whale and so on), borders and colour fields, and five giants 13 to 15 m tall on open steel: a climbing dragon with its pearl, a leaping koi, a noodle bowl under a tower of steam, a cocktail, an umbrella in the rain. Plates on the cars are blank.

## Dimensions
| | |
|---|---|
| Avenue | 32 m between the house fronts, road 21.2 m, pavements 5.4 m, kerb 14 cm |
| Houses | 30 different fronts, 7.5 to 14.5 m wide, 6 to 13 floors of 2.95 to 3.35 m |
| Viaduct | rail top 7.9 m, two independent halves with a slot of about .9 m between them, so it can part with the street. Pillars 39 x 47 cm (H section with riveted lacing plates every .9 m), paint that flakes down to old green, red lead and rust. Sleepers .6 m apart, dark wet wood; every third takes no light from the opening |
| Train | three cars of 17.2 m, 2.84 m wide, corrugated stainless steel, domed roof, its top 2.83 m above the car floor |
| Taxi, red or yellow | 4.70 x 1.70 x 1.50 m, wheelbase 2.79 m, after the [Toyota Crown Comfort](https://en.wikipedia.org/wiki/Toyota_Comfort), in Hong Kong red with a silver roof |
| Tall taxi | 4.40 x 1.70 x 1.71 m, wheelbase 2.75 m, after the Toyota JPN Taxi |
| Van | 4.70 x 1.69 x 1.96 m, wheelbase 2.57 m, after the Toyota HiAce H200 |
| Saloon | 4.62 x 1.77 x 1.45 m, wheelbase 2.70 m, the size of a Corolla Altis |
| Cabin | not a texture: each ray through a window is followed to the seats, head rests, whoever sits there, the parcel shelf or the window on the far side |
| People | 1.6 to 1.8 m, walking at 1.05 to 1.5 m/s |

## Zipper
| | |
|---|---|
| Material | polished chrome, a small lamp in the top of every tooth |
| Tooth | reach .84 m, height .62 m, pitch .72 m, engagement .36 m |
| Slider | 5.2 m long, wedge 1.35 m, pull 4.6 m |
| Sheet | 420 m long, 2 x 34 m wide, .34 m thick (asphalt on lining), tape 1.35 m, hem 1.0 m |
| Speed | 40 to 50 m/s once running; the train runs 8.6 m ahead of the slider |

**Cloth.** 240 x 112 particles. This sheet does not hang, it is rolled open: a spring force pulls each half toward a curl (up to about 155 degrees at the edge, about 10 degrees over the whole half width), with damping and a slow flutter. Houses lean back by roughly 5 degrees as a result. This is a directed pose with real cloth on top of it, not a free simulation.

## Light
- Every sign, shop, lamp and vending machine is a light source (4121). Their light is summed into a 3D field of 1 x 1.25 x 1.25 m cells holding colour and mean direction. Walls, street, people, rain and steam all read it. Falloff is inverse square, cut at 5 to 17 m. **The field has no shadows.**
- The wet street mirrors the scene in a planar reflection, smeared along the line of sight by roughness.
- The chrome of the zipper follows each mirrored ray to the building fronts (signs and lit windows as simple shapes, coloured by the light field), to the lit rear of the train or to the night sky. The shapes are invented, they are not the real signs at that spot. The window panes of the houses use the same traced street, with the reflectance of glass (4 % head on, more at a slant), each pane tilted by up to 1.4 degrees.
- Behind the panes each ray is followed into a room 2.7 m high with a hanging lamp; curtains (half open or net), slatted and roller blinds and plants on the sill stand in front of it. Colour is only in the cloth.
- The roofs read their own map of lights, seen from above (384 x 1060 cells, two layers): lit stairheads, skylights, terraces, neon along parapets, the glow rising from the lanes.
- The roof pool is lit by lamps in both long walls, 4.2 m apart on each side and staggered. Each throws a cone into the water, which is darker toward the deep end. Every view ray is bent at the rippled surface (n = 1.33) and followed to the floor or a wall, so the tiles (30 cm), the swimming lines and the step from 1.15 m to 3.1 m depth shift with the water. Water absorbs red fastest: (.50, .085, .048) per metre, more than clean water does, so that the colour reads.
- Pink neon flex is sewn along both tapes 1.12 m from the teeth. It lights the asphalt up to 2.6 m to each side.
- Roof pitch: six masts of unequal brightness, 8.3 m high. Each of the ten players throws one shadow away from every mast. Mown stripes, bare earth in the goal mouths, puddles. Fence mesh 6.2 cm, net above it 14 cm, goal nets 11 cm.
- Each car lays its headlight and tail light on the wet road as a soft patch, with a dark contact shadow underneath. The patches are drawn, not traced.
- Through the opening: jungle green, (1.0, 3.6, 1.25).

## Rain
Drops of 2.2 to 3.6 mm, falling at 7.2 to 9.8 m/s. The usual fit to the Gunn and Kinzer (1949) measurements, v = 9.65 - 10.3 exp(-.6 D) for D in mm ([quoted for example here](https://amt.copernicus.org/preprints/amt-2017-401/amt-2017-401-manuscript-version3.pdf)), gives 6.9 m/s at 2.2 mm and 8.5 m/s at 3.6 mm, so the fastest streaks are about 15 % too fast.

## Spill
Sand falls from the dune 120 m above. It is lit gold near the top and darkens as it gets wet on the way down.
