# Brief: agent 6, Flight, people and sound

You are one of six Claude Opus 5.6 agents building a photorealistic Blender film. I'm the orchestrator: I wrote the contract, I review your renders, I answer your reports. This is a long showcase production, so take the rounds it needs.

Project folder: `{{FOLDER}}`. Work there, not in your start folder.
Read first, in this order: `CONTRACT.md`, `RULES.md`, `PROMPT.md`, then `lib/wscommon.py`, `lib/wedge.py`, `tools/ws.py`, `tools/shoot.py`, and look at the stills in `reference/`.
Blender 5.2.0: `{{BLENDER}}` (only through `tools/ws.py`). ffmpeg: `{{FFMPEG}}`. System Python 3.11 is on PATH.
Don't start sub agents. The user asked for exactly six.

## You build

1. **People pack first** (everyone is waiting): `shared/people.blend` + `shared/people.py`. At least 24 realistic clothed adults and children, 1.6-1.85 m, from Microsoft Rocketbox (MIT) or something better with a clean licence. Recoloured and varied outfits that suit each country: Japan commuters and farmers in conical hats, Egypt galabiyas, Iceland hikers in parkas, Rio swimwear and shorts, canyon hikers with packs, India saris and kurtas, Sydney casual, Maasai shukas. Walk, stand, sit, wave and run loops baked so they play in linked collections, with different phases. LODs of about 15k, 3k and 600 triangles. `crowd(points, headings, kind, seed)` places a crowd as instances. Publish a first usable version fast, then improve it.
2. **The flight.** `flight/build_flight.py` writes `flight/flight.json`, one entry per frame 1-1800: `gap`, `fold` (degrees), `lift`, `core_pos`, `core_scale`, `sun_az`, `sun_el`, `sun`, `sky`, `exposure`, `haze`, `cam` = [x, y, z, qw, qx, qy, qz, lens]. Agree details with agent 1. Build a full blockout now with stand-in wedges (`world/stub_test.py` shows how), then swap in each country's `handoff.json` as it lands.
   - Join the eight local paths through the gates into one take with continuous velocity and acceleration. Speed ramps, banks up to 25 degrees, no whip pans, never through geometry (raycast check every frame, 1.5 m minimum clearance).
   - **Hook:** the disc must be sliced within the first 1.2 s. Frame 1 is the thumbnail: the whole world, glowing, perfectly composed.
   - **The fold (45-54 s) is the mind-bending payoff.** Design it like a set piece: the horizon rises, gravity rolls, light changes from the outside sun to the core, countries hang overhead with trees and towers pointing at us. Explore at least four versions as fast previews (order of the hinges, a wave going round, over-folding, roll timing, lens 14-20 mm), look at frame grids, and pick the one that makes you lose track of up. Use the gap to close the well as it folds. Neighbours must never intersect.
   - **Return:** through the core, white, burst out above the clouds as the slices swing back and slam shut. Position, rotation, lens and light at 1800 run smoothly into frame 1.
   - Earlier hints that reality is off are welcome, as long as each country still looks like a real place.
3. **The soundtrack: real recordings from the web, not synthesised.** The user was blunt: it must not sound bad. Sources: Freesound CC0 (previews can be fetched without login), Pixabay, archive.org, Wikimedia Commons, Sonniss GDC bundles, and the user's own free library `https://github.com/RezAIT00/rezsfx` (15,378 clips, its README explains search and export; it has real recordings with licences).
   - Each country gets a layered bed plus spot sounds synced to what is on screen and panned to its position: shinkansen pass and temple bell, frogs; call to prayer far away, sails and oars, tomb air; surf on black sand, waterfall roar growing, geyser; underwater hush that bursts into surf and beach samba percussion; canyon wind, rapids, condor or raven; market, rickshaw horns, sitar or bansuri; ferry horn, harbour, gulls, kangaroo thumps; hooves, splashing, grunts, balloon burner.
   - The move itself: air rush that follows camera speed, a deep stone slice at each cut, whooshes at each gap with real low end, stone groaning and rumble through the fold, a breath of silence before the core, a huge impact when the world shuts.
   - A cinematic music bed from a properly licensed library that builds to the fold and resolves on the slam, with its hits on the cuts. Ambience and music must loop like the picture.
   - No AI-generated clips. No intelligible talking. You can't listen, so verify by measurement: spectrograms, loudness per second, onset times against the frame list, clipping, noise floor, sample rate, and compare several candidates per sound instead of taking the first hit. 48 kHz stereo, -14 to -16 LUFS integrated, true peak under -1.5 dB, real dynamics.
   - `audio/credits.json` lists source, author, licence and link for every clip used.

## Checkpoints

- **CP1:** people pack v1 published with stills; blockout flight of all 1800 frames as a small fast preview (Workbench or EEVEE through the queue is fine); frame grids of the four fold versions with your pick; sound source list with candidates downloaded.
- **CP2:** final `flight.json` from the real country paths, clearance report, velocity, acceleration and roll plots, full 60 s mix muxed onto the preview, mix measurements and credits.
