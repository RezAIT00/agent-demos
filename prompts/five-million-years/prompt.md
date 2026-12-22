# Task: Five Million Years

Make a 24-second photorealistic film in Blender: **the whole life of one tropical island in a single, unbroken helicopter shot.** It explodes out of the sea as a volcano, rain carves it into knife-edged green mountains, jungle and waterfalls take it over, a coral reef grows around it, and then it sinks, slowly, until only a perfect ring of coral and palms is left around an empty turquoise lagoon. On the horizon, the next one is already erupting.

Everything in it is true. It is how Tahiti, Bora Bora and every atoll in the Pacific were made. Darwin worked it out in 1842, and nobody has ever watched it happen.

The caption will be: "5 million years in 24 seconds. one shot." People have to believe for a moment that somebody filmed it.

**The bar: a nature-documentary aerial.** Pause on any frame and it should pass for a photograph taken from a helicopter. Not a game, not a diorama, not a "3D render", not a miniature.

## The one idea

**The land lives in geological time. Everything else lives in real time.** Waves roll and break at their true speed, seabirds cross the frame, waterfalls fall, steam drifts, while the mountain behind them rises, splits into valleys, turns green and drowns. That contrast is the whole film. It also keeps the picture calm: no strobing days and nights, no flickering clouds, no time-lapse jitter.

**The light tells the story as one single day.** The eruption is before dawn, the first sun lands on bare black rock, the jungle has the clear light of late morning, noon is over the brightest lagoon, and the atoll is at golden hour going into dusk. The sun moves smoothly and never jumps.

## The story, second by second

| Time | What we see |
|---|---|
| **0.0–2.5 s** | Real time, deep blue before dawn. A volcano has just broken the surface. Black jets of ash burst out of the sea in cock's-tail plumes, a lava fountain roars in the middle, white steam boils where lava meets water, volcanic lightning flickers inside the ash column, and the waves around it are lit orange. **Frame 0 is the most violent moment of the film and the thumbnail.** |
| **2.5–6.5 s** | The land starts to race. Lava flow runs over lava flow, crust blackening behind each glowing front. The cone climbs out of the sea to about 900 m. The fountain weakens, the plume thins and drifts off, the last rivers of lava go dark, and the first sunlight catches a bare, steaming black mountain. |
| **6.5–11 s** | Rain and rivers carve it. Smooth slopes split into gullies, gullies into deep valleys, and the ridges between them sharpen to blades, like Nā Pali or Mo'orea. Black rock weathers to rust red. Sea cliffs form. Green arrives as it really does: first a haze in the wet valley floors and along the shore, then up every slope, until there is forest. |
| **11–14.5 s** | **The breath.** The land all but stops and we are simply there: a living island in full sun. Fluted green cliffs hundreds of metres high, long white waterfalls with mist at their feet, a cap of cloud snagged on the peak with its shadow sliding down the ridges, pale beaches, surf wrapping the headlands, the first pale line of reef offshore. White birds pass close under the camera. This is the second thumbnail. |
| **14.5–20 s** | It sinks. The coast floods into the valleys and turns them into bays. The reef keeps growing up to the light as the rock goes down, so the lagoon opens between them and widens, and the water turns from navy to every shade of turquoise. The mountain shrinks to a few green spires, then to one small wooded hill. Sand islets with palms gather along the reef. |
| **20–24 s** | The last green summit goes under and leaves a deep blue heart in the lagoon. Real time again, golden light. A perfect ring of reef, white sand and palms, surf breaking all round the outside, still water inside. The camera has risen to look down on it. Then, far off along the horizon, a column of ash and a spark of orange: the next island. |

The last frame and frame 0 should sit well next to each other (dusk, eruption glow), so that when the video repeats it feels as if the shot has arrived at the new volcano.

## The camera

- One shot. No cuts, no fades, no hidden wipes.
- A real helicopter with a stabilised camera and a long lens (roughly 45–70 mm full-frame equivalent), 1.5 to 4 km from the subject: a slow, heavy orbit of about 80° over the film, dropping low and close for the breath, then climbing for the ring. Accelerations a pilot would make. A trace of real gimbal drift, no shake.
- The island fills most of the frame at every moment. Never small, never far away. In 4:5, keep the horizon in the upper quarter until the final climb.
- Everything in focus. **No shallow depth of field: that is what makes landscapes look like toys.**

