# Rio de Janeiro · face 3A

Revision of the first Astra XXL build. The Brazil module replaces the old landscape. All surfaces, motion and dressing were generated in code. No photographs, textures, earlier rendered imagery or movie plates are included in the scene.

## Research and interpretation

- [Museu de Arte Moderna do Rio, Avenida Atlântica](https://mam.rio/lugar-de-estar/avenida-atlantica-vd/) and [Oculum Ensaios, study of Copacabana's public space, fig. 1](https://periodicos.puc-campinas.edu.br/oculum/article/download/4899/3228/24388#page=7) informed the order of the water, volleyball, kiosks, wave paving, cycle lane, dual carriageway and shop thresholds. The Portuguese stone waves run along the beach. A separate strip divides opposing traffic. See also [IMPA, Copacabana](https://copa.impa.br/docs/copacabana.pdf).
- [The sanctuary's figures](https://www.en.santuariocristoredentor.com.br/curiosidades) and [Brazilian Senate, dimensions of the monument](https://legis.senado.leg.br/sdleg-getter/documento?dm=8949957&ts=1623876623726#page=2) informed the 30 m figure, 8 m plinth and 28 m arm span. A [photographic study of the rear and approaches](https://tristanolivia.com/blog/exploring-brazil-guide-to-christ-the-redeemer-seven-wonders-of-the-world) informed the fluted mantle, visitor rail, rear entry and flights of steps.
- [International Union of Geological Sciences, Sugar Loaf](https://iugs-geoheritage.org/geoheritage_sites/the-sugar-loaf-monolith-of-rio-de-janeiro/) and [UFRJ, Augen gneiss](https://revistas.ufrj.br/index.php/aigeo/article/view/6782) describe the local gneiss. The film calls these granite domes. I used warm feldspar tones, wet dark fissures, ribbed cliff meshes and vegetation in hanging pockets on both hills.
- [Parque Bondinho, route between the three stations](https://www.bondinho.com.br/en/ingresso-bondinho) and [Sugarloaf Cable Car, technical overview](https://en.wikipedia.org/wiki/Sugarloaf_Cable_Car) informed the two adjacent lines, paired panoramic cars, overhead carriage and summit transfer. The approach over the district and intermediate support are invented for this wedge.
- [ArchDaily, field study of self-built houses in Rio](https://www.archdaily.com/531253/case-study-the-unspoken-rules-of-favela-construction) and [Inside Favela, self-built architecture](https://insidefavela.com/en/magazine/self-built-architecture-favelas) informed the working rooftops, bare brick, additions, roof tanks and laundry terraces. The hill district is an invented neighbourhood. Its mixed-use block, futsal deck, fruit stall, ordinary side street and laundry form a separate itinerary inland of the tourist waterfront.
- [FIVB, beach volleyball](https://www.fivb.com/beach-volleyball/the-game/basic-rules/) and [2025–28 rules](https://www.fivb.com/wp-content/uploads/2025/02/FIVB-BeachVolleyball_Rules2025_2028-EN-v01.pdf) informed the two-a-side game, 16 by 8 m court, 2.43 m top tape and 0.212 m ball. The fictional beach game is informal with people near the sideline.

## Layout and scale

- Local origin is the axis of the wedge. The sea is y = 0. A 1,840 m radius arc centred on x = −261, z = 4,595 defines the pavement and building frontages. Frontages occupy about 1.13 km of the 1.28 km avenue. The sandy beach is about 69 m wide. Distances along the real coast and inland distances are compressed substantially.
- Corcovado rises to 291 m, Pão de Açúcar to 236 m and Urca to 144 m. The terraces, the arrangement of hills, the stations and their separation are adapted to the 45 degree sector. The Redeemer, gondola occupants, 12 m buses, cars, court, nets and visitors retain metre scale.
- The same geometry supports daytime exploration, the oblique match, uphill street, laundry, sports shots and route. The section and reef use the shared section lead's separate module.
- The blind above the laundry terrace operates through the shared interaction. Follow the passage through the open centre of the tiled wall to see the clothesline and the bay. The laundry terrace is 2.4 m below the futsal deck. The fruit vendor is on the uphill street.
- The main film passes the rooftop as the shot loads its fence at 38.15 s and the first gondola crests its support at 39.29 s. The separate six-second beach proof starts at 36 s. The serve leaves at +0.61 s, then clips the tape at +1.49, reaches the diving arms at +2.12 and is driven to ground on the other side at +4.29. The bus passage also starts at 36 s, travelling through two junctions before the later uphill turn. The three routes run on the same time base.

## Reproduction and checks

Use the project root in Windows PowerShell. The shared scheduler owns the browser. No full film or proof encode is included in this local review. The lead captures those from the integrated edition.

```powershell
$env:FULL='1'
node proof.mjs 3 match street avenue inside macro action back dive roof bondinho sit proof@0 proof@0.61 proof@1.49 proof@2.12 proof@3.46 proof@4.29 proof@6 bus@0 bus@3 bus@6 38.2 38.45 39.29 40.3 birds turn uphill 38.515 39.04 39.54 37.10 proof@1.58 proof@2.42 proof@4.82 bus@0.52 bus@5.72 proof@2.73 proof@3.23
node review/3/check.mjs
powershell -NoProfile -ExecutionPolicy Bypass -File review/3/compare.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File review/3/sheet.ps1
```

- `comparison.png` places Sonnet at left and the current match at right, unscaled. Four 1:1 pairs under `regions/` split that comparison into 960×540 quadrants for local inspection. The single 1920×1080 images are the sources for the smaller contact sheets. `bookmarks.png` shows an inland street, laundry, washer, sculpture, pitch, cabin and three moments in the main film. `rally-bus.png` shows the two individual six-second passages. `play.png` includes the flex and immediate recovery. `details.png` includes the perch, terrace, bus turn and stop, and the passage above the roof. `match-first.png` is a retained early iteration.
- `geometry-check.json` records a numeric check of both six-second camera paths at 60 Hz with the endpoint included. The ball projects at 19 to 59 pixels across at 1080p. The bottom of the ball would overlap the undisturbed net tape by 27 mm at the nominal contact instant. The bus passes cross streets at +0.52 and +5.72 seconds. The same bus later holds at s = 96, n = −73.5 and continues uphill. The projected bounds test omits occluders. The script also samples 80,955 values of the base height function and measures the film camera against six approximate obstacle boxes during the rooftop and cabin sequence. The sampled minimum clearance against these boxes was 1.32 m.
- The local review uses the common renderer in a country-only build. Framing, colours and model counts may change when the other places, lighting and sections are integrated.

## Visual review and remaining limits

The strongest gain at 1920×1080 is the avenue. The same frame shows objects inside the first hotel, drying clothes, a café, a paved crossing, palms, the two carriageways, cycle stripe, mosaic and the edge of the sand. The view down from the statue shows an inhabited slope behind the first blocks. At the beach the closest action is the diving save, heel spray and the raised cup at +2.12 s.

The early match had an obscured summit, regular grooves, a smooth green foot to the hills and continuous turquoise water with hard white stripes. Later passes rebuilt the outcrops and gullies, saturated the upper forest, cut broken shores and added moving run-up, retreat, swimmer groups and the full first lifeguard tower. After the second independent comparison I added fractional coverage along the cable centres, smaller holes in the foam, more irregular groups at the water and a different arrangement of cloth in each drum. The towel bends from a fixed hem on the worktop, with the moving corners in the worker's hands.

The reference retains warmer illumination on the hotel end wall and finer grains of sand at distance. The cars, some repeated inland blocks and distant crowds read as stylised models. Sports contacts and poses are choreographed with local ballistic arcs and damped net deformation. Foot placement, garment motion, surf and traffic are approximate. The background traffic and games cycle. The ride, rally and bus use separate camera paths through the same world. No cross-country performance or final encoding result is claimed here.
