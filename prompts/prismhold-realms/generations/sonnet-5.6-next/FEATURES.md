# Prismhold: Realms feature ledger (final)

This is the ledger of `prismhold-realms.html`, the Realms version of Prismhold. It carries over every row of the previous ledger (`prior/FEATURES-v1.md`, 107 rows) with its status re-checked against this build, and adds the Realms rows (`RM*`) at the end.

Status words, used strictly:

- **works**: proven by an automated test in `tests/` (test number in the evidence column) or by an inspected render named in the notes.
- **built**: the code exists and the game loads it, but no automated test or inspected render exercises it. It may be wrong. Nothing marked built is claimed as verified.
- **partial**: built, but a stated part of the brief is missing or below the bar. The evidence column says which part.
- **missing**: not built.

Test numbers refer to `tests/output/results.json` order: **62 cases, 62 passing on the final build** (1 to 49 are the previous suite, 50 to 62 are new for Realms). "Still NN" means `stills/NN_*.png`. `border_matrix.png` and `realm_atlas.png` are in the folder root.

## Engine and architecture
| ID | Feature | Status | Evidence / notes |
|---|---|---|---|
| E1 | One self-contained HTML, three.js only through a pinned import map (jsdelivr, 0.187.0) | works | `build.js`; `tools/audit.js` finds one external URL (that one) and no data URIs, base64, loaders or `Math.random` |
| E2 | Infinite chunked world, 16×320×16 columns | works | tests 1, 2 |
| E3 | Generation and meshing in Blob Web Workers (the realm map runs in every worker too) | works | tests 1, 50 |
| E4 | Face-culled batched meshing with AO, sky and RGB light, edge flags, hash, tint; now one more byte per vertex: the realm's Lens | works | test 55, inspected renders in every Lens |
| E5 | Flood-fill sky and RGB block light, incremental on edits | works | tests 4, 14 |
| E6 | Frustum and cave-visibility culling | works | draw-call counts in the bench |
| E7 | Sorted transparency | works | inspected water and glass (stills 33, 34) |
| E8 | Lens architecture: one mesh, per-Lens shaders and textures, simulation never reads the Lens. Now several Lenses draw one frame, each pixel keeping the Lens of the realm it lies in | works | tests 9, 37, 55 |
| E9 | Per-Lens material compilation (CPU pixel art plus GPU baker) | works | 12 Lenses render, test 9 |
| E10 | Presets Low, Medium, High, Ultra | works | bench ran High; test 9 ran every Lens |
| E11 | Performance targets (≥45 fps with up to three realms on screen, ≥30 fps worst case, 1920×1080 High rd 12 on an RTX 3090) | **partial** | met on a quiet GPU (NOTES: 88.7 fps single realm, 57.7 up to three, 56.9 with four or more, 57.6 over the whole flight); not met while another job shared the GPU (NOTES shows those runs); the 50 ms hitch target is NOT met: 1 % lows are 34 fps and chunk streaming still produces single frames of 150 to 600 ms |

## Lenses (each: surfaces, light, sky, water, effects, creatures, post, UI skin, music arrangement, foley)
Every Lens is now the permanent look of the realms that wear it. Each row's evidence is its realm-interior still (01 to 12), the border matrix, and test 9 (renders without a WebGL error).

