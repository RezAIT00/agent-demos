# Perimeter geology · revision

The eight paired cross sections are fictional. They share a frame in metres, running from the 500 m shaft to the 3,600 m outer arc. Both geographies keep their original heights and land plans. I left the water curtains and the geometry of all the excavated galleries, rail works and the reef alone. The module operates on the indexed ground wall strips and the existing dense wet basalt at the shaft.

The rock beds are correlated across the axle of each blade. Large fractures affect the mesh and darken their recesses. Smaller joints, broken beds, moisture and mineral inclusions use the common procedural texture with derivatives and mip filtering. At the hub the strength of the reflection and the hot veins declines as the moving rock leaves the sun. The inner faces use the same extinction as their neighbouring walls.

## Reference and art direction

- [NPS on the Grand Canyon formations](https://www.nps.gov/grca/learn/nature/geologicformations.htm) informed the contrast between resistant pale ledges, rust-coloured rocks and recessive dark bands. The thicknesses are compressed for this invented crossing.
- [NPS on columnar jointing](https://www.nps.gov/subjects/volcanoes/columnar-jointing.htm) informed the fluted joint sets in the volcanic cuts, with more irregular fracture between the ribs. Large carved forms represent clusters of columns.
- [NPS on granite sheeting in Yosemite](https://home.nps.gov/yose/learn/nature/rockfall.htm) informed the exposed blocks and darker weathered fissures. These are visual analogues for granite, not a geological survey of Rio or Hong Kong.
- I inspected the XL reference overview, painted chamber, reef and core, and the revision's integrated flight sheets 02–07. I used the sector plans, gallery dimensions and material colours from this revision. No external imagery is embedded.

## Scope and limits

The wet basalt follows the existing core animation. Both the material and offsets are attached to the blade. The curved front allows deeper undercuts than the long, deliberately clean radial cuts. The terrain boundary is fixed, including at the top of those corners. The central section and Brazil reef have protected spans with zero new geometric displacement. The gallery artists' existing fits and the shapes of the openings themselves are retained. The fine-grained wall relief affects light, not collision geometry. No extra terrain, instances, draw calls or triangles are required.

## Verification

Use `node proof.mjs geology 107.5 104.5 91 96.35 98 44 49.5 51.5 25.5 41.5 57.5 73.5 67.5 33.5 179.5 9.5 82 5 115 123 94 111.3 43.5 75.5`. Only the geology proof includes the local `test.js` check. It compares the untouched wall strips to the result, measures both sides of the axle and the corners, and tests the closed and full roll bounds for the wall and shaft vertices. The whole-scene survey covers the remaining meshes and moving objects.

In the first render the new deep recesses revealed thin water shelves in otherwise solid high ground. The revised carve reserves a collar around the pre-existing water plane. I also adjusted the corner interpolation to join the two different wall resolutions, and carried the gallery colours into the surrounding beds, especially the pale stone in Egypt and the US.

The second 1280 × 720 proof completed all 24 frames on the RTX 5090. The 94 ground strips and 8 shaft linings contain 380,102 vertices and the original 720,768 triangles. No non-finite positions, changed top vertices or displaced protected vertices were found. Maximum mismatch at the axle was 0 m and at interpolated corners was 0.194 mm. The shaft's nearest vertex measured 476.10 m. The maximum radius measured 3,600.000115 m, within single-precision rounding of the original lip. Minimum lateral margin to the sector boundary was 29.82 m at 72 m travel and 506.16 m by the full rotational bound at 3,400 m travel. These numbers apply only to the perimeter meshes.

At 96.35 s all eight cuts show different beds, and at 98 and 104.5 s the grey panels behind the ring are gone. The false ocean shelf formerly visible in the right-hand cut at 44 s is gone. The protected gallery edges remain recognisably rectangular on the approaches at 25.5, 51.5 and 73.5 s. Their detailed faces use separate lighting and different bedding frequencies. Further blending there would involve the gallery geometry or materials. Some glancing highlights and fine distant seams still show through at this proof resolution. Camera changes during the work altered the compositions, especially at 107.5 s.
