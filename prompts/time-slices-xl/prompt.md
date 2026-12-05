Create a single self-contained HTML file using three.js that renders a giant spiral staircase of time: ten huge floating slices of one river valley, each showing the same valley in a different era, rising in a helix from the age of the dinosaurs to the year 10,000. Build it at a real, walkable scale. From far away the spiral reads as one sculpture. As the camera descends into any era it reveals the life of that time, down to a trader at a market stall, a mammoth's breath in the cold air and the reflections sliding along a maglev. The page is a world you can fly around and zoom into, and it ships with a cinematic flight up through all of history. This is not a voxel scene and not a tabletop miniature: every slice should look like a real place filmed from a drone, with sculpted terrain, physically based materials, believable water, dense vegetation and real light.

## Scale

- Work in metres. Each slice is a big, round slab 2,000 m across and 300 m thick: a whole valley's worth of land in every era, with room for a town, its fields and its wilderness side by side.
- Everything on it is true size:
  - people 1.7–1.8 m
  - woolly mammoths 3.5 m at the shoulder
  - a tyrannosaur 12 m long
  - a Roman galley 35 m
  - a castle keep 30 m
  - factory chimneys 60 m
  - present-day skyscrapers 200–450 m
- At this scale a person is a speck when the whole spiral fills the frame, and a recognisable human at street level. Detail must hold up at every distance in between.
- Every slice must be dense with minutiae, the small specific things that reward zooming in. The section "Minutiae" below lists the minimum for each era.

## The spiral

- Arrange the ten slices on a rising helix around an empty vertical axis. The helix makes one full turn: each slice sits 36 degrees further round than the one below and higher by one step. The oldest era is at the bottom and the year 10,000 is at the top, so the far future looks down across the empty axis at the age of the dinosaurs.
- Choose the helix radius and step height so that nothing on one slice touches the underside of the slice above, and a camera can fly comfortably between them.
- Every slice carries exactly the same landform, built from one shared base heightfield:
  - a rounded hill about 200 m high with a flat shoulder on top
  - a river 60–90 m wide that swings in a wide S-bend across the floodplain
  - a low rocky bluff on one side
- Orient the landform the same way on every slice relative to the helix: the hill toward the central axis and the river bend toward the outside. Each era then presents the same view as the camera circles.
- Eras may reshape the surface where history would (ice on the hill, terraces, foundations, embankments, ruins). The hill, the bend and the bluff must stay plainly the same place on all ten slices.
- The river links the eras.
  - It leaves each slice through a notch in its rim and falls as a long waterfall into the river of the slice below, cascading all the way down the spiral and off the bottom slice into the clouds.
  - Each waterfall ends in spray, mist and churning foam where it lands.
  - On the top slice, the river rises from a spring near the foot of the spire.
- The undersides taper into broken rock and hanging roots. The whole spiral floats above an endless sea of clouds lit gold on top.

## The cut faces

Each slice is cut clean around its edge like a cake, showing the ground in cross-section. The cut faces are the archaeology of the piece.

- Every slice's cut face holds the buried remains of all the eras beneath it, in order and oldest at the bottom, so the record grows richer as the spiral climbs:
  - deep rock with ammonites and a dinosaur skeleton
  - a mammoth tusk and flint tools
  - potsherds and mud brick
  - Roman roof tiles and a mosaic floor
  - medieval foundations and a well
  - a Victorian brick sewer and iron pipes
  - a subway tunnel with a train standing in it, and bundles of fibre cable
  - strange future strata of glassy, faintly glowing material
- Build these at true scale, so the camera can fly up to a cut face and see a mosaic's tesserae, the bricks of the sewer arch and the bones of the skeleton.
- Give each band its own colour, grain and roughness, so the layers read clearly from a distance and hold up at a few metres: cracks, pebbles, roots and seeping water, not smooth stripes.

## Year markers

Each slice carries its year as a monument on the front of its rim, as tall as a building. It is made the way that era would make it:
- scratched into a cliff
- pecked into rock
- pressed into mud brick
- inlaid in bronze letters on marble
- carved in stone over a gate
- cast in iron on a painted girder
- built from steel and LED
- etched into lit glass
- grown into living material
- finally written in pure light

