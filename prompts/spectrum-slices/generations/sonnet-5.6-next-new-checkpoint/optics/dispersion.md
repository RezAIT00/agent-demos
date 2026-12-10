# Dispersion: where every colour goes

An equilateral (60°) prism of dense flint **SCHOTT SF11** (n_d = 1.78472, V_d = 25.76), standing with its
axis vertical, struck by a sunbeam that is 12° above the horizon and 0.533° across.

## Sellmeier equation

    n²(λ) = 1 + B1 λ²/(λ² − C1) + B2 λ²/(λ² − C2) + B3 λ²/(λ² − C3)        λ in µm

| coefficient | B1 | B2 | B3 | C1 (µm²) | C2 (µm²) | C3 (µm²) |
|---|---|---|---|---|---|---|
| SF11 | 1.73848403 | 0.311168974 | 1.17490871 | 0.0136068604 | 0.0615960463 | 121.922711 |

Source: SCHOTT optical glass catalogue as transcribed in the refractiveindex.info database,
<https://raw.githubusercontent.com/polyanskiy/refractiveindex.info-database/main/database/data/specs/schott/optical/SF11.yml>.

## Ray path

The sun is not horizontal, so the rays are skew to the prism. For a prism with vertical faces the vertical
direction cosine is conserved and the horizontal projection obeys Snell's law with Bravais' effective index

    n' = √(n² − sin²e) / cos e                         e = 12°

    first face     sin i₁ = n' sin r₁
    inside         r₂ = 60° − r₁
    second face    sin i₂ = n' sin r₂
    deviation      δ = i₁ + i₂ − 60°

The prism is set at minimum deviation for 500 nm: i₁ = 66.240°. Azimuth 0° is the middle of the fan;
red leaves on the left, violet on the right (more strongly deviated).

## The seven bands

| band | λ (nm) | n (long → short λ edge) | exit angle i₂ from face normal | deviation δ | azimuth over the land | angular width | land width at 1 km | at 5 km |
|---|---|---|---|---|---|---|---|---|
| red | 620–700 | 1.77181 → 1.78020 | 62.073° → 63.154° | 68.313° → 69.394° | -7.463° → -6.381° | **1.081°** | 16.6 m | 88.4 m |
| orange | 590–620 | 1.78020 → 1.78435 | 63.154° → 63.704° | 69.394° → 69.944° | -6.381° → -5.832° | **0.550°** | 8.4 m | 42.2 m |
| yellow | 570–590 | 1.78435 → 1.78754 | 63.704° → 64.133° | 69.944° → 70.373° | -5.832° → -5.403° | **0.429°** | 6.6 m | 33.0 m |
| green | 495–570 | 1.78754 → 1.80388 | 64.133° → 66.442° | 70.373° → 72.681° | -5.403° → -3.094° | **2.309°** | 35.5 m | 195.5 m |
| blue | 450–495 | 1.80388 → 1.81905 | 66.442° → 68.787° | 72.681° → 75.026° | -3.094° → -0.749° | **2.345°** | 36.0 m | 198.6 m |
| indigo | 425–450 | 1.81905 → 1.83046 | 68.787° → 70.722° | 75.026° → 76.961° | -0.749° → 1.186° | **1.935°** | 29.7 m | 162.9 m |
| violet | 380–425 | 1.83046 → 1.86027 | 70.722° → 76.998° | 76.961° → 83.238° | 1.186° → 7.463° | **6.277°** | 103.5 m | 541.7 m |

Whole visible fan: **14.925°**.

Each land is the wedge between its two edge azimuths, seen from above from the prism, so its width at a
distance r is (angular width in radians) × r, minus a small gap of at most 3 m on each side where the slab
edges show their soil and rock. Yellow really is that narrow: 20 nm of spectrum in a region where SF11
disperses little.

## Soft edges

A band edge is not a line. The light at azimuth θ is the spectrum convolved with the sun's 0.533° disc
and with the finite width of the beam (24 m, which matters near the prism and vanishes far away). The page
bakes exactly this into a lookup texture (`makeBandLUT` in `src/textures.js`), and the lands, the cloud sea
and the air all take their key light from it, so colours blend across each boundary.

## Other glasses (key G in the live page)

| glass | n_d | V_d | azimuth of 700 nm | of 380 nm | spread |
|---|---|---|---|---|---|
| N-BK7 | 1.5168 | 64.17 | -4.06° | -2.14° | 1.93° |
| F2 | 1.62004 | 36.37 | -5.08° | -0.07° | 5.01° |
| SF11 | 1.78472 | 25.76 | -7.46° | 7.46° | 14.93° |
| SF57 | 1.84666 | 23.83 | -9.11° | 13.56° (at 400 nm; shorter waves are totally internally reflected) | 22.67° |
| N-SF66 | 1.92286 | 20.88 | -14.51° | 3.53° (at 479 nm; shorter waves are totally internally reflected) | 18.04° |

Each other glass is set at its own minimum deviation for 500 nm and the sunbeam is re-aimed so that
500 nm falls on the same line over the lands. The lands keep their SF11 size; the light moves across them.

![deviation against wavelength](dispersion.png)

## Conventions chosen for the picture

- The plan-view angles above are exact. Vertically, each band is treated as reaching the whole depth of its land.
- Colour of a band at one azimuth uses equal weight per azimuth, so no land is starved of light.
- Some white is mixed into each key light, plus a faint skylight fill, so shadows and non-matching colours read.
- The cloud sea under the open fan takes the same band colours as its key light.
- Inside the glass the film draws the internal split far wider than it is (about 20×), and the refraction seen by
  the camera exaggerates dispersion 3×, so the split can be seen. Every angle outside the glass is true.