| ID | Lens | Status | Notes |
|---|---|---|---|
| L1 | Photoreal | works | PBR 256 px with parallax, rounded edges, cascaded shadows, volumetric clouds and sky, GTAO, god rays, SSR water, 3-D grass, auto-exposure, bloom, TAA (TAA is switched off for film frames), filmic grade. Still 01 |
| L2 | Classic Pixel | works | 16 px original art and palette; the home realm. Still 02 |
| L3 | Neon Grid | works | Still 03; also the Neon Deep under every overworld realm |
| L4 | Anime Cel | works | Still 04 |
| L5 | Claymation | works | boiling lumps at 12 fps, fingerprints, tilt-shift. Still 05 |
| L6 | Watercolor | works | Still 06 |
| L7 | Woodblock | works | Still 07 |
| L8 | Blueprint (cutaway, dimension lines, callouts, title block) | works | Still 08. The compass and title block are drawn in screen space, so in a multi-Lens frame they appear over the whole picture while the camera is in a Blueprint realm (see NOTES, limitations) |
| L9 | Papercraft | **partial** | reads as card stock at 1080p (still 09); at tile size it is still the closest to Classic |
| L10 | Late-90s Console | works | Still 10 |
| L11 | Four-Shade Handheld | works | full-frame 160×144 LCD, four green-greys, ordered dithering, cell grid. Still 11. Ghosting is live-only |
| L12 | ASCII Terminal | works | stroke glyphs drawn in code, CRT. Still 12. Persistence is live-only |
| L13 | Switching: number keys, hold-L wheel, previous/next keys, settings, /lens | works | now act only under "Unify the world in one Lens"; test 48 (key 4 selects Anime only with Unify on), test 56 |
| L14 | Prism Sweep transition | built | code unchanged and used by the Unify switch; it is no longer in the trailer and no test or inspected render exercises it in this version |
| L15 | Instant switch | works | test 48 (under Unify) |
| L16 | Block Flip transition | built | as L14 |
| L17 | Music arrangement moves on the next bar, foley follows the Lens: now follows the realm the player is in | works | tests 58, 59, 62 |
| L18 | Prism Lantern bubble: now projects one realm's Lens over another | works | test 56 |

## World
| ID | Feature | Status | Notes |
|---|---|---|---|
| W1 | Seeded deterministic climate-field terrain | works | test 2 |
| W2 | At least 18 surface biomes | works | 30 biomes in total |
| W3 | Underground biomes (lush, geode, dripstone, magma) | works | unchanged from the previous version; caves now inherit the realm of the column above (RM8) |
| W4 | Caves, tunnels, ravines, aquifers, lava lakes and falls | works | unchanged |
| W5 | Ores by depth, amber fossils, quartz geodes | works | 23 ore blocks |
| W6 | Species-specific trees | works | 10 plank types |
| W7 | Ground cover, 14 flowers, mushrooms, cactus, reeds, kelp, seagrass, lily pads, vines, moss | works | stills |
| W8 | At least 120 blocks, 150 items | works | 378 blocks, 580 items, 372 recipes |
| W9 | Structures with loot (lore tablets now name realms) | works | 17 structure types; test 41 |

## Dimensions
| ID | Feature | Status | Notes |
|---|---|---|---|
| D1 | Overworld | works | |
| D2 | Cinder Deep with citadel and gate | works | tests 27, 31; now has four realms in several Lenses (RM9) |
| D3 | Pale Reach with spires and Sovereign isle | works | test 36; six wedge realms, one Lens per spire (RM9) |
| D4 | Gate travel, coordinate mapping, return | works | tests 31, 36 (a fade, not an animated tunnel) |

## Life
| ID | Feature | Status | Notes |
|---|---|---|---|
| C1 | At least 16 animal species | works | 22 species, tests 17, 43 |
| C2 | At least 14 original hostiles with distinct behaviour | works | 17 hostiles plus 6 bosses; test 18 |
| C3 | A* pathfinding, herds and packs, aggro, knockback, death animations, drops | works | tests 17 to 23 |
| C4 | Original box rigs with animation; every box now carries a Lens, so a creature can be drawn in two Lenses while it crosses | works | test 57 |

## Villages
| ID | Feature | Status | Notes |
|---|---|---|---|
| V1 | Six biome village styles | **partial** | six styles in code; only the plains style is inspected or tested |
| V2 | Road graph, hearth, notice board, homes with beds, farms, pens, workshops, market, well, watchtower | works | stills 02, 04; test 20 |
| V3 | Hearthfolk, 10 professions | works | test 20 |
| V4 | Daily routine | works | tests 20, 21 |
| V5 | Reactions, fleeing, storm shelter, children's tag | built | not tested |
| V6 | Levelled trades in amber, reputation, newcomers | works | trades test 22; newcomers and reputation built |
| V7 | Hearthguards, player-buildable | works | test 23 |
| V8 | Raids with waves and the Hollow Herald | built | Herald fight tested (28); wave flow not asserted by a test |

