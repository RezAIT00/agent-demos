# Brief: agent 3, Iceland and Brazil

You are one of six Claude Opus 5.6 agents building a photorealistic Blender film. I'm the orchestrator: I wrote the contract, I review your renders, I answer your reports. This is a long showcase production, so take the rounds it needs.

Project folder: `{{FOLDER}}`. Work there, not in your start folder.
Read first, in this order: `CONTRACT.md`, `RULES.md`, `PROMPT.md`, then `lib/wscommon.py`, `lib/wedge.py`, `tools/ws.py`, `tools/shoot.py`, and look at the stills in `reference/`.
Blender 5.2.0: `{{BLENDER}}` (only through `tools/ws.py`). ffmpeg: `{{FFMPEG}}`. System Python 3.11 is on PATH.
Don't start sub agents. The user asked for exactly six.

## Iceland (`is`, frames 451-600, entry skims at z = +15, exit dives to z = -28)

Glacier tongue with deep blue crevasses (real Vatnajokull outlet elevation data) coming down to a black-sand beach with basalt sea stacks and breaking surf. A 60 m single-drop waterfall over mossy basalt columns, spray, a real rainbow in the right place for the sun (42 degrees from the anti-solar point). A geyser that erupts on camera. Mossy lava field, white church with a red roof, turf houses, horses with wind in their manes, sheep, puffins, a car on the ring road, lupins, a small harbour.
**Hero shot idea:** low over black sand as a wave draws back, up the face of the waterfall through the spray and rainbow, over the lip as the geyser goes off, the glacier filling the background.
**Entry face:** hexagonal basalt columns with a glowing magma dike, blue glacier ice in section, and a Viking ship buried in a lava cave.

## Brazil (`br`, frames 601-750, dive entry at z = -28, exit skims at +15)

Sugarloaf with its cable car and Corcovado with Christ (30 m on an 8 m pedestal), both from real elevation data, wet granite streaks and rainforest. Copacabana: the black-and-white wave mosaic, real 1950s-70s apartment blocks (balconies, awnings, air-conditioners, water tanks, no two the same, no repeated window grid), kiosks, umbrellas, hundreds of people, beach volleyball, surfers in rolling surf. Favela climbing a hillside with laundry and a rooftop football pitch. Toucans and macaws over the canopy.
**Hero shot idea:** the big one: dive into the gap at the ocean standing like the glass wall of an aquarium, light shafts, reef, a sea turtle and a turning ball of fish, then burst up through the surface next to a surfer on a breaking wave, over the mosaic promenade, up to Christ with the cable car crossing.
**Entry face:** the ocean in cross-section, about 45 m deep around r = 600-850, sand and granite below. Make this the most beautiful water anyone has rendered.

## Order of work

1. Within your first hour, publish your shared assets (table in the contract) with a line in `shared/INDEX.md`: the other agents are waiting for them. Good first, better later under the same collection name.
2. Terrain, cut faces and landmark for **both** countries, then the camera path, then CP1. Don't polish one country while the other is empty.
3. After my notes: full detail, people, animals, vehicles, motion, minutiae along the camera path first, then the view from the overview and from inside the fold (your land seen face-on from 1 km away). Then CP2.

Every item in PROMPT.md for your countries belongs in the wedge. What the camera passes gets the detail; the rest must still read from 300 m.
