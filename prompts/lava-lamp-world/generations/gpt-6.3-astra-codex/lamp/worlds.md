# Islands in the column

These counts are read from the generated scene via window.data.worlds. One building is one occupied lot, one person is a root with articulated limbs, and one ship is a single hull with an envelope and rigging. Frustum and distance culling can omit the fine geometry in other shots. The 96 runners are attributed once, 48 to either side of the birth bridge. The five foreground worlds have 14.5 mm nominal radius, about 145 m across at 1∶5,000. Heights are measured vertically from each rolling local surface.

| Town | Architectural emphasis | Buildings | People | Sky-ships |
|---|---|---:|---:|---:|
| Citrine | ribbed domes | 180 | 416 | 5 |
| Indigo | needle roofs | 180 | 416 | 5 |
| Pomelo | garden campaniles | 184 | 398 | 5 |
| Aster | copper observatories | 184 | 446 | 5 |
| Cove | stilted quays | 184 | 446 | 5 |

Citrine and Indigo share a moving fault line. Pomelo has market awnings and fresh produce on the sunward route. Aster carries the winter street, and Cove holds the far end of the crossing. Aster's snow collects on the conifers and roof faces. The bridge can be seen pulling back in two pieces.

A linear congruential stream seeded by island ID varies lot position, height, roof width, tint, pilasters, balcony rails, masonry wear, window occupancy, canopy clusters, and the palette of the harbour. Buildings share construction templates. Citizens vary in height, clothing, headwear, hair, expression of motion and gait phase. Their proportions are approximately 0.34 mm, with variation for hats and stature. They share an articulated rig. They follow authored lanes, without collision avoidance or individual pathfinding. This permits crowd overlaps. Streets, roofs, trees, small lights and the outer villages use actual instances. Window panes and surface wear are evaluated on the facade in the fragment shader.

## Outer settlements

These use simpler geometry at distance. They are seen in the background and column view.

| Settlement | Buildings | People | Sky-ships |
|---|---:|---:|---:|
| Islet 0 | 61 | 55 | 1 |
| Islet 1 | 50 | 55 | 1 |
| Islet 2 | 92 | 55 | 1 |
| Islet 3 | 79 | 55 | 1 |
| Islet 4 | 95 | 55 | 1 |
| Islet 5 | 62 | 55 | 1 |
| Islet 6 | 32 | 55 | 1 |
| Islet 7 | 35 | 55 | 1 |
| Islet 8 | 31 | 55 | 1 |
| Islet 9 | 24 | 55 | 1 |
| Islet 10 | 52 | 55 | 1 |
| Islet 11 | 32 | 55 | 1 |
| Islet 12 | 73 | 55 | 1 |
| Islet 13 | 59 | 55 | 1 |
| Islet 14 | 32 | 55 | 1 |
| Islet 15 | 51 | 55 | 1 |
| Islet 16 | 40 | 55 | 1 |
| Islet 17 | 27 | 55 | 1 |
| Islet 18 | 16 | 55 | 1 |
| Islet 19 | 24 | 55 | 1 |
| Islet 20 | 89 | 55 | 1 |
| Islet 21 | 32 | 55 | 1 |
| Islet 22 | 44 | 55 | 1 |
| Islet 23 | 88 | 55 | 1 |
| Islet 24 | 73 | 55 | 1 |
| Islet 25 | 52 | 55 | 1 |
| Islet 26 | 32 | 55 | 1 |
| Islet 27 | 72 | 55 | 1 |
| Islet 28 | 79 | 55 | 1 |
| Islet 29 | 95 | 55 | 1 |
