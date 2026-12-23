# Fill the world (from the user, wins over everything earlier)

After the first renders the user asked for far more detail everywhere, and is right. Look at `status/rev_world.jpg` and `status/rev_over.jpg`. The camera corridors are dressed, the rest of the disc is bare ground with a landmark on it. The wide shots, the fold and every background show that. From now on the whole wedge is the set, not only the path.

## The standard

1. **40 m rule.** Nowhere on the disc is there a 40 x 40 m patch with nothing built, living, growing or geologically interesting in it. Deserts and savanna count too: tracks, scrub, stones, bones, dry streams, ripples, animals.
2. **Ten places.** Every wedge has its landmark plus at least ten more places with a purpose, spread from the tip to the rim and recognisable from 500 m. Your list is below. Swap one only for something better.
3. **Connected.** Roads, tracks, rails, canals, rivers and paths link the places, with traffic on them. Real settlements grow along these, they aren't sprinkled.
4. **Three layers in every frame.** Something within 15 m, a busy middle ground, a full background, at every point of the path.
5. **Every object has small parts.** Roofs have tiles, gutters, aerials, tanks, vents, laundry. Streets have kerbs, signs, bins, cables, bikes, puddles, litter. Fields have rows, ditches, tools, workers. Boats have ropes, nets, crew. Trees have undergrowth, fallen leaves and roots at the foot.
6. **Life.** At least 1,000 people and 100 vehicles or boats in each populated country (400 people in Iceland, the US canyon and Kenya), at least 300 animals and birds in every country, thousands of wildebeest in Kenya. Most of it moving. People do things: carry, cook, trade, play, fish, repair, sleep.
7. **The cut faces are full.** Beside the main secret, each entry face, exit face and rim face gets at least six smaller finds: roots, burrows with animals, pipes and cables, cellars and wells in section, older ruins, geodes, fossils, seeping springs, cave pockets with light in them. Ideas per country below.
8. **It reads as nature and history, not as scatter.** Density follows water, slope, roads and shelter. Keep a few quiet areas so the eye can rest, but never blank ones.

## Budget, reworked so this fits

The film is rendered in chunks. Every chunk loads MAIN of all eight countries, but NEAR and CUT only for the countries the camera is close to. So:

| Per country | Unique triangles | Objects Cycles sees (instances, nested ones counted) | VRAM |
|---|---|---|---|
| MAIN + FAR together, seen from 150 m to 3 km | 8 M | **50,000** | 1.6 GB |
| NEAR + CUT, loaded for your own stretch and the fold pass | 10 M | **80,000** | 3 GB |

- The object counts were cut at 20:15 after agent 1's measurement (`status/agent1.md`): every 100,000 objects cost about 1.2 s per frame, three times that when they move. This does not mean less to see. It means more in each module.
- **Never animate a big scatter in MAIN or FAR.** Put the motion into the mesh of a few modules (a herd, a crowd, a street of cars), or keep it in NEAR.
- Put density into **modules**: a joined mesh of a whole village block, a 25 m forest tile, a market row, a herd of 40, a terrace of fields. One module with 60 trees costs one object, 60 single trees cost 60. Make 6-10 variants per module, then rotate and mirror them.
- Two versions of everything that repeats: the full one in `<cc>_NEAR`, the light one at the same spot in **`<cc>_FAR`**, a collection inside `WEDGE_<cc>` beside MAIN, NEAR and CUT (not inside MAIN). `assemble.py` shows either FAR or NEAR, never both. MAIN is always on and holds what has no twin. No other names for this.
- Share: `shared/` first, before you build a tree, car, boat, house part or animal again. Publish your own modules there when others can use them.
- Time per frame may rise to 15 s on average. RAM is the tightest resource on this PC: no duplicate meshes, no unused images, 2K textures, 1K for small things.

## Places per country