## Bosses
| ID | Boss | Status | Notes |
|---|---|---|---|
| B1 | Bramble Matriarch | works | test 24, still 24 (charges across a Papercraft to Woodblock border in the trailer: it changes style mid-attack) |
| B2 | Geode Colossus | works | test 25, still 25 (Classic to Woodblock border) |
| B3 | Coral Tyrant | works | test 26, still 33 |
| B4 | Cinder King | works | test 27, still 34 |
| B5 | Hollow Herald | works | test 28, still 35 |
| B6 | Pale Sovereign, Lens sweep on death, credits | works | tests 29, 30, still 27 (it changes style across the six wedge realms) |

## Survival, building, engineering
| ID | Feature | Status | Notes |
|---|---|---|---|
| S1 | Health, hunger, armour, damage, death | works | test 38; drowning, lava and starvation paths built, untested |
| S2 | XP, death drops, respawn, beds set spawn and skip night | works | tests 19, 38, 39 |
| S3 | Break times by tier, drops | works | tests 4, 5 |
| S4 | Bow, shield, armour; crossbow and throwing spear | **partial** | bow and armour tested (38, 40); crossbow and spear built, untested |
| S5 | Inventory, drag/drop, split, chests, barrels | works | test 6; chest and barrel screens built |
| S6 | 2×2 and 3×3 crafting, searchable recipe book | works | test 7 |
| S7 | Furnace and kiln | works | test 8 |
| S8 | Anvil | works | test 41 |
| S9 | Inscribing table | works | test 41 |
| S10 | Alchemy, 9 potions | works | test 42 |
| F1 | Farming | works | test 16 |
| F2 | Breeding, taming, leads, saddles, riding | works | tests 17, 43 |
| F3 | Fishing with loot, cooking | built | untested |
| P1 | Water and lava flow, lava plus water | works | test 11 |
| P2 | Currents, swimming, buckets | built | |
| P3 | Falling sand and gravel | works | test 12 |
| P4 | Fire spread and burnout | works | test 13 |
| P5 | Powder kegs | built | |
| P6 | Leaf decay, grass spread, ice melt, snow layers, crop trampling | built | random-tick code present, untested |
| T1 | Rain and snow by biome, thunderstorms with lightning fires | built | rain over two realms is in the trailer (32 to 44 s) |
| T2 | 20-minute day with moon phases | works | test 19 |
| G1 | Sparkdust wire, lever, button, plate, daylight sensor | works | test 14 (lever and lamp); the rest built |
| G2 | Torch, relay, lamp, doors, trapdoors | built | |
| G3 | Pistons, sticky pistons, dispensers, hoppers, chime blocks | works | pistons (15), dispenser (46); sticky, hopper, chime built |
| R1 | Rails, powered rails, junctions, minecarts | works | test 45 (plain rails); the trailer rides a cart across a realm change (still 30) |
| R2 | Boats and horses | works | tests 43, 44 |
| O1 | Signs and books with text, drawn maps, compass, clock | built | |
| O2 | Ladders, scaffolding, glass, 16 dyes | works | blocks present |
| M1 | Milestones tree (now with four realm milestones: Border Walker, Twelve Realms, Changing Colours, Below the Lines) | works | tests 47, 60 |

