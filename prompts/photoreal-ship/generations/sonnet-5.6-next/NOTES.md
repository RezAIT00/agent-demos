# Storm Petrel: build notes

An original 1860s three-masted full-rigged clipper, about 65 m on deck, in one self-contained
three.js page, `ship.html`, with a 60 s film rendered from the same page.
Built on 2026-12-01 by Claude Sonnet 5.5, working alone with no subagents.

## Change to the brief: crew removed and detail increased at the owner's request, mid-build

The owner changed the brief during the build, and the change overrides PROMPT.md where they differ.

1. **No people.** There's no helmsman, officers, sailors aloft, cook or sleepers anywhere in the
   page, film or stills. The crew module was deleted, and so was the binnacle glow on the
   helmsman's face. The ship looks lived in without them:
   - the wheel is held in beckets and eases a few degrees on its own as the sea works the rudder;
   - oilskins hang from their collar loops and drip;
   - unmade, empty hammocks sway;
   - the galley has a half-eaten meal and a steaming kettle;
   - a handwritten log lies open on the chart table.

   An early oilskin with its sou'wester above it read as a standing man, so the coats were rebuilt
   to hang gathered at the peg with no hat above them.
2. **The effort went into more detail** on the ship and the world:
   - hardware: sheaved and stropped blocks, deadeyes and lanyards, chainplates, cleats, kevels, ringbolts, fairleads, seizings, served rope and baggywrinkle;
   - rope: three-strand lay;
   - sailcloth: patches with two rows of hand stitching, water tide-marks, mildew and rust weeps from the cringles;
   - wood: knots and end grain, pitch weeping from the deck seams;
   - paint: wear through primer to bare timber, with sun bleaching on upward faces;
   - metal: copper plates that each oxidise differently, rust blooms on iron;
   - water: salt crystals, beading on varnish and paint, wetness weighted to the windward, forward and low surfaces, scupper stains;
   - clutter: dense clutter below decks;
   - world: cat's-paws, slicks, wind streaks, spray with a rainbow, cloud shadows, rain curtains, crepuscular rays, surf on the headland and a detailed lighthouse lantern.

## Running it

- **Interactive:** open `ship.html`. It needs a network connection once, to fetch three.js 0.170.0 from jsdelivr.
  - Sound starts on the first click.
  - `1` `2` `3` pick orbit, free-fly or walk.
  - `H` is photo mode, `P` saves a PNG, `M` mutes and `Esc` leaves the film.
  - `?q=performance|high|ultra` sets the starting quality.
- **Render hooks:**
  - `window.renderAt(t)` draws exactly one film frame.
  - `await window.renderAudio()` returns `{sampleRate: 48000, channels: 2, frames: 2880000, pcm: Float32Array}` (interleaved L/R).
  - `?bench` loads the page without starting the live loop.

## Delivered files

| File | Contents |
|---|---|
| `ship.html` | The page (770 KB), interactive, with `renderAt(t)` and `renderAudio()`. |
| `ship.wav` | PCM 24-bit, 48 kHz, stereo, 60.000 s (2,880,000 frames), 17,280,044 bytes; -16.1 LUFS, true peak -2.0 dBTP. |
| `ship.mp4` | H.264 High, yuv420p, 1920×1080, 60 fps, 3,600 frames, 32.8 Mb/s, CRF 16; AAC-LC 48 kHz stereo at 313 kb/s from time 0; 60.000 s, 248,278,028 bytes, +faststart; -16.2 LUFS, true peak -1.8 dBTP. |
| `stills/` | 14 PNGs at 1920×1080, rendered with `node tools/stills.mjs` (10 sub-frames each). |
| `tests/` | The test suite, its output and screenshots, plus `inspect/`, `audio/`, `mp4review/` and `mp4match/`. |
| `src/`, `tools/` | Sources and the build, render and capture scripts. The inspection scripts named below are in `work/`, along with scratch files from the build. |

## Part by part

Rig counts below come from `window.__rigCheck()`, which the tests re-run. Source lines are lines of the modules in `src/`.

**Rig totals:** 1,486 ropes: 938 lines (214 running, 170 standing, 450 ratlines, 104 footropes and foot lines), plus 295 block strops, 174 deadeye lanyards and 79 bolt ropes. 295 blocks, 140 deadeyes, 196 belaying pins in use, 4,867 fittings and 8,544 drawn rope segments.

