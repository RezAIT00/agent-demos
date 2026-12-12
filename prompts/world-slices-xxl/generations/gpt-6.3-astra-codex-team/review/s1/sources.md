# Boats under the escarpment

Revision of The Great Turn, section 1. All meshes, marks and animation in this section are newly drawn in code. The assigned XL tomb frame guided the contrast of ochre stone, blue registers and the gold burial chest.

## References and interpretation

- The [Grand Egyptian Museum](https://gem.eg/collection/khufus-boats-museum/) gives a length of 42.32 m for Khufu's first vessel. The [Egyptian State Information Service](https://sis.gov.eg/en/egypt/tourism/cultural-tourism/museums/khufu-boat-museum/) identifies the surviving oars, cordage and cabin fittings. [NOVA](https://www.pbs.org/wgbh/nova/interactive/explore-ancient-egypt/app/media/popupcontent/objects/boat/boat.html) informed the turned-up ends, timber strakes, lashes and mat-covered rooms. I used a 41.1 m hull centreline with curving posts and turned ends for a little under 42.32 m overall. This is a related design, not a survey of the ship.
- The [Getty Conservation Institute's QV66 project](https://www.getty.edu/projects/tomb-nefertari/) and the [Museo Egizio archive](https://archiviofotografico.museoegizio.it/en/archive/theban-region/valley-of-the-queens/qv-66-tomb-of-nefertari/?photo=C01937) informed the two registers, dark ceiling stars, profile deities and pigment damage. The ankh, solar disc, water, bird and other motifs are drawn by hand using paths. They form decorative groups and carry no translated inscription. The chamber juxtaposes New Kingdom painting conventions and Old Kingdom boat archaeology in an invented excavation.
- The [Vega archipelago heritage nomination](https://whc.unesco.org/uploads/nominations/1143.pdf#page=44) describes northern Norwegian small motor fishing craft used off Lofoten. This 9.04 m boat carries a wheelhouse, open working deck, paired floats, tyre fenders, fish boxes and crew.

## Layout and photography

Blade coordinates use a gallery centreline at z = 3,592 m. The x axis runs along the long vessel. Pale, shell-bearing rock folds into darker stone below the water. A seam leads into the cave. The left and right shelf entrances join a timber walk running behind the Egyptian boat. The painted 12 × 6.8 × 5 m room has its own entrance directly over the bow, x = 11–23 m and y = 16–21 m. The fishing boat passes the central light well in both directions on a 38 s circuit. At 26.4 and 178.4 seconds its keel passes under the dry vessel. A leak divides near the middle of the transparent band.

Use the section, tomb, mural, keel and norway bookmarks. In the film the A pass follows the ancient planks toward the upturned bow. B returns with the Norwegian crew upright. Inspect with `node proof.mjs s1 section tomb mural keel norway film reverse`.

## Limits

The limestone and crystalline banding are procedural. The cave and suspended water window are fictional. The caustics are moving procedural illumination keyed to the boat's horizontal passage, without ray tracing from the water to each lash. The bead split is analytic. The boat, water boundary and crew are driven by time, without fluid or contact simulation. The hull planks use a shared profile and the drill holes and ropes are selective. The torch glow uses local additive falloff. The tomb is closer and more frontal than the gap view in the XL image, so the pigment, pillars and coffin can be inspected. Sound and navigation are provided by the shared build.

## Local checks

The CPU geometry probe in `review/s3/check.mjs` hashes object matrices, instance transforms and positions after five out-of-order revisits to the gallery. All five matched. At 60 fps the probe sampled the shared wide camera from 5.55 through 7.30 s of each pass, 106 positions each. Its nearest approach to a triangle of this section was approximately 4.73 m at 26.70 s, and 6.65 m at 178.62 s on the return. See `geometry.json` for values and the separate, looser outer-bound test. The probe includes the section's CPU geometry only. It excludes other modules and shader displacement and does not establish pixel identity. The isolated previews use the default country approach poses.

## Image review

I inspected the isolated 1,920 × 1,080 renders on the RTX 5090. In the revised 178.40 s frame, the entire cutter, crew, working rig and inverted cedar boat share the shot. The 26.40 s pass isolates the blue caustic bands on the lashings and the falling leak. The tomb has legible pigment damage and three continuous painted walls. The front water boundary still has a hard optical edge and the stone surrounding the cut is coarser than the relief on the reference.