Use exactly these years: `66,000,000 BC`, `20,000 BC`, `2500 BC`, `AD 100`, `1350`, `1890`, `2025`, `2200`, `4000`, `10,000`. The markers are real geometry lit by the scene, not overlays. Each must be legible in a 1920×1080 frame when its slice faces the camera in the overview, and impressive in close-up.

## The ten eras

1. **66,000,000 BC, the Late Cretaceous.**
   - A forest of tree ferns, cycads and conifers, with steaming swamps in the river's oxbows.
   - A smoking volcano crowns the hill, with a glowing lava runnel down one flank.
   - Titanosaurs wade in the river, a herd of horned dinosaurs grazes the floodplain, and a tyrannosaur stalks the bluff.
   - Pterosaurs glide overhead and dragonflies skim the water.
   - High in the sky above this slice only, the asteroid's fireball streaks toward the horizon trailing smoke.
2. **20,000 BC, the Ice Age.**
   - A glacier caps the hill, with blue crevasses, and calves into a cold, milky meltwater river.
   - Tundra grass and snow cover the ground.
   - Woolly mammoths, woolly rhinos and a reindeer herd roam the valley.
   - Hunters in furs gather around a smoking fire beside mammoth-bone huts. A cave in the bluff has paintings on its walls.
3. **2500 BC, the Bronze Age.**
   - A stepped mud-brick ziggurat on the hill, with a long ramped stairway and a shrine on top.
   - A town of flat-roofed mud-brick houses with courtyards, smoking ovens and a market.
   - Irrigation canals with shadufs lifting water, green barley fields, oxen pulling a plough, and reed boats on the river.
4. **AD 100, classical antiquity.**
   - A marble temple with columns and a pediment on the hilltop, above a forum with colonnades.
   - A stone aqueduct strides across the river on tall arches.
   - Red-tiled roofs, a paved road with carts, vineyards, a crowded amphitheatre cut into the bluff, and a galley rowing on the river.
5. **1350, the Middle Ages.**
   - A stone castle on the hill, with curtain walls, crenellated towers, a keep and banners.
   - A walled town of timber-framed houses around a market square, and a cathedral with a spire and flying buttresses.
   - A stone bridge, a turning watermill, strip fields with ploughmen, and carts on the roads.
6. **1890, the Industrial Revolution.**
   - Brick factories and tall chimneys pouring smoke, and a gasometer.
   - A steam locomotive crosses an iron truss bridge trailing steam.
   - Rows of terraced houses with smoking chimneys, gas lamps, horse-drawn carriages and trams.
   - Barges in a canal with a lock.
   - The river runs grey-brown under a smoky haze that hangs over this slice only.
7. **2025, the present.** A real downtown of today, and the most detailed slice of all when you zoom in.
   - A dense skyline of contemporary skyscrapers crowds the hill, ten or more towers of 200–450 m, each different:
     - a twisting glass tower
     - a tapering supertall with a spire
     - a tower with a diagrid exoskeleton
     - stepped setbacks with roof gardens
     - a slender residential pencil tower with balconies
   - One tower is still under construction: exposed concrete core, steel frame, open floors with workers, safety netting, and two tower cranes lifting loads.
   - Up close the towers must hold up:
     - curtain walls with mullions, spandrel panels and reflections
     - lit office floors behind the glass with desks, screens and people
     - lobbies with revolving doors
     - rooftop helipads, cooling towers and mechanical plant
     - window-cleaning gondolas on the facades
     - aircraft warning lights
   - Streets at the foot of the towers:
     - crosswalks with crowds of pedestrians, traffic lights and lane markings
     - cars, buses, taxis, delivery vans, cyclists in bike lanes and e-scooters
     - storefronts and cafés with lit signs and outdoor tables
     - street trees, a subway entrance, glowing LED billboards and parked rows of EV chargers
   - Around the downtown:
     - a highway interchange full of traffic
     - a cable-stayed bridge with its fan of cables
     - a stadium with floodlights
     - a riverside park with joggers, cyclists and dogs
     - solar roofs, and wind turbines turning on the bluff
   - A plane climbs away overhead.
