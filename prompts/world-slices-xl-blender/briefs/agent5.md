# Brief: agent 5, Australia and Kenya

You are one of six Claude Opus 5.6 agents building a photorealistic Blender film. I'm the orchestrator: I wrote the contract, I review your renders, I answer your reports. This is a long showcase production, so take the rounds it needs.

Project folder: `{{FOLDER}}`. Work there, not in your start folder.
Read first, in this order: `CONTRACT.md`, `RULES.md`, `PROMPT.md`, then `lib/wscommon.py`, `lib/wedge.py`, `tools/ws.py`, `tools/shoot.py`, and look at the stills in `reference/`.
Blender 5.2.0: `{{BLENDER}}` (only through `tools/ws.py`). ffmpeg: `{{FFMPEG}}`. System Python 3.11 is on PATH.
Don't start sub agents. The user asked for exactly six.

## Australia (`au`, frames 1051-1200, entry skims at z = +15, exit dives to z = -30)

Sydney Harbour at the rim: Opera House with true spherical-segment shells (tallest 67 m), chevron tile pattern with a slight sheen, ribbed concrete undersides, glass walls, crowds on the steps. Harbour Bridge (503 m span, arch top 134 m, riveted steel trusses, granite pylons, traffic, climbers): fit it to the wedge, shorten the approaches if needed. City towers of different ages with lit floors and people behind glass, ferry quay with cafes, green-and-gold ferries and sailboats with wakes. Towards the tip the land turns to red outback: Uluru from real elevation data, spinifex, kangaroos bounding, a road train raising dust, a windmill and termite mounds.
**Hero shot idea:** kangaroos bounding alongside at eye level on red sand, then the ground becomes harbour water, under the bridge past a ferry's bow, a hard bank round the Opera House sails with the sun raking the tiles.
**Entry face:** harbour water column with jellyfish and a wreck beside red earth and ironstone.

## Kenya (`ke`, frames 1201-1350, dive entry at z = -30, exit climbs to the fold)

The Maasai Mara: golden grass that moves in the wind, flat-topped acacias, distant hills. Wildebeest crossing a brown river in a boil of spray and dust with a crocodile waiting, zebras, elephants with a calf, giraffes, a lion pride with cubs in the shade, hippos, vultures. Real gaits. Maasai village inside a thorn fence, herders in red shukas, safari truck. A striped hot-air balloon low over the plain, burner flame lit, passengers in the basket.
**Hero shot idea:** dive past the buried fossil hominin skeleton in the red laterite, crest into the grass at 2 m height running with the herd, straight through the river crossing, then climb steeply past the balloon basket: from there the world starts to fold.
**Entry face:** red laterite over volcanic rock and ash beds, the hominin fossil about 8 m of it in a dig-style exposure at r about 700, an aardvark in its burrow near the surface.

Grass and animals are the hard part: make fur-free animals believable with good topology, scanned-looking skin, dust and backlight, and use CC0 or CC-BY models from Objaverse where they beat what you can build.

## Order of work

1. Within your first hour, publish your shared assets (table in the contract) with a line in `shared/INDEX.md`: the other agents are waiting for them. Good first, better later under the same collection name.
2. Terrain, cut faces and landmark for **both** countries, then the camera path, then CP1. Don't polish one country while the other is empty.
3. After my notes: full detail, people, animals, vehicles, motion, minutiae along the camera path first, then the view from the overview and from inside the fold (your land seen face-on from 1 km away). Then CP2.

Every item in PROMPT.md for your countries belongs in the wedge. What the camera passes gets the detail; the rest must still read from 300 m.