**Japan:** a dense town in the empty front field with a neon-lit shopping street, elevated local line and station; a white castle on a stone base; tea terraces in stripes round Fuji's foot; a hillside path of hundreds of red torii; temple with raked garden; farmhouses with vegetable plots and plastic greenhouses; fishing harbour or lake village with boats and drying racks; school with a baseball field; ryokan and onsen; ropeway up the mountain; pylons, kei cars, koi streamers. *Faces:* a lit metro tunnel with a train in section, old wells, a buried samurai hoard, tree roots, ash layers with leaf prints.
**Egypt:** the mastaba fields around Khufu (they are really there); an excavation with trenches, tents and spoil heaps; a Luxor-style temple with columns, obelisks and an avenue of sphinxes; two villages; irrigated fields with canals, water wheels and workers; palm groves; an oasis; Bedouin camp; coach park and ticket gate with tourists; a second caravan; 30 or more boats and a cruise boat; a Cairo edge with dishes, washing and pigeon towers. *Faces:* more shafts and chambers, a buried solar boat, pots, a crocodile mummy cache, old river beds.
**Iceland:** a coloured fishing town with harbour and trawlers; the round star-shaped sheep pen in use; a glacier lagoon with icebergs and seals; the aluminium plane wreck on black sand; a steaming blue lagoon beside a geothermal plant; a second waterfall and a canyon; mossy lava with fissures; turf village; lighthouse; glowing greenhouses; ring road with bridges and campers; horses in herds; bird cliffs. The land needs rock, tundra, bog and streams, not lawn. *Faces:* lava tubes with ice, steam vents, whale bones, ash layers of dated eruptions.
**Brazil:** a city centre with the Lapa arches and tram, Selaron steps, cathedral; Maracana with a full crowd; the Sambadrome with a parade; a second favela; the lagoon with rowers and a path round it; marina and a cruise ship; football pitches; avenue of imperial palms; jungle with waterfalls, mist, flowering trees, giant emergents and clearings; islands offshore; hang-gliders; roads full of buses and taxis. *Faces:* sewers and a metro, a shipwreck, crab burrows, amethyst geodes, tree roots reaching the water table.
**United States:** a ponderosa forest and village on the rim; the steam railway and its depot; a Route 66 strip with diner, motel, fuel station and signs; Phantom Ranch and the suspension bridge; turquoise side waterfalls; cliff dwellings in an alcove; a natural arch and hoodoos; slot canyons; two more trails; campground; a tour helicopter; bighorns, elk, bison, mustangs. *Faces:* dinosaur trackway and bones, petrified logs, a gold mine with timbers and lamps, a flooded cave.
**India:** three villages with ponds and temples; riverside temples with stepped ghats, bathers and funeral smoke; a hill fort on the inner hill; railway with a crowded blue train and a station; brick kilns; painted trucks on a highway; a cricket match; a wedding procession with elephants; mango groves and a giant banyan; mustard fields with workers and carts; water buffalo; dyers drying cloth in long coloured strips. *Faces:* an Indus-style buried city street, coin hoard, elephant bones, wells, roots of the banyan.
**Australia:** terracotta-roofed suburbs with pools and jacarandas; Luna Park and ferris wheel; an ocean pool and surf beach; botanic garden; Fort Denison; marina, container ship and cruise terminal; vineyards; the outback with homestead, stockyards and cattle, Kata Tjuta domes, a pink salt lake, a dry creek with river gums, opal diggings, camels, emus, kangaroos. The Uluru stripes look like turned wood at the moment. *Faces:* road and rail tunnels under the harbour in section, an opal seam that flashes, megafauna bones, a wombat burrow.
**Kenya (the emptiest one now, so the most work):** snow-streaked Mount Kenya with jagged peaks at the rim as its silhouette; the migration as dark living rivers of 3,000 or more animals; river forest; granite kopjes with lions; three Maasai villages with cattle; a soda lake pink with flamingos; a tented lodge with pool; an airstrip with a bush plane; a market town with painted matatus; tea hills in bright rows; hippo pool; elephant families on worn trails; ten or more balloons. *Faces:* termite galleries in section, a second fossil bed with footprints, lava tubes with bats, roots reaching for water.

## Agent 1

- Chunked loading as above, and the RAM of the full scene to 24 GB or less. **First job:** measure sync time and RAM per 100,000 objects and tell everyone in your status file whether the object budget holds.
- The world around the disc is part of the world: more cloud layers and towers, cloud-tops breaking round the underside, birds in flocks, distant aircraft and balloons, small broken-off islets with trees and falls drifting round the rim, at least ten waterfalls off the edges, vines, roots and nests on the undersides, crystals and glowing seams near the core.
- After each country's update, render the whole disc from the frame 1 and frame 60 cameras to `status/whole_<time>.png`, so everyone sees their wedge among its neighbours.

## Agent 6

- **Crowd modules:** joined groups of 10-40 people doing something together (market, bus queue, football match, beach, field work, procession, audience), light versions included, all moving.
- With this much more to see, let the flight look around: choose lines that pass these places, and use them in the fold. More places mean more real sounds too.

## Order

1. Blocking of all ten places, roads and traffic across the whole wedge in simple but true-looking modules. Render the wedge from above and from 500 m on three sides.
2. Then small parts, life, faces, night lights.
3. Then the hero path once more, and your open notes from me.

**New checkpoint "Fill":** report after step 1 with the four views per country, the object, triangle and VRAM counts for MAIN and NEAR, and a list of the places with their positions. CP2 comes after that.

## Standard check for the "Fill" checkpoint

`shared/gen/census.py` (by agent 2) counts objects, triangles, people, vehicles and animals for MAIN and NEAR and lists every empty 40 m patch with a top view. Read its header, run it on your countries through `tools/ws.py cpu`, and put its output and top view into your "Fill" report. The goal is zero empty patches.