## Progression, modes, UI, saving
| ID | Feature | Status | Notes |
|---|---|---|---|
| PR1 | Chain to credits, in-game guidance | works | tests 30, 47 |
| U1 | Title screen with drifting camera (Lens cycling now needs Unify) | works | test 49 |
| U2 | Survival, Hardcore, Creative, Spectator | works | test 32 (hardcore built) |
| U3 | Controls, full remap, Keyboard Lock (new binding: Realm Atlas, M) | works | test 48; Keyboard Lock built |
| U4 | Settings (new: "Unify the world in one Lens", shimmer) | works | tests 33, 48, 60 |
| U5 | IndexedDB saves, autosave | works | test 10; autosave timer built |
| U6 | All UI in code, reskinned per Lens: now by the realm the player stands in | works | test 58, stills 36, 37 |

## Audio
| ID | Feature | Status | Notes |
|---|---|---|---|
| A1 | Web Audio, HRTF, everything synthesised | works | test 34 |
| A2 | Foley and creature voices per Lens: now by the realm where the sound happens, wherever the listener stands | works | test 59 |
| A3 | Ambience, cave echo, muffling, space reverb | built | each realm now also has its own ground pad and noise colour, crossfaded over about 1.5 s (offline path proven by the trailer audio, live path untested) |
| A4 | Shared themes arranged per Lens, adaptive, silences | works | 12 Lens styles; trailer WAV analysed (NOTES) |

## Console, trailer, delivery
| ID | Feature | Status | Notes |
|---|---|---|---|
| K1 | Console commands | works | test 35; `/bench` now flies across borders and reports single-realm, up-to-three and four-plus figures |
| TR1 | 90 s trailer from the game, deterministic `renderAt(t)` (20 ticks/s re-simulation) | works | tests 37, 62 |
| TR2 | `renderAudio()` 48 kHz stereo | works | identical PCM on every call (`FILM.pcm` keeps the first render; see NOTES for why) |
| X1 | `prismhold-realms.wav`, `prismhold-realms.mp4` | works | specs in NOTES |
| X2 | `realm_atlas.png`, `border_matrix.png` | works | 4096×4476 and 3840×3350 |
| X3 | `stills/` at least 24 | works | 37 stills, all 1920×1080 |
| X4 | `tests/` Playwright suite | works | 62 of 62 |