| Part | What is there | Modules | Source lines |
|---|---|---|---:|
| Hull | Lofted clipper lines with raked hollow entry and rounded counter. Carvel strakes 236 mm wide in 5.4–8.0 m lengths, with seams, butts and treenails drawn per plank. Wales and rubbing strakes, ochre band with gunport lids, freeing ports, mouldings. Copper sheathing in individually coloured sheets with nails, lapped edges, verdigris, weed and barnacles. Red boot-top, salt tide lines, rust and scupper stains. | `12_hull`, `11_materials` | 1,143 |
| Bow and stern | Carved storm-petrel figurehead with swept wings, trailboards, hawse holes with chain, catheads with stocked anchors. Counter stern with five leaded windows, quarter badges, gilded STORM PETREL lettering drawn as strokes, rudder with pintles. | `12_hull` | (above) |
| Decks and structures | Cambered planked decks with real openings and deck prisms, waterways, bulwarks and timberheads, break bulkheads with doors and windows, four ladders, turned-stanchion rails, two skylights, companion hood, hatches with lifted gratings, galley deckhouse with stovepipe, two boats on skids. | `13_deck` | 356 |
| Fittings | Double wheel (lashed in beckets), binnacle, capstan, windlass with chain, ship's bell with swinging clapper, casks, coops, grindstone, pumps, deck and stern lanterns. | `14_fittings` | 211 |
| Masts and spars | Three masts in three lengths each with tops, crosstrees, caps, fids, iron bands and mast coats; 12 yards; bowsprit, jib-boom, dolphin striker; spanker boom and gaff. | `15_rig_spars` | 147 |
| Standing and running rigging | Shrouds with deadeyes and lanyards, ratlines tied with hitches, stays, backstays, bobstays; halyards, braces, sheets, tacks, clewlines, buntlines, leechlines, reef pendants, downhauls, brails, vangs, footropes; pin and fife rails with coils. | `16_rigging`, `18_running`, `19_rope_render` | 861 |
| Hardware | Blocks with shell cheeks, sheave, pin, strop and eye; deadeyes; chainplates; cleats, bitts, kevels, ringbolts, eyebolts, fairleads; seizings; served rope; baggywrinkle. | `16b_hardware` | 201 |
| Sails | 12 square sails, 9 headsails and staysails (one a storm staysail), the spanker, ensign and pennant. CPU cloth: belly, luff, flog, reef, furl into gasketed bundles. Seams, tabling, bolt ropes, reef bands, corner patches, stitched repairs, tide-marks, mildew, rust weeps, translucency. | `17_sails` | 449 |
| Great cabin | Five stern windows, a hanging lamp that swings with the ship, barometer, clock, chart table with a drawn chart and instruments, open handwritten log, window seat, bunk, sea chest, books, chairs, floorcloth, decanter and tumblers whose liquid stays level. | `30_interior`, `32_clutter` | 1,191 |
| Saloon and officers' cabins | Table with benches and a half-eaten meal, tray swinging from the beams, companion ladder, coats. Four officers' cabins behind louvred doors left ajar, each with an unmade berth and pillow, a shelf of books, a flap desk with a candle and its owner's things, a sea chest, boots and a coat. | `30_interior`, `32_clutter` | (above) |
| Galley | Iron range with glowing firebox, copper pots, kettle steaming at the spout, swaying pans, half-eaten meal, scullery table with washing-up, shelves of tins and jars, butcher's block, coal bin, casks, sacks, hanging hams, onions and garlic, wet cloths, broom and mop. | `30_interior`, `32_clutter` | (above) |
| Fo'c'sle | Unmade empty hammocks that swing, sea chests, seabags, dripping oilskins, boots, mess table, mugs, drying line, scuttle and ladder to the hold. | `30_interior`, `32_clutter` | (above) |
| Hold | Ceiling planking, frames, stringers, stanchions, mast steps, two tiers of casks, bales, crates, sacks, dunnage, lashings, pump well and bilge water that slops, two ladders, deck-prism shafts with dust. | `30_interior`, `32_clutter` | (above) |
| Ocean | FFT sea, foam, ship wake, underwater, surf on the rocks. | `07_ocean_sim`, `09_ocean_render` | 928 |
| Sky and weather | Atmosphere, clouds, stars, moon, fog, rain curtains, rays, five weather states. | `01_weather`, `04_atmosphere`, `06_sky`, `09b_fog`, `60_environment` | 1,053 |
| Water and light effects | Bow and impact spray with rainbow, spindrift, rain, deck splashes, drips, scupper streams, green water and its pooling, steam, smoke, bubbles, rain on glass, lightning bolts. | `42_fx` | 713 |
| World and animals | Rocky headland and offshore rocks with breaking surf, lighthouse with lantern room, lens and gallery, 2 albatrosses, 14 gulls, 4 dolphins with splashes. | `43_scenery` | 318 |
| Renderer | Setup, shadows, lighting, post, pipeline, geometry. | `00`, `02`, `03`, `05`, `08`, `10`, `20`, `22`–`25` | 1,557 |
| Motion, film, direction | Ship physics, film events and camera, frame director, ship assembly, scene. | `40`, `41`, `50`, `70`, `89`, `90` | 1,177 |
| Controls, live loop, UI | Orbit, free-fly, walk zones, ten places with routed fly-throughs, weather, clock and events, panel. | `80`, `81`, `85`, `style.css` | 1,045 |
| Sound | Synthesis, engine, score, offline mix. | `82_synth`, `83_sound` | 798 |
| Inspection hook | Interpenetration, rope-against-sail and sea-height probes. | `86_inspect` | 97 |
| **Total** | | | **12,245** |

