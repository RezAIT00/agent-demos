# The worlds and what they are modelled on

Every world has its own page with species, sizes, materials, light, and a plain list of what is **not** real in it:

| World | Page | Real places and species |
|---|---|---|
| 0 and 6 | this page | Midtown Manhattan from a rooftop near the Flatiron, looking uptown |
| 1 coral ocean | [ocean.md](ocean.md) | Raja Ampat; day octopus, manta, hawksbill turtle, anthias |
| 2 desert | [desert.md](desert.md) | Erg Chebbi, Morocco; dromedaries; a 2600 m3 hot-air balloon |
| 3 neon city | [city.md](city.md) | Mong Kok, Shinjuku and Wanhua |
| 4 jungle | [jungle.md](jungle.md) | Kaieteur and Angel Falls; scarlet macaws, morphos, Cattleya orchids |
| 5 frozen lake | [ice.md](ice.md) | Lyngen Alps, Baikal, Abraham Lake; Siberian huskies |

The zippers themselves are in [zippers.md](zippers.md).

## World 0: Manhattan, golden hour

**Place.** A roof 62 m above the street, about 17 floors up. The blocks follow the [1811 grid](https://en.wikipedia.org/wiki/Commissioners%27_Plan_of_1811): one avenue every 250 m and one street every 80 m in the film. The houses are generated, the two landmarks are placed by hand. The distances to them are chosen for the picture, not surveyed.

| In the film | Reference | Size used |
|---|---|---|
| Empire State Building | [Empire State Building](https://en.wikipedia.org/wiki/Empire_State_Building): limestone piers, setbacks, mooring mast | floors 3.66 m, base 129 x 57 m, 383 m to the main roof, mast above it |
| Chrysler Building | [Chrysler Building](https://en.wikipedia.org/wiki/Chrysler_Building): seven nested steel arches with triangular windows, spire | 224 m of shaft, then crown and spire |
| Stepped towers | the setbacks the [1916 Zoning Resolution](https://en.wikipedia.org/wiki/1916_Zoning_Resolution) asked for | 85 to 300 m |
| Water tanks | [rooftop water towers](https://en.wikipedia.org/wiki/Rooftop_water_tower): cedar staves, iron hoops, conical roof, steel legs | true size |
| Fire escapes | [fire escapes](https://en.wikipedia.org/wiki/Fire_escape) on the street fronts of the older brick houses | true size |
| Pigeons | [rock dove](https://en.wikipedia.org/wiki/Rock_dove) | true size, two full poses blended at take-off |
| Windows | every window is traced per pixel as a recess with sash, glass, blind and a room behind it | floors 3 to 4.7 m |

**Sky.** [Rayleigh](https://en.wikipedia.org/wiki/Rayleigh_scattering) and Mie scattering integrated for a sun 7 degrees above the horizon, behind the viewer's left shoulder. The clouds are ray-marched into the cloth's own texture, so they crease with it: [cumulus congestus](https://en.wikipedia.org/wiki/Cumulus_congestus_cloud) with bases at 1100 m, [altocumulus](https://en.wikipedia.org/wiki/Altocumulus_cloud) ripples at 5400 m, [cirrus](https://en.wikipedia.org/wiki/Cirrus_cloud) above.

**What comes through.** Sea water leaves both lips of the opening and falls at 9.81 m/s2 with quadratic drag toward 165 m/s, spreading and turning to mist on the way. The ocean's light falls on the towers through the real shape of the opening, with a moving caustic pattern in it.

**Not real**
- The sky is a sheet of cloth on a sphere of 2900 m radius around the roof.
- 165 m/s is far above the terminal speed of single drops (about 9 m/s). It stands for dense masses of water that carry the air with them, and it is an estimate.
- The caustics on the towers are a pattern in the light, not refracted through the ocean's own surface.

## World 6: the jacket and the child

| In the film | Reference | Size used |
|---|---|---|
| Child | proportions of a seven-year-old | 1.22 m tall; upper arm 20.5 cm, forearm 18.5 cm, thigh and shin 30 cm each |
| Down jacket | nylon panels sewn along horizontal seams and filled with [down](https://en.wikipedia.org/wiki/Down_feather) | the panel is solved as inflated cloth: longer than its gap, so it bulges, and wider than its thread, so it puckers |
| Mittens and scarf | [stockinette](https://en.wikipedia.org/wiki/Stockinette) with V-shaped stitches, plus loose fibres | stitch gauge 4.4 mm (mittens), 5.6 mm (scarf) |
| Hood trim | fake fur after coyote: dense underfur, banded guard hairs | 1.2 to 2.6 cm underfur, 2.6 to 4.6 cm guard hairs |
| Snow from the open jacket | [stellar crystals](https://en.wikipedia.org/wiki/Snowflake), six arms with side branches; they fall at [about 1 m/s](https://en.wikipedia.org/wiki/Terminal_velocity) | 2.2 to 5.4 mm across, .6 to 1.1 m/s, 420 flakes |

**Not real**
- The lake's 50 m of ice are the 50 cm of the jacket's front: 100 ice metres are 1 jacket metre.
- The flakes are larger than most real ones, do not melt in the evening sun, and leave the jacket with a small push (.2 to .6 m/s).
- The child's arms, legs and head follow keyed poses with inverse kinematics; there is no motion capture.