8. **2200, the near future.** It must be unmistakably the future at every distance, and nanotechnology is everywhere you look.
   - Towers wrapped in vertical forests and living solar glass. Their facades are programmable matter that ripples, shifts colour and re-forms balconies and openings as you watch.
   - A new tower assembles itself: a glittering swarm of nanobots pours up it like a murmuration, laying down structure floor by floor.
   - Roads and bridges heal themselves as shimmering seams close over cracks.
   - A maglev glides on a slender guideway that reconfigures ahead of it.
   - Autonomous pods move on the streets, and quiet air taxis hop between rooftops.
   - Delivery drones move along with small nanobot clouds, and swarms of nanobots form temporary shelters, benches and canopies for people, then dissolve.
   - The river is restored to clean blue, with wetlands, reeds and boardwalks full of people. Filter swarms glint just under its surface.
   - People wear adaptive clothing that changes colour, and nanobots form floating screens around them.
9. **4000, the far future.** Built entirely by nanotechnology.
   - One vast arcology has replaced the city: a terraced, organic megastructure grown over the hill.
     - It has hanging gardens, waterfalls running inside it and glowing seams, and the river is channelled through it.
     - Its surfaces are nanostructured material. From a distance it shines with iridescent structural colour. Zoomed in, the surface resolves into ever finer lattices and fractal trusses, and threads of silver nanobot "rivers" flow through channels in it.
   - Utility fog drifts between its terraces, condensing into bridges, walkways and vehicles where people need them and evaporating behind them.
   - Gardens are tended by tiny glinting machines, and new terraces visibly grow at the arcology's edges.
   - A space-elevator tether rises from its summit straight up and out of the top of the frame, with climber pods moving along it.
   - Platforms float beside the tether, assembled from and repaired by swarms.
10. **10,000, the deep future.**
    - The valley has gone wild again: old-growth forest, a crystal-clear river, and deer at the water.
    - The arcology's ruins lie half swallowed by trees and moss. Here and there a dormant nanobot swarm still glimmers in the moss, slowly rebuilding a wall no one will use.
    - On the hilltop stands a single slender spire, white, seamless and impossibly smooth. It rises far above the slice and is the tallest thing in the scene.
      - Fly close to it and the smooth white surface resolves into an impossibly fine, slowly moving nanolattice, structure within structure.
    - Rings of light turn slowly around the spire in opposite directions, and fragments of stone orbit it in silence.
    - Bioluminescent plants pulse softly in the forest shade.
    - Nothing on this slice is explained.

Every era must read at a glance from its silhouette alone, from the overview.

## Minutiae

Zooming in must always pay off. At ground level each era shows at least these small, specific details, plus many more of your own:

- **66,000,000 BC.**
  - nests of eggs
  - footprints and tail drags in the mud
  - insects and dragonflies
  - scaled and feathered skin on the dinosaurs
  - steam vents
  - a carcass with scavengers
- **20,000 BC.**
  - footprints in the snow
  - breath vapour on the animals and people
  - hides stretched on drying racks
  - spears and stone tools
  - a butchered mammoth
  - dogs at the camp
  - hand prints among the cave paintings
- **2500 BC.**
  - pottery and kilns
  - looms
  - baskets of grain at the market
  - clay tablets
  - goats and donkeys
  - a scribe at work
  - painted plaster
  - fishermen's nets
- **AD 100.**
  - a villa with a mosaic courtyard and fountain
  - shops with amphorae
  - people in togas and tunics
  - legionaries on the road
  - cart ruts in the paving
  - a bathhouse
  - graffiti on the walls
- **1350.**
  - market stalls with livestock
  - a blacksmith's forge throwing sparks
  - stained glass glowing in the cathedral
  - scaffolding on an unfinished tower
  - monks in a cloister
  - laundry, wells and handcarts
- **1890.**
  - cobbled streets
  - telegraph wires
  - painted advertisements on brick walls
  - laundry lines between terraces
  - a newspaper boy
  - lamplighters
  - crates on the canal wharf
  - workers at the factory gates
- **2025.** Everything listed in its era above. You must be able to stop at street level and see a busy, believable city block in every direction.
- **2200, 4000 and 10,000.** Nanotechnology visible at every distance: swarms, self-assembly, programmable surfaces and lattices that grow finer as you approach.

Test this by zooming to 10–20 m above the ground at several points on every slice. No spot should look empty, blurry or generic.

## Detail at every distance

- Design for three viewing distances and make each one rewarding.
  - Overview: the whole spiral. Silhouettes, colour and light.
  - Approach: a few hundred metres. Buildings, roads, forests, herds and rivers.
  - Ground: 5–30 m. People, windows and doors, vehicles, animals, individual plants, ripples and foam.