## Techniques and parameters

### Renderer (custom, on three@0.170.0, GLSL 3)

Passes, in order:
1. Two-cascade sun or moon shadow atlas, plus four cube-mapped lamp shadows (PCSS).
2. Planar reflection of the ship.
3. G-buffer: albedo and roughness, normal and metal or translucency, emissive with room id and baked AO, 32-bit depth.
4. Ground-truth-style AO.
5. Deferred lighting with up to 24 lights (omni, arc-limited, cone and lighthouse beam).
6. Screen-space reflections on wet surfaces.
7. Ocean, with refraction of what lies below it.
8. Half-resolution interior light shafts.
9. Atmosphere, fog and underwater.
10. Forward pass: glass, rope ribbons, spray, rain, deck water, lightning.
11. Accumulation (film) or TAA (live).
12. Bloom, AgX tone map, grade, lens drops, grain and dither.

Other points:
- **Film frames:** 1.5x supersampling (2880×1620), with 6 sub-frames across a 1/120 s shutter. Each sub-frame has Halton sub-pixel jitter and thin-lens jitter for depth of field. The camera shot is fixed by the frame's own time, so no sample straddles a cut.
- **Thin lines:** ropes are camera-facing ribbons with analytic coverage. A rope never gets thinner than a pixel; it fades by coverage instead, so rigging doesn't crawl or break up.
- **Sea and reflections:** only 16 fragment samplers are available through ANGLE/D3D11, so the ocean cascades live in texture arrays and the sky tables share one atlas.

### Ocean
- **Spectrum:** GPU FFT, Tessendorf method with a JONSWAP wind sea plus swell, 256² per cascade.
  - Three cascades with patch sizes 751 m, 117 m and 17.3 m and separate wavenumber bands, so no tile repeats visibly.
  - Deep-water dispersion, quantised to 1/3600 Hz so time can wrap.
  - Choppy displacement; wave height follows the Beaufort wind (Hs ≈ 0.0145·U²).
- **Foam:** from the Jacobian of the displacement. History is sampled on a 0.25 s grid (21 taps, 128²), so foam is a pure function of time. Thresholds are set from measured Jacobian percentiles: about 1 % of the sea breaking at B5 and 8 % in a storm.
- **Small scale:** capillary ripples, wind-gust patches ("cat's paws"), slicks and rain rings.
- **Ship-made water:** bow wave, Kelvin wake (the sharpest diverging waves are removed at low speed, where they drew ruled stripes), turbulent trail, hull wash and bioluminescence in the clearing.
- **Optics:** Fresnel with roughness; sky and planar ship reflection, torn into streaks by the waves; refraction and absorption; light through crests; Beckmann sun, moon and lamp glitter; total internal reflection and Snell's window from below; a split view with a meniscus line when the lens straddles the surface (not clean yet; see limitations).
- **No water inside the hull:** every water fragment is tested against a hull half-breadth table and discarded inside it.

### Sky and weather
- **Atmosphere:** Hillaire tables (transmittance, multiple scattering, sky view) with ozone, for both sun and moon.
- **Clouds:** volumetric clouds on a dome, with weather map, 3D Perlin-Worley shape and detail, cirrus, cloud shadows on sea and ship, distant rain curtains, and crepuscular rays marched through the cloud shadow.
- **Night sky:** stars, Milky Way and a moon with its phase.
- **Five states:** calm dawn, trade wind (B5), sea fog, gale and thunderstorm (B9–10) and clearing, all blended numerically. The sail plan follows the Beaufort number: royals, then topgallants, then reefs, courses, jibs and storm canvas.

### Motion
- **Sea under the hull:** the CPU mirrors the longest waves (about 1,500 spectral modes) at 27 hull stations.
- **Response:** heave, pitch and roll are damped oscillators (periods 6.0 s, 5.6 s and 11.8 s), with wind heel from the Beaufort number.
- **Film track:** integrated once from a fixed state at 60 Hz. Bow slams and counter slaps are detected from the same samples the picture uses.
- **Everything else:** sails, flags, ropes, hanging gear, liquids, spray, rain and birds are closed-form functions of time.
- **Albatross:** a dynamic-soaring path that climbs into the wind, wheels and dives downwind.

### Rig
The rig is data: a list of fittings (pins, cleats, eyebolts, blocks, deadeyes, spar points, points on sails) and ropes that name them. Geometry is generated from that list, and `window.__rigCheck()` walks it.

### Sound (all synthesized)
- **Loops:** noise loops with filters for sea wash, bow, wake, wind, three Aeolian rigging tones (pitch rises with wind), rain on deck, canvas and sea, bilge, stove, kettle, underwater and hull rush.
- **One-shots:** built sample by sample from seeded noise and decaying sine partials:
  - bow booms, counter slaps, green water, crest breaks;
  - thunder: a first blow, a crack when near and a rumble;
  - a bell with 11 beating partials;
  - stick-slip timber creaks, rope groans, squeaking blocks;
  - flogging canvas, wheel chains, lamp chain ticks, drips;
  - gulls, dolphin breath, the underwater plunge;
  - the score (wavetable strings, bass, tremolo and timpani) in D minor, rising with the storm and resolving to D major.
