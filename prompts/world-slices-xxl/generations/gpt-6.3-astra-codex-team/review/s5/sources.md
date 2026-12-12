# Section 5 • The marigold passage

This revision puts an open, two-sided chamber at the centre of the India–Mexico blade. All coordinates below are blade metres, with positive y toward India. The code builds the gallery and makes its colour, water, swarm and aerial effects in the scene.

## Research

- [Rajasthan Tourism's Chand Baori](https://www.tourism.rajasthan.gov.in/content/rajasthan-tourism/en/tourist-destinations/chand-baori.html) informed the repeated opposing flights. This well borrows that structural rhythm for a new layout. Rajasthan and the Yamuna alluvium are brought together intentionally.
- [Yucatán state survey of the peninsula's cenotes](https://sds.yucatan.gob.mx/cenotes-grutas/documentos/cenotes-peninsula.pdf) informed the collapse opening and mineral curtains. [Ik Kil](https://earth.interactiveatlas.org/cenotes/named-cenotes/ik-kil) informed the approximate aperture and hanging vegetation.
- [UNESCO's Monarch Butterfly Biosphere Reserve](https://whc.unesco.org/en/list/1290/) informed the clustering on firs. [University of Michigan Animal Diversity Web](https://animaldiversity.org/accounts/Danaus_plexippus/) informed the wing scale, orange cells, paired white marks and black borders. The colony is imagined inside the cenote, bringing the separate highland fir habitat to the limestone chamber. The wings are drawn from code with individually hinged sides and a damaged right forewing on the tracked insect.

## Layout and photography

- Main opening roughly 66 m wide, centred on x=0, z=3584. At y=0, reflected steps meet a green pool. Ten 2.04 m tiers of twelve 17 cm rises apiece turn a corner below two storeys of carved arcades. The exposed cut opens from z=3598. The B-side lookout sits at x≈0, y≈−2, z≈3594.
- The A pass drops from the whole chamber to a blowing petal at 58.54 s. The B pass steers into a resting colony of 25,100 monarchs and follows a torn wing to a wet finger at 146.7 s. The visitor and butterfly keep real dimensions. The route uses blade coordinates so the camera can visit the same space from either side.
- Useful bookmarks include `section`, `well`, `entry`, `petal`, `cave`, `burst`, `wing`. The full-size proofs show the light crossing the stair flights and the right wing's notch above the wet nail.

## Scope and compromises

The camera enters from the outer cut. The hidden route to each surface is compressed into the cut, without a continuous walkable shaft to either city. Reflections use an analytic reconstruction of the stairs with procedural surface distortion. They omit individual people and the full canopy. The swarm uses instanced wing meshes, a programmed rising motion and return paths. Airflow and scattering are artistic approximations. The wall thicknesses and rock contacts are invented, with the contrasting alluvium and limestone carried inside. Audio and collision handling are shared engine responsibilities.


## Geometry checks

The section-only CPU pass visited 76 mesh objects and counted approximately 1.41 million submitted triangles before camera culling, including the instanced colony. The tested vertex buffers and instance matrices contained finite coordinates. Comparing transforms at 146.72 s before and after visits to 74.21 s and 58.53 s gave identical results.

A 90 Hz local sweep against CPU triangles placed the A-side camera about 28 cm from the nearest tested surface at 58.38 s. The nearest tested B-side surface was the butterfly wing panel, about 12 cm from the lens at 146.74 s. The sweep uses the shared monotone cubic interpolation in rotated coordinates. It excludes shader-generated displacement, the instanced crowd, light volumes and GPU swarm. This check covers this chamber only.


## Visual review

Inspected the supplied 1920×1080 tomb and reef stills before layout. In the revised `section` view there is a second inhabited return at left, a continuous pool rather than exposed tree ends and clearer raking light on the stair treads. At 146.70 s the right forewing has an actual notch and the legs meet the wet nail. The curtain of butterflies remains very busy in close views. The visitor stills use gesturing figures, with limited foot placement on individual risers. The roof and colour of the water are stylised.

The final full-size proof ran on the RTX 5090. ANGLE emitted non-fatal X4000 warnings for the shared shadeNormal shader. All requested captures completed, including the two close film samples. The continuity fix to the wing flap outside the 146 s event leaves these sample poses unchanged.