- Detail must appear smoothly as the camera approaches, with no visible popping. Use LOD chains, impostors only at a distance, chunked instancing and frustum culling.
- Up close, terrain and building surfaces must stay crisp. Layer procedural detail in the shaders (triplanar noise, detail normals, micro-variation) and fade it in with distance, so nothing turns into blurry colour or an obviously repeating tile.
- Populate tens of thousands of trees and plants on the vegetated slices, and thousands of people, animals and vehicles across the eras. Everything is instanced and animated.
- Use a logarithmic depth buffer or a tight per-frame near/far range, so a close-up 3 m from a wall and the full-spiral overview both render without z-fighting.

## Life and motion

- Everything moves from the first frame.
  - People walk with articulated walk cycles along streets, fields and boardwalks.
  - Animals graze, walk and run with real gaits.
  - Smoke, steam and fire move.
  - Boats row and sail, the plough turns soil, and the watermill turns.
  - The steam train, traffic, the plane, the maglev, the air taxis, the climber pods, the platforms, the orbiting fragments and the rings of light all move.
  - Birds fly in every era, from pterosaurs to crows to gulls to drones.
- Water moves everywhere: river currents, the waterfalls between slices, spray, mist and the clouds below.
- Wind moves the foliage, crops and banners on every slice that has them.
- Hide route resets behind terrain or buildings, so nothing ever jumps or vanishes in view.

## Realism

- No voxels, stepped blocks, flat-coloured boxes or simple cones anywhere.
- Sculpt the shared landform as a smooth, high-resolution heightfield, then dress its surface for each era: rock, ice, tundra, farmland, paving, lawn, forest. Blend materials by slope and use.
- Use physically based materials with procedural colour, roughness and normal detail generated in code. Rock, ice, mud brick, marble, timber, brick, iron, concrete, glass, steel and the future's strange materials should each look like what they are.
- Give water reflections, depth-tinted refraction, Fresnel, moving normals, and foam where it meets banks, rocks, hulls and waterfalls.
- Model the architecture with real proportions and detail:
  - the ziggurat's stepped terraces and stairs
  - the temple's columns and pediment
  - the aqueduct's arches
  - the castle's crenellations
  - the cathedral's buttresses
  - the truss bridge
  - the cable-stayed bridge's fan of cables
  - the arcology's grown terraces
- It must read as a real place, not a model of one. Avoid tilt-shift blur and toy-like saturation. Scale cues should say "kilometres", not "tabletop".
- Finish it like aerial cinematography:
  - cascaded soft sun shadows that stay sharp at ground level and still cover the overview
  - ambient occlusion
  - aerial perspective and haze that scale with distance
  - ACES tone mapping
  - restrained bloom
  - subtle film grain
  - clean antialiasing

## Light

- Late golden hour. One low warm sun lights the whole spiral and rims the cut faces. Shadows are cool blue, the sky runs from deep blue to peach, and the cloud sea is lit gold on its tops.
- Each era also brings its own light, so the climb reads as history brightening and changing:
  - lava glow, then firelight
  - oil lamps, then torches
  - gas lamps
  - sodium and LED street lights, lit office floors and billboards
  - the clean glow of the near future, with glittering nanobot swarms
  - the arcology's seams and its iridescent nanostructured surfaces
  - the cool white rings and bioluminescence of the year 10,000

## Exploring the live page

Opened normally, the page shows the whole spiral and slowly orbits it until the user takes control.

- Mouse controls:
  - Drag to orbit, right-drag or Shift-drag to pan.
  - The wheel zooms smoothly toward the point under the cursor, from the full overview down to 2 m above the ground.
  - The camera never passes through terrain, buildings, waterfalls' rock lips or cut faces.
- Keys:
  - `1`–`9` and `0` make an eased flight to each of the ten eras, oldest first (`0` is the year 10,000).
  - `O` returns to the overview.
  - `F` toggles free flight: WASD and mouse look, with Shift to go faster and speed that scales with altitude.
  - `T` plays the guided flight from the video. Any input hands control back.
- A small, tasteful hint panel lists the controls and fades out after a few seconds.
- Performance: at least 40 fps at 1920×1080 on an RTX 4070 Ti anywhere in the scene. The page is ready within 20 seconds and shows a minimal loading indicator.

## The video: the climb through time

One continuous take of exactly 100 seconds, with no cuts, as if one skilled drone pilot flew up through all of history in a single run.