- **Space:** HRTF panners, a generated impulse response for each space (open sea, cabin, saloon, galley, fo'c'sle, hold) and low-pass muffling indoors and under water.
- **Offline mix:** gated BS.1770 loudness to -16 LUFS, then a true-peak limiter at -2 dBTP with 4× oversampling.
- **Bit-exact:** Chrome sums a node's inputs in no fixed order, so the offline graph mixes through trees of two-input adders. Two renders are then identical to the sample.

## Inspection log

What was looked at, what gave the picture away, and what was done. Pictures are in `tests/inspect/`.

### Found by looking at renders
**Sea, sky and light**
- Waves were 30 % too low because of a stray 1/√2. It was removed, and the foam thresholds were recalibrated from measured Jacobian percentiles.
- The sky had fog stripes and a teal horizon. This was a fog-colour sampling error.
- The storm camera went under water. The drone shots now read the GPU sea height and clear the next crest.
- The ship barely moving in calm water drew ruled, parallel stripes beside the hull. These were the Kelvin wake's shortest diverging waves, which now fade out at low speed.
- A midday gale rendered nearly black. Exposure now opens under heavy overcast when the sun is high.
- The dusk gale sky came out blood red. Low-sun colour is now greyed under thick cloud.
- Moonlit sails were nearly black. Exposure was raised, and the film now ends as the sky begins to pale.
- The great crest at 45 s couldn't be read in the dark. A lightning stroke was moved to light it.
- The lighthouse beam was about 300× too weak to see at the ship. With a new falloff it sweeps through the fog and backlights the rig. It then showed as a hard white bar on the storm horizon, so its strength is now tied to fog density.
- **Waterline crossing:** the half-submerged frame showed a white void. The sea within the near-clip distance was being cut away. The near plane is now pulled in at the surface, and anything found below the sea is shaded as under water.
- **The worst one:** the ship's reflection had never appeared on the water. The mirrored camera's image was read without flipping it, so it landed in the sky area. At dawn the ship seemed to float above the horizon. It's fixed, and ripples now tear the reflection into vertical streaks.

**Ship and interiors**
- The first figurehead looked like a swan. It was rebuilt as a stocky petrel.
- Interior walls showed fine cross-hatching. The room number was interpolating to 2.9999997 and decoding as the wrong room, so it's now encoded with a margin.
- Sail bump noise drew harsh vertical scratches. It's now soft puckering between the seams.
- Paint chips on the topsides looked like leopard spots. They're now scuffs drawn out along the hull in clusters.
- From under the keel, bright rectangles showed on the hull. Bales and crates in the hold were passing through it below the waterline. All below-deck geometry is now held inside the hull lining.
- Daylight showed at the great cabin's after corners because the side lining stopped short of the stern.
- A bright line crossed the fo'c'sle bulkhead. The main deck ran 0.35 m past the break.
- A glowing tube stood in the hold. It was a mast below deck being lit as if outdoors, so each compartment now has its own lit mast section.
- A coat with its sou'wester above it looked like a standing man.
- Bow spray drifted inside the fo'c'sle and the cabin. Spray is no longer drawn below decks.
- The galley looked bare, so a second pass filled it.

**Found by studying the final frames and stills at full size** (the film was then rendered again)
- Mildew on the sails drew as square pixel blocks. It's now irregular round spots.
- Under water, the copper sheets differed so sharply that they read as a checkerboard. Their contrast was reduced and each sheet given its own mottling.
- Small white triangles dotted the fo'c'sle sides. They were the tips of the beam knees poking 3 cm through the lining.
- **Ropes passed through sails.** A new check (`__ropeSail`, `tests/inspect/rope_sail.json`) found 26–35 line-and-sail pairs crossing, mostly the fore and upper main braces cutting through the sails on the next mast. Those braces now lead to the rail ahead of those sails. 11–17 pairs remain, depending on the wind (see limitations).
- Storm wind streaks looked like painted white lines. They're now broken, fainter ribbons.
- The great cabin's after corners still showed a wedge of daylight and got quarter linings.
- The climb down into the hold was nearly black, so the exposure now opens there.
- In the storm shot, headsail gear swept right across the lens, so the camera swings wider.
- Lamp halos swelled into walls of brown light in heavy rain and were tightened (fog keeps its full halos).
- **Dark disc in the lighthouse glare.** Looking almost straight up the beam, its maths became unstable and sampled behind the lamp. It now uses equi-angular sampling around the lantern.
- A regular dotted grid showed in thin night cloud. It was the cloud march's dither pattern, which a 3×3 resolve now removes.
- Funnel smoke read as a brown stain in the fog. It's now thin, pale haze.
- The trough shot's great wave had no foam, so it didn't read as breaking. In a full gale the steep crests now break into torn white water.
- **The skylight wells were open at the sides.** The ceiling and deck openings were 16 cm apart, so from inside the cabin you saw the underside of the deck. Each well is now boxed in.
- The cabin lamp and the saloon tray hung from empty air in the middle of those openings. Each now hangs from a bar across its well.
- The open log book's pages faced downward.
- **The officers' cabins were missing.** The saloon had partitions and closed doors with nothing behind them. A final check against the brief caught it, and four cabins were built.