## What makes it real

Collect real photographs of each thing first (Surtsey, Anak Krakatau, Hunga Tonga, Kīlauea's ocean entry, Nā Pali, Mo'orea, Bora Bora, Tetiaroa, Tupai) and hold your renders up next to them.

- **The landscape is simulated, not sculpted.** Run a real landscape-evolution model on a height field: lava piling up, rivers cutting (stream-power erosion with real flow routing), slopes failing at their angle of repose, soil creep, wave-cut sea cliffs, sediment building deltas and beaches, steady subsidence, and coral growing upwards only where the water is shallow and clear enough. Valleys must branch like real drainage networks, and must be the *same* valleys as they deepen and later drown.
- **Scale.** The peak is 900 m and the island 3.6 km wide. Aerial haze that thickens with distance, tiny breaking waves, tree crowns 8–20 m wide, birds a few pixels across, cloud shadows hundreds of metres long. If anything reads as bigger than it is, the island turns into a model.
- **Forest.** Millions of separate tree crowns in many species, sizes and greens, with emergent trees, gaps, palms on the coast, fern and grass on the steepest faces and bare rock where nothing can hold. Never a green carpet or a noise texture. It climbs, thickens and later drowns from the shoreline up.
- **Water.** Colour comes from depth and what lies below it: navy over the drop-off, cobalt, teal, then clear turquoise over white sand, with dark coral heads showing through. Real swell from one direction that bends round the island, breaks on the reef and leaves lacy foam that stretches and fades. Sun glitter that is a field of tiny glints and not a plastic shine.
- **Rock.** Fresh lava is black and slightly glossy, with a skin that cracks and glows. It weathers to grey, brown and rust red, with layers of old flows showing in the cliffs.
- **Ash, steam and cloud** are true volumes lit by the sun and by the lava: dense, cauliflower-edged, dark ash against white steam. Never smooth blobs or fog cards.
- **The picture.** Real exposure and a photographic tone curve with detail in the lava and in the clouds. No orange-and-teal grade, no heavy bloom, no vignette, no oversaturated green.

## The format

1080×1350 (4:5), 24.0 seconds, 60 fps if the full-quality render takes about 5 hours or less, otherwise 30 fps. H.264 High, yuv420p, faststart, CRF 18 or better. No text, captions, logos or watermarks. With sound.

**Sound.** Real recordings only, from free and properly licensed libraries: the roar and crackle of the eruption, thunder in the ash, steam, wind, rain passing over, surf that is always there underneath, jungle birds and a waterfall for the breath, then almost nothing but water and palms, and one very low, distant rumble at the end. Each sound belongs to something on screen, and gets quieter and duller with distance.

## Your folder

Work ONLY inside `{{FOLDER}}`. Apart from tool installs and caches, touch nothing outside it. Read `TEAM.md` there before you start: three people build this together, and it says who does what.

## Delivery

- `five-million-years.mp4`
- `contact-sheet.jpg`: 12 frames spread across the film
- `stills/`: 5 full-quality PNGs from the film, including frame 0 and the breath
- `NOTES.md`: what you built, how the simulation works and the real numbers behind it with sources, every asset and recording used with its licence, the exact render commands, render times, and an honest list of what still falls short
- all the source: scripts, simulation and settings, so the film can be rendered again from nothing

## Quality bar

Look at your own renders constantly, at full size and at phone size, next to the real photographs, and be merciless:
- Would frame 0 stop someone scrolling? Would the breath make them want to go there?
- Does anything look like a miniature, a game, plastic, or a noise texture?
- Is the same mountain recognisable from birth to drowning?
- Does the land ever pop, swim, crawl or slide under its own forest? Do trees float, or stand in the sea?
- Does the water look like water at every depth? Does the foam move with the waves?
- Does the light move smoothly for the whole 24 seconds?

Then fix the weakest thing you can see and look again.