- **Opening.** Start wide on the whole spiral standing above the cloud sea, then descend to the Cretaceous slice at the bottom.
- **Each era, about eight seconds in turn:**
  - Skim low along the river bend with that era's life close to the camera.
  - Pass its year marker close enough to fill a good part of the frame.
  - Climb beside the waterfall that falls from the slice above, through its spray, and up over the rim into the next era.
- **The match-move.** Fly the same path relative to the landform on every slice. The same view of the hill and the river bend returns in each era while history changes around it.
- **Two longer moments.** Within the same 100 seconds, give two eras extra time:
  - In 2025, weave down between the skyscrapers close enough to see people at their desks, then skim the street above the traffic and crowds.
  - In 2200 or 4000, pass close to a nanobot swarm assembling structure, or to a nanostructured surface resolving into its lattice.
- **Cut faces.** On at least three slices, slip past the cut face close enough to see the buried record clearly, and show it growing thicker as you climb.
- **Finale.**
  - Arriving in the year 10,000, glide through the wild forest past the overgrown ruins.
  - Rise up the spire through its turning rings of light.
  - Pull all the way back to reveal the whole spiral, from the bottom slice's underside to the top of the spire.
- **Camera rules:**
  - Follow a smooth spline with continuous velocity and acceleration, faster at altitude and slower near the ground.
  - Keep the horizon level, with gentle banks of no more than 15 degrees.
  - Never clip through or graze anything, and always have a clear subject in frame.
- **Ground-level detail on screen.** At every ground-level moment, people, animals or vehicles must be close enough to read clearly as what they are.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`time-slices-xl.html`** is the single self-contained file.
   - Dependencies: the only external one allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsDelivr or unpkg, loaded via an import map. Generate all models, textures, lighting and lettering in code: no downloaded models, image textures, HDRIs or fonts.
   - Opened normally, the page is the explorable world described above.
   - With `?render=1` it shows no UI and exposes two things:
     - `window.ready`, a promise that resolves when the world is fully built.
     - `window.renderAt(t)`, with time in seconds from 0 to 100. It poses the whole scene and the flight camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. Rendering the same `t` twice must give the same image.
2. **`time-slices-xl.mp4`** is rendered from that same file.
   - Format: 1920×1080, 30 fps, exactly 100.0 seconds (3000 frames).
   - Encoding: H.264 High, yuv420p, CRF 17 or lower, with `-movflags +faststart`.
   - The video is silent and contains no added titles, overlays or UI. The year markers are part of the scene.
   - Capture frames at `t = frame / 30` for frame indices 0 through 2999.
     - Drive the machine's Chrome or Edge with locally installed `playwright-core` or `puppeteer-core`.
     - Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
   - Verify the WebGL renderer uses the real GPU with `WEBGL_debug_renderer_info`. If Chrome falls back to SwiftShader on Windows, try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` or run headed.
   - Capture at 1.5× resolution or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`stills/`** contains 10–12 PNG frames extracted from the finished video. Together they show the overview, every era at ground level, a cut face and the spire.
4. **`NOTES.md`** records:
   - what you built
   - key techniques: scale, LOD, culling, materials, water, the shared landform and the flight path
   - the live-page controls
   - the exact render command
   - total build time

Inspect renders during the build and critique them harshly. Fly through the live page yourself and stop in every era, both from the overview and at ground level. Check each of these:
- Does each era read instantly?
- Does the 2025 slice look like a real downtown of today, crisp down to individual windows, desks and people?
- Is the future unmistakable, with nanotechnology visible at every distance?
- Is the hill and the river bend obviously the same place on all ten slices?
- Can you read every year marker?
- Do the cut faces show the buried record growing up the spiral?
- Do the waterfalls visibly connect each slice to the next?
- At ground level, is there something worth seeing wherever the camera looks, or are there empty plains of flat colour, blurry surfaces or repeating tiles?
- Do people and animals move like people and animals?
- Does it read as a real place rather than a model?
- Does the flight feel like a skilled pilot: smooth, purposeful and never clipping?

Fix visible z-fighting, popping, clipping, aliasing, floating objects and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every two seconds, and watch it through at full speed.

In your final reply, provide:
- the absolute paths to `time-slices-xl.html` and `time-slices-xl.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size
- the live-page controls
- a 3–5 line summary