**Water effects**
- Bow mist looked like smoke, so it was thinned.
- Water on deck looked like spilt milk. It's now clear green water with torn rafts of foam.
- Under the green sidelight the same water glowed like a flat panel. Its response to lamps was reduced.
- Cartoon-like lens drops were softened twice.

**Determinism** (`renderAt` must give the same picture in any order). Four hidden dependencies on earlier frames were found and removed:
- The lighthouse beam light was posed after the lights had used it, so it showed the previous frame's angle.
- The atmosphere tables were rebuilt only when haze had moved past a threshold.
- Moving rig fittings that hang from other moving fittings read stale positions.
- The reflection target was cleared at its top level only, leaving older mip levels behind.

**Sound**
- Two offline renders differed by up to 6.5e-7, so the mix was rebuilt from two-input adders.
- Distant thunder faded in so gently that it arrived up to 168 ms late by ear. Each stroke now starts with a soft first blow on the exact sample.

### Automated checks
- **Rig:** `window.__rigCheck()` walks the rig description, and it passes with **0 errors** (`tests/rigcheck.json`).
  - Every rope starts and ends on a fitting of a permitted type. For example, a running line starts on cloth, a spar or an eyebolt and ends on a pin, a cleat or a spar.
  - Every point where a line changes direction is a block, a sail point, a hitch, a spar or an eyebolt.
  - All 2,956 drawn rope ends sit within 0.002 mm of their fittings.
  - All 4,755 fittings in use were checked against what holds them (rail, mast, yard, strop, sail, deck, hull and so on), each with a tolerance for its kind. The largest gap, excluding strops, is 0.38 m, within the allowance for gear that stands off the deck.
  - **What it doesn't check:** whether a line passes through a sail on its way. That's a separate check, described above.
- **No water inside the hull** (`work/dry.mjs`, `tests/inspect/dry.json`). The sea can be painted magenta and counted:
  - Six windowless views (hold fore, aft and down into the bilge; fo'c'sle fore and aft; saloon floor), each at 11 moments through the heaviest part of the storm: **0 sea pixels in all 66 frames**.
  - To show the counter works, the same mask from outside the ship counted 113,855 sea pixels.
  - The great cabin and galley views do see sea pixels, but only through the stern windows, deckhouse windows and open door (`dry_throughopenings_*.png`).
  - Cutaways with the near half of ship and sea removed (`section_*.png`) show dry holds with the storm sea stopping at the planking.
  - Ordinary views from inside during the storm are `dry_view_*.png`.
- **Back faces** (`work/backcheck.mjs`, `tests/inspect/backface_*.png`): 26 views with back faces painted magenta. 
  - **Outside the ship:** 0.00–0.52 % of pixels per view (the eight orbit views are at most 0.09 %).
  - **Below decks:** 0.03–1.93 %, except the view aft in the fo'c'sle at 4.2 %. The two views into the officers' cabins are 0.14 % and 0.08 %.
  - **Found by this check and fixed:** all of these were wound inside out or left open: every deck, the galley floor and one wall, all swept timbers, floors, bulkheads, the boats, the chart, the bunk blanket, animal bodies, the cabin quarter linings, the skylight wells and the log-book pages. Lighting had hidden most of it, because the shader flips the normal on a back face.
  - **What's left:** single sheets of cloth seen from behind (hammock bedding and clews, which make up most of the fo'c'sle figure), the open mouths of boots and mugs, and slivers at some timber joints and at the bow.
- **Interpenetration** (`work/pen.mjs`, `tests/inspect/penetration.json`): 48 moments across the film, storm included.
  - 2,333,712 tested vertices of 55 swinging and liquid objects: **0 through the hull**.
  - 1,068,164 sail vertices: **0 through a mast or a deck**.
  - The one flag is the bilge water surface tipping below the well's floorboards, which can't be seen.
