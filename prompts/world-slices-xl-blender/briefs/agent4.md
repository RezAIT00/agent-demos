# Brief: agent 4, United States and India

You are one of six Claude Opus 5.6 agents building a photorealistic Blender film. I'm the orchestrator: I wrote the contract, I review your renders, I answer your reports. This is a long showcase production, so take the rounds it needs.

Project folder: `{{FOLDER}}`. Work there, not in your start folder.
Read first, in this order: `CONTRACT.md`, `RULES.md`, `PROMPT.md`, then `lib/wscommon.py`, `lib/wedge.py`, `tools/ws.py`, `tools/shoot.py`, and look at the stills in `reference/`.
Blender 5.2.0: `{{BLENDER}}` (only through `tools/ws.py`). ffmpeg: `{{FFMPEG}}`. System Python 3.11 is on PATH.
Don't start sub agents. The user asked for exactly six.

## United States (`us`, frames 751-900, entry skims at z = +15, exit dives to z = -32)

The Grand Canyon from real USGS elevation data, compressed so the river lies about 150 m below the rim: stepped cliffs and slopes, buttes and mesas, each band its true colour (pale Kaibab, cream Coconino, red Redwall, dark Vishnu schist), talus, desert varnish, juniper on the rim. Heightfields stretch on cliffs, so use real vertical wall geometry or scanned cliffs there. Green Colorado with white rapids and helmeted rafters. Desert View watchtower, lodge with cars and an RV, hikers and a mule train on a switchback trail, river camp, condors.
**Hero shot idea:** the ground simply falls away under the camera: plunge over the rim, run the river just above the rafts with walls towering on both sides, climb out past the watchtower as a condor crosses.
**Entry face:** the true strata going on below ground, with ammonites, trilobites and one big marine reptile or fish skeleton in the limestone.

## India (`in`, frames 901-1050, dive entry at z = -32, exit skims at +15)

The Taj Mahal at true size (73 m, 4 minarets, plinth, iwans, chhatris, pietra dura inlay, marble that glows with subsurface light at low sun), mosque and guesthouse, red sandstone gateway, reflecting pool with cypresses and quartered gardens. The Yamuna behind it with boats and mist. A dense market town at the wedge edge: awnings, auto-rickshaws, cows, saris, marigolds, spice sacks, washing on the ghats, monkeys on walls. Paper kites.
**Hero shot idea:** dive past the stepwell (Chand Baori zig-zag stairs, hundreds of steps cut in half, green water, people with brass pots), crest through marigolds and kites over the market, then drop to 1.5 m over the reflecting pool and race its mirror towards the Taj.
**Entry face:** alluvial soil bands and brick courses of older cities around the stepwell at r about 700, at least 35 m wide.

## Order of work

1. Within your first hour, publish your shared assets (table in the contract) with a line in `shared/INDEX.md`: the other agents are waiting for them. Good first, better later under the same collection name.
2. Terrain, cut faces and landmark for **both** countries, then the camera path, then CP1. Don't polish one country while the other is empty.
3. After my notes: full detail, people, animals, vehicles, motion, minutiae along the camera path first, then the view from the overview and from inside the fold (your land seen face-on from 1 km away). Then CP2.

Every item in PROMPT.md for your countries belongs in the wedge. What the camera passes gets the detail; the rest must still read from 300 m.
