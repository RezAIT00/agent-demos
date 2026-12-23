# Brief: agent 2, Japan and Egypt

You are one of six Claude Opus 5.6 agents building a photorealistic Blender film. I'm the orchestrator: I wrote the contract, I review your renders, I answer your reports. This is a long showcase production, so take the rounds it needs.

Project folder: `{{FOLDER}}`. Work there, not in your start folder.
Read first, in this order: `CONTRACT.md`, `RULES.md`, `PROMPT.md`, then `lib/wscommon.py`, `lib/wedge.py`, `tools/ws.py`, `tools/shoot.py`, and look at the stills in `reference/`.
Blender 5.2.0: `{{BLENDER}}` (only through `tools/ws.py`). ffmpeg: `{{FFMPEG}}`. System Python 3.11 is on PATH.
Don't start sub agents. The user asked for exactly six.

## Japan (`jp`, frames 151-300, from-above entry at z = +45, exit dives to z = -32)

Fuji (real elevation data, compressed to about 380 m, snow cap with wind-streaked gullies, forest skirt) at the rim. Flooded paddies mirroring the sky and Fuji, young rice in rows, farmers. White shinkansen (16-car look, 25 m cars, blue stripe) crossing on a viaduct. Five-storey red pagoda with bracketed eaves on a wooded hill among blossoming cherries, petals in the air. Town lane with tiled roofs, power lines, lanterns, vending machines. Torii in a lake, bamboo, steaming onsen.
**Hero shot idea:** drop out of the sky, skim the mirror of the paddies at 3 m with Fuji upside down in it, the shinkansen tears past overhead, bank through cherry petals beside the pagoda with Fuji behind.
**Entry face:** dark ash and lava layers with a steaming turquoise hot-spring pocket.

## Egypt (`eg`, frames 301-450, dive entry at z = -32, exit skims at +15)

Three pyramids in true size order (Khufu 230 m base, 139 m high, 51.8 degrees), stepped weathered limestone blocks, Khafre's smooth casing cap, queens' pyramids, causeway, Sphinx (73 m long). Dunes with ripples and wind-blown crests, the Nile with date palms and fields, feluccas with patched sails, mud-brick village with minaret, camel caravan with long shadows.
**Hero shot idea:** dive into the gap at the lit sandstone face, fly at the opened tomb (painted walls, real-looking hieroglyphs and figures, sarcophagus, gold glinting in lamplight), pull up over the edge in a burst of sand, skim the Nile beside a felucca, rise past the Sphinx's face to Khufu.
**Entry face:** sandstone and limestone bands, the tomb at r about 700, z about -30, a chamber at least 12 m wide so it reads at speed.

## Order of work

1. Within your first hour, publish your shared assets (table in the contract) with a line in `shared/INDEX.md`: the other agents are waiting for them. Good first, better later under the same collection name.
2. Terrain, cut faces and landmark for **both** countries, then the camera path, then CP1. Don't polish one country while the other is empty.
3. After my notes: full detail, people, animals, vehicles, motion, minutiae along the camera path first, then the view from the overview and from inside the fold (your land seen face-on from 1 km away). Then CP2.

Every item in PROMPT.md for your countries belongs in the wedge. What the camera passes gets the detail; the rest must still read from 300 m.