- **Motion** (`tests/inspect/strip_*.jpg`, six consecutive moments each): flogging jib, green water over the bow and running aft, swinging hammocks, the bell stroke (the clapper meets the bell on the strike), a dolphin leap, the cabin lamp swinging, and bow spray.
- **Determinism:** 12 film times rendered forwards and then backwards, with six of them a third time, gave bit-identical pictures. The test suite repeats this in shuffled order and again in a fresh browser session.
- **Audio** (`work/audiocheck.mjs`, `work/sync.mjs`, `tests/audio/`): 
  - **`ship.wav`:** 2,880,000 frames (60.000 s), -16.1 LUFS integrated, true peak -2.0 dBTP.
  - **AAC inside `ship.mp4`:** -16.2 LUFS, true peak -1.8 dBTP.
  - **Faults:** sample peak -2.0 dBFS, 0 clipped samples, DC offset 0.0008, 0 click candidates (second-difference test), and no 100 ms window quieter than -60 dBFS.
  - **Level per section (RMS, dBFS):** dawn -26.8, trade wind -17.9, below decks -21.1, fog -26.2, storm -14.4, clearing -21.0.
  - **Spectrograms** (one per section, viewed as images; `tests/audio/spectrograms_all_sections.png`):
    - The bell strokes in the fog show as stacked partials at their scheduled times (28.55, 28.98, 30.20, 30.63, 32.55 and 34.35 s).
    - The highs drop out during the underwater dip (about 12.4–13.7 s) and from about 19.4 s below decks.
    - The gale fills the band with wind and rain.
  - **Sync** (each family rendered as its own stem and its onsets measured; `tests/audio/sync.json`):

| Sound | Onsets measured | Worst offset | Mean offset |
|---|---|---:|---:|
| Bell stroke | 8 of 8 | **1 ms** | 0.1 ms |
| Bell clapper in the picture, against the strike time | 8 of 8 | **1.5 ms** | |
| Bow boom heard on its own | 6 of 6 | **8 ms** | about 7.5 ms |
| Thunder, against flash time + distance / 343 m/s | 8 of 9 | **49 ms** | 19 ms |

  - **The one large slam figure:** the second thud of the big sea at 46.05 s measures **181 ms** late. It lands 0.22 s after the bow's own impact (45.83 s, measured at 8 ms) and is buried in its tail, so the detector only picks it up once it rises above that tail.
  - **Masked onsets:** one more thud (40.72 s) and one thunderclap (46.68 s) are masked by earlier sounds and couldn't be measured.
