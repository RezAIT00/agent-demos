# The two landings and the reef

Revision of The Great Turn, section 3. All geometry, materials and poses in this section are authored in code. The assigned XL Brazil reef image informed the oblique cut, clear upper water, separated rays of light and colour at the bottom.

## References and interpretation

- The [Agência Brasil account of the Cantagalo panoramic lifts](https://memoria.ebc.com.br/agenciabrasil//noticia/2010-06-30/elevadores-panoramicos-ligam-ipanema-aos-morros-do-cantagalo-e-do-pavao-pavaozinho) informed the public use of the lift and the compact hill-street landing. The inclined steps, laundry, raised blue water tanks, service wires and striped covers lead to the boarding canopy. I placed this invented street on a small granite outcrop because the main Rio coastline curves inland from the cut.
- The [Hong Kong Tourism Board's Graham Street Market guide](https://www.discoverhongkong.com/eng/place-to-go/travel.guide-graham-street-market.html) informed the opposite rows of narrow open-air food stalls, low canvas covers and packed pedestrian aisle. The market here is fictional.
- The [Cagarras reef survey](https://revistas.usp.br/bjoce/en/article/view/38456) informed the broken, rocky substrate off Rio. One dense spur occupies about 197 m of the cut. Fans, tubular sponges, mound colonies and layered branching forms occupy crevices on its upper margin. The palette is heightened to keep individual colonies visible through the cut.
- The [NOAA identification key](https://www.fisheries.noaa.gov/s3/2026-05/sea-turtle-idplacard_05_2026.pdf) informed the green turtle's oval carapace, paired costal plates and face scales. Its shell measures about 1.09 m along the midline. The flippers pivot at the shoulders and bend distally. The near shoal turns and makes room around the swimming animal.

## Layout and photography

The guide assembly stands just outside the rock at blade x = −23 m and z = 3,609 m. The local floor of hubs[0] is y = 0. The trunnion radius is 3.39 m, its axis lies 2.35 m above that floor, and the two middle platforms are 4.7 m apart. Travel is a repeating 180 s round trip with a 10 s centre rotation. The base and reverse floors land at blade heights +450 and −450 m respectively. The outside square abuts a stair street above and the market below.

One 22.6 cm ball moves from a double-handed release at 42.14 s to a catch at 42.765 s. Its spin, hands and two floor shadows share the same flight parameter. The camera moves from the rotating cabin to the throw. The slot and platform bookmarks look back out toward the sky. The terminal, market and stairs bookmarks show the two stops. The reef is centred on x = 550 m and z = 3,557.74 m on the outer arc, 10 m below the free surface. The spur view puts the wider wall and air back in frame. The reef and turtle views move closer to the animals.

Rebuild the shots with `node proof.mjs s3 section catch ball platform slot terminal market stairs reef turtle spur film`. Run `node review/s3/check.mjs` from the revision root to rebuild the two sections' geometry-only reports. The reports use the shared Three.js helpers without rendering and count both crowd resolutions before frustum culling.

## Limits

This engineering and the weak-gravity transfer are invented. The station opens to the sky, with each city visible at its own end. There is no simultaneous view through both inhabited city centres. The fingers use the shared posed hand mesh, animated with palm closure and wrist roll. The ball and cabin follow deterministic curves. The reef combines layered optical extinction with the engine's shared water surface. The 532 fish have time-driven schooling paths and tail flex, without pairwise collision solving. The four growth forms are illustrative. Navigation, sound and full-country intersection tests are handled in the shared build.

## Local checks

The cabin origin reached (−23, 450, 3609) and (−23, −450, 3609). The two middle dwell positions bracket the axle at y = −2.35 and +2.35 m. The local probe matched position and transform hashes at five shuffled times. It sampled 106 positions of the shared wide camera, from 41.55 through 43.30 s at 60 fps. The closest approach to a CPU triangle of this section measured approximately 3.04 m at 42.65 s. See `geometry.json` for values. This test excludes the rest of the world and shader displacement. It is independent of the GPU image checks and does not establish pixel identity.

## Image review

I inspected the isolated 1,920 × 1,080 renders on the RTX 5090. The slot view silhouettes the same ball against clouds. The film's 42.80 s frame shows both hands meeting it, with an unobstructed view of the catcher's eyes after moving the lens left. The stairs and terminal views now join the little Rio block to the lift forecourt. The close reef view and the turtle bookmark show the animal separated from the school. The spur view preserves the sea edge. Unlike the reference, the reef is on the outer arc and the paired walls of the radial gap are outside the composition. The clearance report does not cover a live visitor steering the camera.
