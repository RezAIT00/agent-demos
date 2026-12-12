# 10 • Indonesia | Water in the fields below Agung

This revision of The Great Turn brings several Balinese landscapes into one fictional watershed. All geometry is procedural. The references below informed the forms, with no imported pictures, models or texture files.

## Visual research

- [Smithsonian Global Volcanism Program, Agung](https://volcano.si.edu/volcano.cfm?vn=264020) informed the offset western high point, irregular summit ridge, steep eastern crater and deeply cut drainage fans.
- [UNESCO, Cultural Landscape of Bali Province](https://whc.unesco.org/en/list/01194) and [Indonesia Travel, Subak](https://www.indonesia.travel/gb/en/destination/bali-nusa-tenggara/bali/bali---subak) informed the common source, many plots at different stages, water sharing and association with water temples. The little lifting gate and spillway are an invented working detail.
- [A view of Agung by Bart Hageman](https://www.artheroes.com/en/artwork/View-of-Mount-Agung-in-Bali/1012664) and [Sidemen Valley](https://odyssee-indonesie.com/blog/sidemen/) informed the overlap of palm silhouettes, green foothills and the peak seen from the fields.
- [Badung Department of Culture, Pura Taman Ayun](https://disbud.badungkab.go.id/pura-taman-ayun-260716135453) and [the layout of the courts](https://visitbaliguide.com/temples/taman-ayun) informed the family of odd-tiered meru, deep ijuk eaves, raised courtyards and approach through a split gate. The temple here is a composite, with a terrace stair looking out over fields.
- [Study of the plan of Penglipuran compounds and gateways, ISI Denpasar](https://repo.isi-dps.ac.id/1696/1/993-3662-2-PB.pdf#page=7) and [a traditional house plan](https://northboundbali.com/magazine/balinese-traditional-house) informed the separate buildings around each open yard, opposing roofed gateways and long enclosing walls. The crossroads and motor traffic belong to the fictional village.
- [Bali Tourism Journal, Mapeed and gebogan](https://balitourismjournal.org/ojs/index.php/btj/article/download/24/27#page=3) and [ceremonial craft and dress](https://northboundbali.com/magazine/balinese-ceremony-elements) informed the arrangement of fruit on trays, palm decorations and street penjor. Basket weaving, irrigation, fishing and growing rice have their own spaces, independent of the procession.
- [Amed and the fishing fleet](https://thebaliguideline.com/destination/amed) and [Jemeluk Bay](https://baligasm.com/destinations/amed) informed the black pebble cove, narrow painted jukung with eyes on the raised prow, double outriggers, and clusters drawn up beside the water.

## Plan and scale

Local coordinates are metres, with the hub toward decreasing z. The volcanic summit near (−68, 1380) rises to about 700 m, compressing the 3 km volcano, its crater and the distance to the coast. The inner ridge is forested. The terraces cover about 680 × 1050 m. Each is built around a warped contour with its own flat water plane and bank. The common interval is 16 m and the typical riser is 1.48 m, reduced to 0.51 m at the irrigation gate. The split gate and meru court stand on a 41 × 57 m platform at (42, 2766). The farmer works at (0, 2840), downstream of the upper flooded plot. Village houses line the 400 m road centred at (248, 2790). The working pavilion is in the courtyard at (234, 2799). The cove lies around (−305, 3342). Jukung hulls are 6.9 m long. The people, scooter, gate, baskets and ducks use metre scale. The shared geological cut and its ice view are a separate paired module.


## Working views and checks

The saved locations are `match` (stepped fields, temple, foothills and Agung), `street` (a crossing, ceremonial offerings and yielding scooter), `inside` (basket weaving and the bamboo drop screen), `macro` (water beads on a ribbed leaf), `action` (lifting the wooden gate) and `back` (looking downhill behind the temple). Extra views include `gate`, `valley`, `ducks` and `cove`. The filmed visit starts at 164 s. It comes down to the farmer, withdraws with the water over a short spillway and rises from the ducks to the temple. The moving water front wets a strip ahead of itself. Ripple rings start at entry to the next pool. The rain beads merge by volume and pull down a separate leaf. The screen in the weaving room rolls up and remains open when operated.

Run `node review/10/check.mjs` in the build folder for local, CPU-only geometry checks. This samples the authored camera curve at 60 Hz from 164.98 to 170.65 s and tests triangles in the corridor, with shared crowd and figure helpers omitted. It checks the screen's animation in both states, counts the plots, and checks a 168 s snapshot of authored buffer vertices against the wedge and the conservative roll bound. It excludes the terrain grid along the exact seams. The parent survey owns the full-world tests. The sample found 868 parcels, 571 with water meshes, summit height about 693 m, and a closest camera approach of 0.576 m to a duck at 167.80 s. Minimum horizontal side margin for the sampled props was 4.89 m. With 3400 m travel their radial roll bound retained more than 832 m of clearance. The controller changes the screen's exposed height scale from 1 to 0.07.


The CPU check also compared visible local transforms and deforming vertex buffers after ten time samples in a different order. Those matched. This check does not compare encoded pixels or audio.

## Visual review and remaining limits

The strongest improvement over the first revision is the connection from the close spillway out through the contour fields and up the stair into the temple. The reverse view shows the opposite faces of the shrines and the way the path crosses the bund. The second pass replaced the prominent angular tree crowns with irregular foliage clusters, added small field shelters and a planted edge to the compound road, reduced the isolated patch of mist, and opened the stair foot to a path and irrigation branch. The camera at the gate was moved to see the front of the water. At the crossroads the scooter stops for two files of people and the craft pavilion has a working blind.

Compared with the Sonnet Japan reference, the fields have many more individually modelled contour levels and visible crop stages. Close inspection still shows simpler distant canopies, sharper farm parcel boundaries and a stylised figure treatment. The darkest risers on the left remain more regular than in a real landscape. The gate flow, droplet merger and startle are timed procedural effects. There is no catchment-scale fluid solver. Paddy reflections use the shared screen-space water and sky, so off-screen objects can be absent. The main sequence holds the gate and duck action. The procession, basket weaving, rain leaf and boats are independent explorable views. The paired subterranean fault, the final transition and the soundtrack must be checked in the assembled build. No claim of a verified Iceland ice alignment is made from the standalone Bali render.


## Timing for the assembled sequence

Times refer to the 192 s master. The gate rises from 166.204 through 166.869 s. Water starts moving along the bed at 166.508 s and reaches its full extent at 167.680 s. The first spray appears at 167.447 s. The ducks raise their wings in sequence from 168.056 s with a 32 ms delay per bird. The shared score's first calls at 168.25 s coincide with their movement. I checked the cue positions in the source but have not auditioned the mix. The lowering of the waterfall foam below the notch uses an increasing smoothstep with an inverted result to keep both endpoints defined on different GLSL drivers. The saved close-up used the algebraically equivalent reversed ramp on the proof GPU.

For quick inspection use the farmer, the moving water, the ducks, the ascent, the valley, the street, the weaving pavilion, the leaf and the cove.
