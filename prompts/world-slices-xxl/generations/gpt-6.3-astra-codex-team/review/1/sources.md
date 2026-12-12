# Egypt · Along the last field

This revision uses the Sonnet 03_egypt image only for composition. Everything in the scene is generated in face-local metres by the Egypt module. The tomb, funerary boat and geological descent belong to the separate shared Egypt–Norway section.

## Reference decisions

- [Digital Giza at Harvard](https://giza.fas.harvard.edu/commontopics/) and the [PBS plateau map](https://www.pbs.org/wgbh/nova/sphinx/giza-map/giza.html) informed the descending chain of burial complexes, satellite monuments, cemetery blocks and the transition from the plateau to the valley. The [Oxford archaeology volume](https://academic.oup.com/edited-volume/43506/chapter/364132852) includes the site plan. The river view deliberately reverses the familiar compass approach to match the supplied composition.
- The Egyptian Ministry of Tourism and Antiquities describes [Khafre's complex](https://egymonuments.gov.eg/monuments/pyramid-complex-of-khafre-khefren/), [the bedrock Sphinx](https://egymonuments.gov.eg/monuments/the-great-sphinx/) and [Menkaure's unfinished complex](https://egymonuments.gov.eg/en/monuments/pyramid-complex-of-menkaure). These informed the raised second pyramid with a pale crown, a recessed Sphinx beside the causeway and the reddish stone at the foot of the small pyramid.
- [Royal Museums Greenwich](https://www.rmg.co.uk/collections/objects/rmgc-object-1157612) describes the angled lateen yard on a single mast. [The Cairo lighter](https://www.rmg.co.uk/collections/objects/rmgc-object-1157591) and the [Egyptian tourism Nile Valley booklet](https://www.experienceegypt.eg/files/Nile%20Valley-Eng.pdf#page=4) informed the curved sheer, stays and deck proportions. The patched sail, transverse working grip, paired skiffs and cargo are scene designs.
- [Cairo's unfinished residential blocks](https://iusd.asu.edu.eg/wp-content/uploads/2017/08/1-Abayazeed.pdf#page=46) and [a rooftop photograph](https://www.pexels.com/photo/urban-rooftops-with-satellite-dishes-in-cairo-36725533/) informed concrete slab edges, brick infill, rooftop rooms, dishes and laundry. [Village riverbank photo](https://www.voyagevirtuel.info/galerie/displayimage-457-4459.html) informed the smaller river-side houses and palm line.
- [Care and Conveyance, Buying Baladi Bread in Cairo](https://anthrosource.onlinelibrary.wiley.com/doi/full/10.14506/ca34.3.05) describes the palm-frond rack. [Al-Ahram Weekly](https://english.ahram.org.eg/NewsContent/50/1210/515883/AlAhram-Weekly/Living/Egypt%E2%80%99s-bread-of-life.aspx) and [a baker's cooling racks](https://www.imb.org/image/cairo-bread-maker/) informed the round loaves, toasted spots, slatted tray and rows of loaves. The oven and shop are invented.
- [Camel riding at Giza](https://www.tripadvisor.in/Attraction_Review-g294201-d15355878-Reviews-EGYPTIAN_TRAVEL_MAKERS_ETM-Cairo_Cairo_Governorate.html) informed the saddle pads, tassels and bright bridle details. No photograph, drawing or other fetched asset is used in the scene.

## Scale and plan

| Subject | Face-local x, z in m | Elevation or dimensions in m |
| --- | --- | --- |
| Khufu | 190, 1543 | 34 above Nile, 230.35 square base, 138.9 surviving height |
| Khafre | 338, 1880 | 45 above Nile, 215.25 square base, 136.4 surviving height |
| Menkaure | 479, 2185 | 39 above Nile, 104.2 square base, 61 surviving height |
| Sphinx enclosure | 175, 2150 | Bed at 17.6, head about 20 above bed |
| Market lane | −123, 2741 | 2.05 above river, about 6.6 between shop fronts |
| Landing | −284, 2864 | 10 m passing felucca, 5.32 m tied skiff, 6.3 m fishing boat upstream |
| Matching lens | −420, 2980 | 7.3 above river, 38° vertical field of view |

Regional distances are compressed to bring Giza within one river-level frame. The Nile is a winding reach roughly 115–215 m across here. Its centreline and the two settlements are inventions. West of the cultivated strip the plateau becomes an open dunefield toward the hub. East of the water the denser apartment districts extend to the curved edge. The pyramids use the slopes of full geometric profiles rising 146.59, 143.5 and 65.2 m, cut at the lower present-day elevations. Stone courses are interpolated across the faces to reduce long-view moiré, with individual blocks on selected rows near the viewer.

## Bookmarks and motion

The match view leads from a fisherman throwing a circular net to the occupied lateen boats and the minaret. The film approaches at 20 s, reaches the boom at 22.57 s, follows the wash around the stern and climbs from the landing before 25.15 s. The street view is a shaded market lane and the interior is a bakery with a hinged oven hatch. Additional views include the wash, baker, caravan, Sphinx and canal. The reference clock is deterministic, including the wake and the fading camel tracks.

## Scope and caveats

The sail, wash, tied boat, crew, animal gait and footprints share analytic time curves. They approximate motion without solving cloth, contact, sediment or fluid dynamics. The Sphinx is stylised, the pyramid faces are not stone-by-stone surveys and the outer residential blocks are mostly exteriors. The apartment neighbourhood is condensed and the riverfront stalls are partly modular. Individual garments, bread, rigging and the landing have higher detail than the outer edges. The shared sky, lighting, shadows, water and camera interpolation may change in the combined build.

## Geometry checks

Run `node review/1/check.mjs --proximity` and `node review/1/clearance.mjs` from the project root. Neither uses the renderer. The first checks finite vertex positions, bounds, transforms and repeatability after time jumps and oven operation. It samples the camera against nearby triangles from 21.00 through 24.68 s at 60 Hz. The minimum measured gap to the Egypt geometry was **0.964 m** at 22.617 s beside a wooden rail. The second check samples camera height and approximate boat and landing envelopes at 1 ms intervals. The eye remains at least **1.434 m above water**. At 22.68 s the conservative object bounds clear the radial side by **7.99 m** and the rim by **9.39 m**. These checks exclude adjacent countries, shared cut walls, GPU-only deformation and post-processing. Whole-world and roll clearances belong to integration testing.

The first independent review identified the ridge hiding Khufu and a quiet bank. I lowered the saddle between the fields and plateau, added a second landing and local workers near x = −382 m, clustered the near palms, darkened the soil under the groves, and moved the fishing net away from the hull. The first film test hid the wake behind the sail. The revised camera passes aft of the stern.

## Full-size review

At 1920 × 1080, the strongest gain over the supplied 03_egypt frame is the activity between the foreground boat and the pyramids. A bright net opens beside the fisherman. Beyond him, the near landing has a shaded canopy, rowing skiff, pottery and four people. The minaret and distant houses continue the line of the river. All three main pyramid profiles are visible together. The new palm crowns have finer individual leaves, though the shade under the palms is lighter than in the reference. Reflections on the Nile break into broader, warmer flecks than the fine silver ripples of the reference. In the close view, part of the foamy wake has a faceted outline.

The proof sheet covers 11 bookmarks and 12 samples along the flight. Compare the boom, the two boats, the landing and the recoil. The camera clears the stern after the boom crosses. A second close inspection identified a narrow wooden seam in the painted hull. The deck now follows the matching stations of the curved hull at its actual height.

The test log records the motion directly from the scene. Between 22.05 and 23.09 s the boom turns from −7.74° to +7.74° relative to the boat. At 23.90 s the skiff rolls to −13.05° and moves 13.1 cm toward the dock while the midpoint sag of each rope decreases from 21 to 4.2 cm. At 24.28 s the boat heels the other way by 6.21°. The test also checks the two line attachments six times per second for the full 192 s. The clearance report gives the separate approximation for each volume.

An earlier Direct3D preview emitted a shared shader warning X4000 about f_shadeNormal. The final preview completed all 23 frames without warnings. The close stern frame confirms the painted hull is clear of the narrow deck seam.
