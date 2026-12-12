# S0 · Japan and Venice, the exposed strait

This is the second Great Turn build. I used the supplied Sonnet XL Brazil reef cut as a visual reference for the bright boundary, angled light and shoals at several depths. I generated the meshes and materials for the new strait in code.

## Layout and scale

Blade coordinates are metres. The water extends from the upper sea at y = 450 to the lower sea at y = −450. The open cut spans x = ±110 and z = 3370 to 3600. A rocking boundary at z ≈ 3599 leaves about ten metres to the rail centreline on the straight section. A tapered recess follows the two rail shoulders. The fishing boats are about 13.6 m long. The hot-spring ledge projects about 9 m out from the upper cut. The 32 m trading vessel lies at a heel on the broken quay. Its ribs, deck timbers, hull strakes, scars, yards, slack stays, fragments of sail and colonising tube clusters are separate geometry. Swimming sunfish range from juveniles to adults about two metres long. Four short sections of piled quay per bank together contain 2,392 individual piles. The landforms and their locations are invented.

## References and decisions

- The [Fuji groundwater and geology review](https://www.jstage.jst.go.jp/article/jgeography/126/1/126_126.33/_article/-char/en/) informed the overlapping ash layers, dark basalt tongues and spring-fed pocket.
- [Research on Venice foundation timbers](https://www.sciencedirect.com/science/article/pii/S0950061816302057) and [Ca' Foscari's foundation section](https://unitesi.unive.it/retrieve/6bf1b558-b953-4e64-bb67-44d135a46914/851769-1231840.pdf#page=12) informed the compressed lagoon mud, horizontal boards over dense short timber piles, and masonry cap.
- The [Monterey Bay Aquarium account of Mola mola](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/ocean-sunfish) guided the short, laterally compressed body, paired vertical fins, small mouth and scalloped rear fringe. The schools have forked tails that flex sideways. Nearby fish use the live mother whale position to part as she passes.

## Camera and checks

- **section** shows the wreck, fish and collapsed quay from dry air at 2.8 s. **below** approaches from within the water. **mola** moves up to the rigging.
- **shoal** looks at the whale and split school. **temple** shows the tiles and eaves beneath that route. **strait** takes in the rock wall and train.
- **spring** finds the original XL hot-spring discovery at (102, 319, 3603.4). **quay** approaches the mud and oyster-encrusted timbers from the Venice orientation.
- I checked the 1920 × 1080 opening, 2, 4 and 5 s frames and the discovery views with the shared proof harness. Revisions removed rock protruding through the shrine, changed smoke blobs to softly attenuated steam, added a saddle of rubble under the stern and broke up the deck beams. The water uses depth-tinted light, parallax shafts, particulate drift, moving caustics, a depth-checked screen-space bend and a soft analytic whale shadow on the submerged structure.

## Limits

The marine light field and absorption approximate transport. The rail shadow is a narrow local attenuation along the straight run. The moving whale shadow uses a simplified body and fin silhouette. Shoal avoidance uses a field around the mother, with no individual fish collision solver. Some loose rocks remain faceted. The spring is a small side opening facing air. There is no walked tunnel from that spring to the surface onsen. The common build supplies the actual train, whale rigs, camera, ground, atmosphere, sky and sound. The isolated preview omits the surface country modules and its coarser fallback seabed can leave a triangular sliver near the top of the cut. The integrated 4.4 s frame I inspected had no such sliver.

The upward opening angle required extra scattering under the Japanese sea surface. Two depth-faded layers lie behind the whale and pass beneath the fishing boats. I pulled loose rim stones back toward the cut plane so the silhouette is cleaner at shallow angles. The rear relief leaves room for the departing whale to reach Venice. The corresponding change to the common rear wall is documented separately in the section review.

## Opening alternatives

The **rise** bookmark at 0 s is my preferred composition. A strip of blue sky and cloud separates the rail deck from the vertical sea, the train curves away overhead and the whale and passenger remain visible. The equivalent blade pose is `railKey(0,[25,164,3605.5],[4,189,3602.7],61)`. The **low** bookmark brings the whale closer and crops out the bend, with `railKey(0,[32,182,3604.3],[4,190,3602.1],52)`. I checked these as stills at 1920 × 1080 and left the shared camera unchanged. Any switch would need a check of the transition into the next shot.

The final section run completed with a shared shader compiler warning X4000 about f_shadeNormal. The shader lives outside the section scripts. I saw no associated rendering failure in the proofs.
