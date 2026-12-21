# World 5: frozen lake under the aurora

## Place
An invented lake. The mountains follow the [Lyngen Alps](https://en.wikipedia.org/wiki/Lyngen_Alps) in Arctic Norway, which rise steeply from the sea to 1,834 m ([Jiehkkevarri](https://en.wikipedia.org/wiki/Jiehkkev%C3%A1rri)). The ice follows two lakes: [Baikal](https://1baikal.ru/en/priroda/crystal-glass-of-the-baikal-ice) (clear ice .5 to 2 m thick, plates shoved up into hummocks) and [Abraham Lake](https://en.wikipedia.org/wiki/Abraham_Lake) in Alberta (methane frozen in as [stacks of white discs](https://www.atlasobscura.com/places/lake-abraham), one for every step of freezing). No single real place has all three.

## Mountains
Carved, not drawn. The range is pushed up slowly while every stream cuts down in proportion to the root of the area it drains (stream power law, solved as in Braun and Willett 2013, "A very efficient O(n), implicit and parallel method...", Geomorphology 180-181; [summary in Landlab](https://landlab.readthedocs.io/en/latest/generated/api/landlab.components.stream_power.stream_power.html)), and no face may stand steeper than a set limit. Map 13 x 13 km: 200, 400, then 800 cells across, refined on the GPU to 2048 with flutes along the fall line. Afterwards snow and ice are laid over it: hollows and foot slopes are filled to calm aprons, some faces are smoothed to slabs, and the massifs are raised against each other by 42 % of their large-scale relief. The long couloirs are not drawn either: they follow the drainage of the carving, so the more ground runs into a gully, the more snow lies in it. Highest summit **1,640 m** above the lake, shore about 900 m away to the sides and 2.7 km ahead. A few summits stand clearly above the rest, with uneven gaps and low saddles between them; a second, 1.75 times larger range (the same stone, turned) stands 6 to 9 km away and shows through the gaps. Bare rock begins where the face is steeper than about 56 degrees, with a sharp edge that follows runnels along the fall line (46, 17 and 6.5 m apart) and tilted beds of rock; hollows and ledges keep their snow, and a few wide snowfields between the ribs stay calm and almost without detail. How much light and open sky every place sees is worked out once from the height map, so whole faces lie in the shadow of their neighbours. The lower slopes, up to about 200 m, carry closed belts of spruce 6 to 14 m tall that thin out to single trees at their edges. Crests are bare, because the wind keeps them so, and higher up avalanches keep lanes open. The trees are upright cones worked out in the shader of the ground for the place the camera stands at, not separate models; that holds at this distance: the nearest shore is about 900 m away. The walls are not all alike: some are ribbed from top to bottom, others are layered by their beds.

**Glacier.** A valley glacier 340 to 500 m wide comes down 2.6 km from a snow basin at about 850 m to a front 46 m high at the head of the lake: bare blue ice with crevasses across the flow below, an icefall at about 400 m, a dark medial moraine, snow above. Below the icefall lie [ogives](https://www.cambridge.org/core/product/CBA3063F54DD8EAC33EB672C1E0E0448/core-reader), light and dark arcs, usually one pair for every year of flow, here about 87 m apart. How they form is still argued about. Type: the valley glaciers of Lyngen. Its course was chosen to lead the eye to the slider.

**Not real, the light on the mountains.** Toward the head of the lake the moon stands at the side, 25 degrees high. On the west shore it would shine straight onto the faces and flatten them while the team runs past, so there its direction is turned by up to 49 degrees; the map of the shadows is made with the same turned light. The faces it does not reach are deep blue from the night sky. Every slope also gets the light of the aurora it faces: green from the wide sky overhead, and the colour of the piece of sky just above the crest, magenta where the lower border of a curtain hangs there. That light is as strong as a long exposure would show it, not as the eye sees it.

**Haze.** Cold air lies in the valleys (scale height 130 m, from 1 km on), so that each ridge stands lighter than the one in front of it.

## Ice
| | Film | Measured ([Warren and Brandt 2008](https://atmos.washington.edu/ice_optical_constants/)) |
|---|---|---|
| Refractive index | 1.309 | 1.309 at 600 nm, 1.311 at 550 nm, 1.316 at 450 nm |
| Absorption, red, 1/m | 1.55 | .12 at 600 nm, .28 at 650 nm |
| Absorption, green, 1/m | .42 | .052 at 550 nm |
| Absorption, blue, 1/m | .20 | .003 at 450 nm |

**Not real:** the film's ice absorbs about 6 to 70 times more than pure ice. With the true values 1.3 m of ice is nearly colourless, and the deep blue seen on real lakes comes from the many metres of water underneath. The order (red goes first, blue last) is right.

The view ray is refracted and followed 1.35 m down through fracture sheets (baked map, 24 m tile) and eight layers of bubble discs. The discs are flat and white, from 1 to 35 cm in radius, pushed sideways from layer to layer and partly run together, as on Abraham Lake. The water under the ice gives almost nothing back (black ice): most of what one sees in it is the sky. Wind snow lies in long flat fingers across the lake. Reflection is planar, from a second render of the scene.

## Objects
| In the film | Reference | Size used |
|---|---|---|
| Eight sled dogs, the star | [Siberian Husky](https://www.shca.org/siberian-husky-standard): dogs 53 to 60 cm at the withers | .56 m, sculpted as a distance field, 27 bones, 64,000 hairs each (16,000 live); built like a racing dog: deep chest, belly line rising from .28 m behind the ribs to .45 m at the groin, waist about 30 % narrower than the ribs, coat 1 to 3 cm long on the body so that shoulder and thigh stay readable; skull, jaw, lids and lips modelled, eye 22 mm wide |
| Gait | Racing dogs [gallop at 25 to 40 km/h and switch between gallops](https://arxiv.org/abs/2507.14727) | rotary gallop with two suspensions, .375 s per stride, about 9 m/s (32 km/h), so 3.4 m per stride |
| Harness and lines | X-back harness of padded webbing (collar 52 mm, back straps 34 to 38 mm) in scarlet and orange-red with a reflective stripe, tugline, neckline, central gangline, as in mushing handbooks | braided line of 8 to 20 mm |
| Sled | ash basket sled with rawhide lashings | 2.35 x .56 m |
| Booties | worn by racing dogs against sharp ice | in the colours of the team |

**Not real:** the dogs and the sled run on top of the closed zipper teeth, 9.7 cm above the ice, and the rope behind the sled hauls the slider. Each paw comes down where the gait puts it, moved by up to 14 cm along the way so that it meets the flat top of the nearest tooth and never the gap between two.

## Zipper
| | |
|---|---|
| Material | teeth of clear lake ice, sawn blocks with flat, slightly tilted faces, hairline fractures, trapped air and one to three broken corners, no two alike; their edges gather the light of sky and moon, and most carry one small chip that mirrors the moon (edges and chip are brighter than a strict calculation would make them, so that they stay readable in the motion blur); the lantern of the sled (warm, about 2,000 K in colour) shines into them as it passes; slider and pull of frosted silver. The plate of the slider carries a field of madder-red glass enamel between silver wires, with six-armed snow crystals laid in wire ([cloisonne](https://en.wikipedia.org/wiki/Cloisonn%C3%A9)) and an indigo border of cream triangles; the pull has an eight-petalled [selburose](https://en.wikipedia.org/wiki/Selburose), the star of Norwegian mittens. The tape is a warp-faced wool band, 24 warps across: madder red with cream and yellow diamonds and indigo edges, made up for the film in the general manner of northern [band weaving](https://en.wikipedia.org/wiki/Band_weaving), copied from no people's pattern |
| Tooth | reach .42 m, height .34 m, pitch .36 m, engagement .18 m |
| Slider | 2.6 m long, wedge .74 m, pull 2.4 m |
| Sheet | 50 m long, 2 x 8 m wide, .15 m thick; tape .70 m |
| Slider speed | up to 9.4 m/s (26 teeth per second) |
| Scale | 100 m here are 1 m of the jacket: the same zipper is 50 cm long there, with teeth 3.6 mm apart |

**Cloth.** 192 x 96 particles, gravity 9.8 m/s2. Each freed half is drawn by a spring (160 per s2, damping 15 per s) onto a directed shape: it lies flat out to 2.4 to 3.2 m, then rolls up over a crease of about .46 m radius and leans back at about 115 degrees, with a slow wander and flutter. **A directed pose with cloth on top of it, not a free simulation:** real ice would break.
The underside and the bed below the opening are the lining of the child's jacket: gold satin [quilted](https://en.wikipedia.org/wiki/Quilting) in diamonds of 1.3 x 2 m here (1.3 x 2 cm on the jacket), stitched through every 1.35 mm, plain weave of .15 mm yarn, soft down behind it. It hangs 1.6 m below the ice in the middle of the opening and rises to both sides. Satin shows long floats of warp on its face, so its highlight is drawn out across them: here an elliptical (Ward) lobe, .17 along and .46 across the warp, as tangents of the half angle. The pillows are .30 m high; the down lets little light through, the seams and needle holes let through most.

## Sky
- Aurora: eight curtains in a 900 x 900 km map (the seventh is a folded arc right overhead, the one seen through the open jacket; the eighth stands low in the west, behind the peaks the team runs past), hanging along the magnetic field (dip 78 degrees), integrated along the line of sight from 93 to 390 km on a curved Earth. Green oxygen light (557.7 nm) strongest just above 100 km, red (630 nm) around 235 km, pink nitrogen fringe at the lower border, violet above 130 km. [Typical heights](https://en.wikipedia.org/wiki/Aurora): green about 100 to 150 km, red above about 150 to 250 km; sources differ.
- **Not real, overhead only:** above about 27 degrees of elevation, and fully above 58, the rays are bent by slow waves of up to 10 km. True rays are straight; seen end-on, a fold of a curtain then drew a ruler line across the sky. The light from above 112 km is also softened there, which is real: the red oxygen state lives for about 110 s and drifts before it shines.
- **Brighter than real:** colours and brightness are as a long exposure shows them. To the eye an aurora is much paler.
- Moon behind the camera, (1.72, 2.20, 3.25) in the film's units (cooler and dimmer than white daylight snow), and the last light of the sun below the horizon.
- The reflected aurora is **3 times stronger** than the reflectance of ice would make it. It gives the dark lake its second colour.
- **Mirror image near the far shore:** beyond 50 m the reflection is read up to 6 times the local waviness further down. Read at the exact place it picked up the dark foot of the mountains and drew a black line along the shore that was not in the scene.
- Through the opening: the golden lining. Outside the jacket it is a golden evening, and its sun shines through the nylon, more where the down is thin and along the seams. Its light on the teeth and the rolled edges is (5.2, 3.15, 1.15). A thin golden mist, 1.3 m deep, stands over it. The mist is there for the picture; it fades from 33.2 to 33.65 s, before the camera sinks through.

## Spill
Petals and leaves from the jungle drift down, land on the ice and slide with the wind for a moment.
