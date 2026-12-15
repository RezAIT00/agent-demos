# The settlement

The fixed seed 655902 builds **457 buildings, 596 people and 2,673 lanterns**. These counts come from the generation functions, cross-checked in the captured browser. Buildings include six stepped timber towers. Each house contributes one regardless of its storey count. Market booths, suspended galleries, small carts, support framing and the stage player are excluded. All the people are constructed from geometry.

The town follows gravity on stepped stages hung over the back, with one market below the post and two viewing galleries. Lower and upper ranges have different window and trim density. Instanced meshes batch timber, brass, glazing, fluted garments, shutters, rails and people by shape and district for frustum culling. The street-level route gets extra trim, fruit, shelf stock and tools. Some elements such as the fore-edge of a roof, pegbox and secondary supports are simplified.

Clothes, stature, facial features, poses and carried items use seeded choices. Arms and legs have separate pivots with time-offset cycles. Some residents walk short paths while others hold baskets or sweep. On the high walks they watch the light and tend lanterns. Motion is procedural, with some repeated gestures and sliding contact. There is no crowd avoidance, weather or labour simulation. A few distant joins remain schematic. There are no boats, flocks or chimney smoke in this version.

## Time among the residents

I measured the three inhabited stretches by projecting each resident's nominal body axis with the animated camera, using the person's seeded height and walking offset. The head must fall in frame. For 15.97 seconds, at least one projected axis in these districts is at least 12% of the image height. The main intervals at an 8% threshold are frames 248–752, 849–1121 and 1320–1525. See [the per-frame estimates](../production/coverage.json). This is a geometric proximity check. It includes bodies partly outside the frame and cannot judge occlusion, work or facial readability. The camera passes above hats at the entrance and never waits on a face. Nine frames have an estimated chin-to-hairline span above 5% before occlusion, peaking at 6.65% on a partly cropped, hat-covered head. The bound is approximate.