## Realms (new in this version)
| ID | Feature | Status | Evidence / notes |
|---|---|---|---|
| RM1 | The world is made of realms, each permanently drawn in one Lens; the map is a pure seeded function shared by the main thread and every worker | works | test 50 (same seed, same hash; other seed, other hash); `src/shared/07_realms.js` |
| RM2 | Realms 400 to 1000 blocks across | **partial** | 86 % of the realms wholly inside the 4096-block atlas window have an equivalent diameter of 400 to 1000 (median 753, p90 1006, max 1099); the shapes are irregular and the longest bounding-box side of the biggest reaches 3456 (`tools/mapstats.js`) |
| RM3 | Borders follow biomes | **partial** | built (cells pull toward climate and biome-family matches, domain-warped); measured effect is modest: the biome 24 blocks either side of a border differs at 56 % of border samples against 47 % for random pairs of points (`tools/mapstats.js`) |
| RM4 | Pairings of biome family to Lens are justified | works | table with reasons in NOTES.md, quoted from `PH.REALM_PAIRING` |
| RM5 | All twelve Lenses within about 2000 blocks of spawn for any seed | works | test 51 (five seeds); `tools/realmcheck.js` on ten more seeds: 12 of 12 each time |
| RM6 | No two neighbouring realms share a Lens | **partial** | test 52: 9251 realm-to-realm neighbours on three maps, 66 Lens pairs, none equal. Sampling every 8 blocks finds 5 corner contacts between same-Lens realms on seed 2024 (adjacency is solved on a 40-block lattice, so contacts thinner than that are missed) |
| RM7 | Generated realm names that match their Lens | works | `tools/realmcheck.js`; 121 of 121 hero realms checked; atlas labels (a bug that gave mirrored realms the same id, and so the wrong name, was found and fixed) |
| RM8 | Caves and the deep: caves inherit the realm of the column above; below a seeded depth (y about 2 to 14, ragged by up to 4) the world is the Neon Deep | works | test 53 |
| RM9 | Cinder Deep and Pale Reach have realms; six Lantern Spires stand in six different Lenses | works | test 54 (spires in neon, anime, watercolor, woodblock, blueprint, paper; Cinder Deep wears 9 Lenses); still 26 |
| RM10 | Per-pixel multi-Lens rendering: terrain, water, plants, particles and the distance each wear the Lens of their realm | works | test 55: 706 of 712 sampled pixels carry the Lens of their block, 712 of 712 are copied from the ID pass; border matrix |
| RM11 | Screen-space Lenses (ASCII, Handheld, Blueprint, Watercolor, Woodblock, Console) work per region | works | each Lens is rendered by its own pass limited to its own chunks and the screen rectangle they cover, then composited by the ID pass; stills 13 to 21 |
| RM12 | Sky, sun, clouds, weather, fog and mood follow the camera's realm and blend over seconds | works | film frames 9 to 10 s and 13 to 14 s; the film computes the blend from the camera path (`renderAt` stays deterministic); live 0.7 s hysteresis plus blend |
| RM13 | Entities take the Lens of the realm at their feet; a shimmer and a per-box mosaic mark the change | works | test 57, still 23 |
| RM14 | UI skin follows the player's realm | works | test 58, stills 36, 37 |
| RM15 | Performance targets with `/bench` extended to fly across borders | **partial** | see E11 and NOTES |
| RM16 | Border: a mosaic band of whole blocks about 8 to 16 wide by seeded noise | **partial** | built; test 53 measured bands of 6, 14, 7 and 26 blocks (mean 13.3), so the band is too narrow or too wide at some places |
| RM17 | Border: prismatic shimmer along the line, stronger seen along it and in the air above, no gaps, holes, double draw or depth-fighting | works | seam from ID neighbours plus a veil raymarched through a world texture; border matrix and stills 13 to 21; test 55 |
| RM18 | Music arrangement changes on the next bar after a crossing | works | test 58 (live: 4.11 s after the crossing, on the next bar line); test 62 (trailer: 8 crossings, every change on a bar line, at most 2.00 s after) |
| RM19 | Ambience crossfades per realm | built | offline path proven by the trailer WAV; live path untested |
| RM20 | Foley styled by the realm where it happens | works | test 59 |
| RM21 | Arrival card in the realm's UI style | works | test 58, still 37 |
| RM22 | Realm Atlas (M) | works | test 60, still 36; `realm_atlas.png`. Labels overlap when the in-game atlas is zoomed far out |
| RM23 | Milestones for all twelve realms; lore tablets that name realms | **partial** | Border Walker and Twelve Realms are asserted by test 60, Changing Colours and Below the Lines are built; three lore tablets (the two shrines and the archive) name Realms in `05_structures.js`, not asserted by a test |
| RM24 | "Unify the world in one Lens" setting (off by default) keeps the old global switch | works | tests 48, 56, 60 |
| RM25 | Prism Lantern still works and projects one realm's Lens over another | works | test 56 |
| RM26 | Trailer: all eight sections of the brief, 90 s | works | `prismhold-realms.mp4`, frames extracted every 3 s and reviewed (NOTES) |
| RM27 | `renderAt(t)` deterministic across realm borders | works | test 62: images identical after other frames (worst 0 px); seven frames rendered alone from the shipped HTML are bit-identical to the MP4's frames; test 37 (older, boss scenes): worst 315 px, max 123/255, mean 0.041, not isolated |
| RM28 | `renderAudio()` returns identical PCM on every call | works | cached after the first render; two independent renders agree to about -60 dB only |

## Totals
(computed by `work/ledger_totals.js` from the tables above)

- Ledger rows: **135**
- works: **112**
- built (code present, not verified): **13**
- partial: **10** (E11, L9, V1, S4, RM2, RM3, RM6, RM15, RM16, RM23)
- missing: **0**

Built, unverified rows: L14, L16, V5, V8, F3, P2, P5, P6, T1, G2, O1, A3, RM19.