- **Final MP4:** 
  - **Frames reviewed:** 21 frames pulled from the finished `ship.mp4` (the first, one every 3 s, and the last) are in `tests/mp4review/`, with a contact sheet, `final_sheet.jpg`.
  - **Matches the page:** 18 frames across all six shot segments were compared with fresh `renderAt()` pictures from the final `ship.html`. They match at 35.3–41.3 dB PSNR, while a frame only 6 frames away scores 12–34 dB (`tests/mp4match.json`).
  - **Render history:** after the last full render, changes were made inside the great cabin and saloon (lined skylight wells, hanging bars, log pages, the officers' cabins). Only the shot that shows those rooms (frames 1080–1295) was rendered again, and the 18-frame match across all six segments was then repeated against the final build.
  - **Container:** 3,600 frames decode, and the `moov` atom comes before `mdat`.

## Realism critique of the final stills

These are judged against the brief's bar, "nothing that reads as CG". **The film and stills don't fully meet it.** The wide exteriors in daylight, the rig close-up and parts of the storm come close. Most interiors, the animals, the figurehead and several water effects still read as a good real-time render rather than a photograph.

| Still | What works | What gives it away |
|---|---|---|
| 01 full sail, dawn | The most convincing frame: light through backlit canvas, reflection, sun path, high cloud. | The cirrus ripples in a regular, procedural way. A faint pale vertical shaft right of the ship looks like a lens artifact. The calm water's ripples are very even. |
| 02 trade wind, midday | Believable sea and sky, correct sail stack, good scale. | Every sail has the same stain pattern, tone and smoothness, with no hard creases against gear. The deck is bare and tidy. The dolphins and the flat tan headland are weak. |
| 03 bow wave and figurehead | Rope lay, bowsprit ironwork, the green water at the stem. | Spray is white dots of similar size, and the mist looks like smoke. The rainbow is a thin stripe on sparse drops. The figurehead is a smooth bird with slat feathers, the weakest object in a hero shot. The dolphin is glossy plastic. |
| 04 underwater hull | Copper sheets with varied oxide, weed and barnacles, bubbles, the underside of the surface, soft shafts. | The sheets are flat, crisp rectangles with no dished metal, laps or visible nail rows at this range. A pale rim runs along the lower edge. The colour is almost a single teal. |
| 05 deck from the main top | A real sense of height, dense rigging, the lay visible on near ropes. | Near ropes look like uniform tubes with a painted spiral and run dead straight. Baggywrinkle reads as a black burr. The deck far below has little on it. |
| 06 captain's cabin | Window light, the shaft from the skylight, the lamp. | Probably the most game-like frame: surfaces too clean, razor-straight furniture edges, a perfectly regular carpet, a chart that reads as brown blotches. The shaft is too even, and the wide lens makes the room look large. |
| 07 fo'c'sle | The warm lantern, daylight patches, the sense of a low deck. | The bedding looks like crumpled faceted paper, the hammock clews like stiff striped triangles on floating rings, and the boots like props. The floor is large, empty and evenly lit. |
| 08 cargo hold | Depth, frames and stringers, dusty light. | The cask rows merge into long striped pipes instead of separate barrels. The grain is stretched into streaks, and the shafts are too parallel and regular. |
| 09 fog and lighthouse | The soft glare backlighting the canvas, and the wet reflections. | In this frame the light reads as a glare more than a beam; the sweep shows in the frames around it. Rigging stays too crisp and reddish for the distance, and the sails look like flat cut-outs. |
| 10 storm lit by lightning | Heel, spray bursting at the bow, rain, light spill and coloured reflections: a strong picture. | It reads as flat overcast daylight, with no hard flash shadows. The rain streaks all match, the swell has combed, contour-like streaks, and the furled headsails look like striped sausages. |
| 11 storm, own lights only | Mood, lamp reflections, the green sidelight on the water. | Very dark. The halos are broad brown haze, the sails are flat black shapes, and the right third is murk. |
| 12 trough with a breaking crest | Scale of rig against sea, rain, scupper streams. | **The weakest against the brief.** The "huge crest" is a broad, smooth swell with a thin lip of foam, with no steep or overhanging face and no thrown spray. The foam has no volume. |
| 13 moonlit clearing | Moon-edged cumulus, stars, lit windows, the moon's path. | The bioluminescence is an even cyan band with hard sides, like a painted strip rather than light stirred in turbulent water. The stars are too dense and uniform, and the sails are very dark. |
| 14 rigging against the sky | The best close detail: translucent canvas, seams, shadows of mast and yards through the sails. | The lines are perfectly straight and alike, the sail edges have no thickness, and the weathering repeats. |

**In motion**, the dawn approach, the pass by the hull, the fog and the moonlit run hold up best. The spray, the dolphins, the climb into the hold (very dim) and the darkest storm frames hold up worst.

## How it stayed pure code

- `ship.html` is the concatenation of `src/*.js` and `src/style.css` (`node tools/build.mjs`). Its only import is `three@0.170.0` from jsdelivr, through an import map.
- Every texture (noise, wood, grime, canvas, foam, ripples, cloud volumes, weather map, sky tables) is generated by shaders at start-up. The hull, rig, sails, fittings, furniture, landscape and animals are built from code. The chart, the log book's handwriting and the gilded lettering are drawn procedurally.
- All sound is synthesized. There are no samples and no `decodeAudioData`.
- The UI is HTML, CSS and inline SVG paths, with system fonts.
- No stock `Water` or `Sky`, no physics or audio libraries, no asset files, no data URIs and no baked tables. The audit is part of the test suite (last test).
- playwright-core, Edge and ffmpeg are used only to test and record.

## Test results and measured frame rates

**50/50 pass** on the final build.
- **Run it:** `node tests/test.mjs`. The output is in `tests/output.txt`, details in `tests/results.json` and screenshots in `tests/shots/`.
- **Conditions:** the final run started at 17:37 UTC with the GPU showing 0 % load.

**What the tests cover:**
- **Boot and sound:** boot on the real GPU with no console errors; audio starts only after a click; mute, volume, score and bell.
- **Cameras:** orbit and free-fly; flights to all ten places, checking arrival, compartment, under-water state and that there is a flight in between rather than a jump.
- **Walking:** the view rides the ship (5 mm drift while standing still), and seven routes through doors, up both ladders and down the hatch.
- **Weather and time:** five presets; wind, cloud, fog and rain sliders; the time slider and its four buttons; moon phase; cycle mode with the watch bell.
- **Lights and events:** the three light switches; lightning, with thunder delayed by distance / 343 m/s.
- **Interface:** fps readout, three quality settings, photo mode, saving a PNG, film playback and `Esc`.
- **Render hooks:** `renderAt` is identical in shuffled order and in a fresh session; `renderAudio` is identical between calls.
- **Geometry and physics:** the rig check, and CPU against GPU wave heights (RMS error 0.17 m on a 0.53 m RMS sea, and 0.33 m on a 1.95 m sea).
- **Pure code:** an audit of `ship.html`.

**Failures in earlier runs, and the fixes:**
- **A real fault:** the poop ladder couldn't be climbed, because the deck planks under it were walkable.
- **Test mistakes:** the light-switch test compared frames while the clock was still running. The wave-height test asked about a moment it hadn't rendered (it also read a wrong field name at first). Both tests were corrected without loosening their pass limits.
- **A weak test:** the moon test only asked whether the picture changed. It now requires the full moon to be brighter.

**Frame rates at 1920×1080 output** (frames per second). The first figure is a benchmark of 150 frames drawn as fast as the GPU allows. The figure in brackets is the on-screen readout; the test browser runs with vsync off, so it can exceed the display rate.

| Quality | Internal size | Open sea, trade wind | Gale at night | Captain's cabin | Bow wave |
|---|---|---:|---:|---:|---:|
| Performance | 1440×810 | 116 (125) | 84 (89) | 118 (132) | 67 (68) |
| **High** | 1920×1080 | **106 (118)** | **80 (88)** | **107 (131)** | **57 (57)** |
| Ultra | 2496×1404 | 94 (107) | 62 (70) | 80 (93) | 44 (44) |

The target is at least 30 fps on High on an RTX 3090. The slowest High figure in the final run was 57 fps (earlier runs went down to 55). Performance and High run close together, probably because CPU work (sail cloth and rope updates) limits the live view more than pixel count does.

**Motion** (`tests/inspect/motion.json`):
- The roll oscillator's natural period is 11.8 s, inside the brief's 10–14 s. What you see is that period mixed with the passing waves.
- Mean heel is 3.5° at calm dawn (range 2.7–4.0°) and 9.9° in the trade wind (range 5.1–12.2°).
- **In the storm** the mean is 14.9° and rolls reach 19.8°, **above the brief's 5–15° range**.

## Render commands

Run from this folder. Needs Node 25, ffmpeg on the PATH and Microsoft Edge; `tools/node_modules` holds playwright-core 1.56.1 and three 0.170.0.

```
node tools/build.mjs                    # src/ -> ship.html
node tools/render.mjs audio             # ship.wav, 48 kHz stereo 24-bit, 60.000 s
SAMPLES=6 CRF=16 node tools/render.mjs video      # six per-shot H.264 segments in work/segments/
node tools/render.mjs video 4           # re-render one shot only (0..5)
node tools/render.mjs mux               # ship.mp4 (+faststart, AAC 320k)
node tools/stills.mjs                   # stills/*.png at 1920x1080
node tests/test.mjs                     # interactive test suite -> tests/results.json, output.txt, shots/
```

Frames are captured by calling `renderAt(i/60)`, reading the canvas back as raw RGBA and sending it over a local WebSocket (a small receiver in `tools/wsframes.mjs`) into ffmpeg:
`libx264 High, preset slow, CRF 16, yuv420p, BT.709 tagged`.
Capture ran in Edge through playwright-core with ANGLE/D3D11 on the RTX 3090.

## Honest limitations

- **Sails** are a closed-form cloth model, not a simulation. They belly, luff, flog, reef and furl, but don't crease against gear or collide. Furling swaps the sail for a gasketed bundle.
- **Ropes** are sagging ribbons. Sheaves don't turn and lines don't run through the blocks when the yards move.
- **Rope against canvas:** 11–17 line-and-sail pairs still intersect, depending on the wind, each at only one or two rope segments. They are a few stays at a sail, headsail sheets against the next sail forward, two staysail sheets or halyards against a square sail, the spanker topping lifts, and in a calm a couple of shrouds and one mizzen sheet (`tests/inspect/rope_sail.json`). A real rig would chafe in some of these places, but cloth should never be pierced. Also, the fore and upper main braces now lead down to the rail. On a real clipper they usually lead aft to the next mast.
- **Ship motion** is three damped oscillators driven by sampled wave heights. It doesn't integrate pressure over the hull, and there's no leeway or added mass.
- **Water aboard** (green water, scupper streams, pooling) is layered geometry and particles, not a fluid simulation. Spray is camera-facing sprites that can look soft in close shots.
- **Interior light** is room-bounded lamps and window lights with an approximate bounce term, with no true global illumination. Some corners below decks are flatter than a photograph.
- **Animals** (dolphins, gulls, albatross) and the figurehead carving are simpler than the hull and rig, and the closest views show it. The film's dawn albatross is only a speck.
- **The headland** is the least detailed thing in the world. Its surf is a shader band, not breaking water.
- **Walk mode** uses hand-built walkable zones. Doors don't swing (the walker passes through them), you can't go aloft, and furniture collision is by box.
- **Exposure** is worked out from sun height, weather and compartment (plus a scripted curve in the film). It isn't metered from the picture.
- **Officers' cabins:** you can see into them and fly into them, but walk mode doesn't go through their doors.
- **Waterline view:** when the lens straddles the surface, a flat, featureless band of water colour shows between the two halves, and it looks CG. For that reason still 04 is a fully submerged view of the hull, which the brief allows. The live "Waterline" place and the film's half-second crossing still show it.
- **Determinism scope:** frames are bit-identical in any order and in a fresh session on this GPU and driver. That needs a warm-up: the driver could re-optimise a shader soon after first use, which shifted a few pixels by 1–3 levels. The render hooks therefore draw a set of warm-up frames first (`?bench` does it at load, about 15 s). Another GPU will produce slightly different pixels.
- **Live view:** temporal anti-aliasing can leave faint trails behind fast spray. The live sound has no offline limiter, so its loudness differs a little from `ship.wav`.
- **Inspection scope:** the water test counts sea-surface pixels. It doesn't cover spray or deck water, which are separate effects drawn outside the compartments. The interpenetration sweep covers swinging objects against the hull and sails against masts and decks, not every pair of objects.
- **Audio:** judged only by measurement and spectrograms. I can't listen to it.
- **Platforms:** tested only in Edge with ANGLE/D3D11 on an RTX 3090. It needs WebGL 2 with float render targets, plus a network connection for three.js. Phones were not tested.

## Time taken

About **4 h 51 min** of wall-clock time, from 06:53 to 11:45 local on 2026-12-01. That includes building, inspection, repeated film renders (about 15 minutes for a full one) and the test runs.
