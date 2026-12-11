# Pinball City · fabrication schedule

All numbers are millimetres in the local playfield frame unless specified. Look up-table from the player. X is positive to the right, Z increases toward the apron and Y measures height above the lacquer. The origin is the middle of the upper edge. The layout is original. Stock references establish the size class and mechanism family. The coordinates, decorative profiles and dimensions marked custom below are design choices, not supplier specifications. See [geometry.json](geometry.json) for every rail endpoint, arc subdivision, radius and material response.

## Stock references

* [Pinball Makers, Construction](https://pinballmakers.com/wiki/Construction) lists the Game Plan solid-state 20.25 by 42 inch format and discusses sheet inserts and wireforms. Here that gives 514.35 by 1066.8 with 13 mm plywood. The machine frame is calculated in deck coordinates. [Stern setup manual, game pitch](https://sternpinball.com/wp-content/uploads/2018/11/Wheel_of_Fortune_Manual.pdf#page=21) gives 6.5°. Gravity uses that angle. The room geometry shares the deck axes, so the cabinet's attitude relative to the arcade floor is simplified.
* [Marco PB116](https://www.marcospecialties.com/pinball-parts/PB116) and the [pinball FAQ](https://stason.org/TULARC/games/pinball-general/2-13-What-is-the-size-of-a-pinball.html) give 1 1/16 inch carbon steel and 80 g. The sphere diameter is 26.9875 mm. The three game balls are identical.
* [Williams 03-7253 reference](https://www.actionpinball.com/parts.php?item=03-7253) establishes the three-inch flipper class. [Marco parts catalog, pop bumper assemblies](https://arcarc.xmission.com/Pinball/PDF%20Pinball%20Misc/Marco%20Catalog%202000.pdf#page=23) shows the body, cap, ring and skirt family. [Coil cross-reference](https://flippers.com/coil-resistance.html) and [Stern coil table](https://sternpinball.com/wp-content/uploads/2018/11/CSIManual.pdf#page=63) inform the electrical model. This is a digital design. It has no physical prototype or vendor-certified bill of materials.

## Custom dimension schedule

| Assembly | Location and size | Function |
|---|---|---|
| Plaza | (−100,377), (76,435), (80,210) | Each has a 62 base, 48 skirt, 40 body, 46 × 3.7 moving collar, 50 cap, 45 × 13 half dome and beacon at Y 60. Strike centre radius 36. |
| Stalls | Radial rows 46 from tower axes | 6.6 × 4.7 counter, striped canopy at 5.36 and 1.22 lantern. Discrete omissions clear the game path. |
| Orbit | Upper outer centres (−103,169) and (70,169), radii 133, straight crown Z 36 | 4 wide steel edging. Inner east guide radius 82 and top Z 87. East return runs X 152–203. |
| North catapult | (−231,206) to (−112,267) | Energized 6 wide rubber front. |
| Rollover switches | X −94, −20, 54 at Z 61 | 10 inserts, 39 span, 38 high side piers and overhead lamps. |
| Turbine | (178,312), Y 24 | 31 × 23 × 1.3 paddle on 2 axle across 51 opening. |
| Skyline | X 187 at Z 400, 442, 484, 526, 568 | 24 × 5 moving leaves with 45, 55, 69, 57, 48 main heights. Travel 58, 68, 82, 70, 61 through 31 × 11 slots. Shared under-deck reset is simulated logically. |
| Wireway | From Z 672 to 167, centre X ≈ 24 + 0.02 Z | Twin 2.4 runners 16 apart, guards 3.6 at ±24, ties at 24 intervals, 60 rise over 400. The upper-level wire guard colliders run from X 13/61 to 2/52. |
| Elevated train | Ellipse about (13,391), X/Z radii 114/260 | Rail axes at ±5, height 98 ±12, 7 cars 12 × 7 × 19. Decorative. |
| Stadium | Axis (27,161), bowl radius 41 | Tiered 76 drum, deck at 52, capture switch Z 174. |
| Hangar | (−173,512), radius 28 | Second ball reserve and fixed ejector. |
| Return | (−26,617), radius 24 | Directional socket with 30 wide entrance at Z 626. |
| Launcher | (235,957), shooter wall X 253, Z 166–982 | 10 shaft, 50 pull knob, gantries X 216–251 at Z 685 then every 54. A one-way exit feeds the main field through the right side. |
| Harbour | Pivots (±91,941) | 66 centres, 10 end radii, effective pivot-to-tip reach 76, 20 width. Rest 28.07° down, held 32.66° up. |
| Slings | (±113,721) to (±66,837) | 8 wide rubber active face, rear points (±124,785), lens atop. |
| Inlanes | X ±204 at Z 690–803, then to pivots | 6 guides, 16 feed shoulders. Outlanes outside guides. Centre drain switch at Z 1050. |
| Star posts and covers | Active rail endpoints, arches, gantries, west side | 6 stem, 8 rubber, 8.7 lip, typical 22–38 high. Six 42 × 1 × 57 sky parks at X −198, Z 330 + 69j. |
| Inserts | Street grid at X ±31, ±68, ±140, radial plaza, canals and apron | 4.64–10 luminous diameters. Surface lenses protrude up to 0.63. Light emission and local pools stand in for under-board LEDs. Tilt lamp centred (−224,952). |
| Cabinet | Centre (0,533), 569 × 1130 × 237 lower box | 26 × 680 × 34 legs, side buttons 38, lockdown bar 576 × 106 × 67, glass 518 × 1058 with 2 optical proxy thickness at Y 113. |
| Backbox | (0,−68), 688 × 655 × 163 | 316 disc and 362 × 94 display. Shaded dot field of 128 by 32 cells. No glyph textures. |

The decorative buildings, commuters and vehicles are scenic meshes. They have no independent rigid colliders. The playable contact set is the rail and switch schedule plus the moving mechanisms. The fixed star posts on a guide use the guide collision envelope. The glass and plastics are visual surfaces. Unplayed reserve balls enter the rigid-body list at release. The saucer and drop reset omit under-table linkages.

