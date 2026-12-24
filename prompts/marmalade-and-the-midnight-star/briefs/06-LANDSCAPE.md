# 06 LANDSCAPE: the valley and the Great Tree

You build the world around the village and the most important object in it. You own `assets/06/`: terrain, snow, forest, lake, mountains, clouds
and `PRP_greattree`.

## The Great Tree

It is the film's cathedral: 24 m tall, 8 m radius at the base. Seen from a kilometre away in SH010, danced round in SH120, and *climbed* in SH080
with the camera a metre from the branches. It needs three levels of detail.

- Layered, drooping boughs with an organic, slightly lopsided outline, never a stack of cones. Dense needles in close-up, snow resting on the upper
  side of each bough, a real trunk and dark depth inside.
- At least 1,200 bulbs in warm gold with berry red, teal and violet accents. Glass ornaments in eight designs, some 1.4 m across so that Marmalade is reflected
  in them. Knitted stockings, candy canes, gingerbread stars, paper chains, small bells, handmade by the villagers and slightly uneven.
- A thick **garland** spiralling from the top to the ground: the slide in SH110. Provide it as a curve, `garland_point(u)`, with a smooth, clear
  half-pipe 0.9 m wide on top of it.
- **Perches**: 14 strong branches or ornaments spiralling up from the ground to the star, no more than 2.2 m apart, exposed by `core.world.perches()` with
  position and normal, for SH080. Perch 10 is the snowy one that gives way on f1585. A large candy cane hangs 1.2 m below it for the catch on
  f1601. At the top, a small crow's-nest of branches where Marmalade can stand 1 m from the star.
- `CTRL_PRP_greattree.wave`: 0 all dark, 1 all lit, travelling from star to base along the spiral with a soft, sparkling edge. `glow` sets brightness.
  Do it in the shader from a stored per-bulb position along the spiral, so it costs nothing. Unlit bulbs must still look like glass.

## The valley

- **`ENV_terrain`**: rolling snow from the village to the mountains, with wind-shaped drifts, banks along paths, tracks and gentle hollows that catch
  blue shadow. It must match `ground_z()` exactly, so you supply that function's real data to 01. Village, street and square are flat at Z = 0. The path from the
  gate slopes down to the lake.
- **`ENV_lake`**: ice at Z = -0.6 round (0, -135), radius 34. Dark, clear, reflective, with a snow-dusted edge, skate marks, cracks, a small jetty,
  lanterns round the shore and reeds in frost. SH010 skims it at 0.6 m and SH040 lives on it.
- **`ENV_forest`**: eight tree shapes, heavy with snow, thousands of instances, denser away from the village, with clearings, some birch and fallen logs. In
  SH100 the golden wave runs through it: expose `CTRL_ENV_forest.wave`, which lights scattered fairy lights by distance from the Great Tree.
- **`ENV_viaduct`**: seven stone arches on the south side of the railway plus the snowy trackbed all round, on the curve from `core.world.rail_point`.
- **`ENV_mountains`**: a ring of stylised peaks with strong, simple planes, snow and rock, moonlit rims, and mist in layers between them for depth.
- **`ENV_clouds`**: for SH010 f49-120. A soft cloud deck at Z = 150-165, lit amber from below by the village and teal from above by the aurora. The
  camera flies through it and out of the base on f97. Budget-friendly: layered soft geometry or cards plus a short stretch of real
  volume. The exit must feel physical, with shreds of cloud rushing past.

## Phase A: proxy

Terrain with true `ground_z`, lake, simple tree shape at full size with real perch and garland data, viaduct arches, mountain ring, tree
scatter. Agree the building lines with 05 and the star mount and train clearances with 07.

## Phase B: beauty

Order: Great Tree, then everything visible in the SH010 reveal (f97-192) as **one composition** judged through 08's camera, then lake, then the rest. The reveal is
the picture that makes people stop scrolling. Compose it as a painting: lake as a mirror in front, the village as a bowl of gold, the tree as the
centre, mountains as the frame, aurora as the ceiling. Move mountains and forests until it is right.

## Phase C

Check SH040, SH080, SH100 and SH130 at full size. Deform the snow where characters interact with it: footprints, skate lines, the crater
in the drift at f2161 in SH110 (agree its position with 09).

## Done means

- The reveal frame, the tree at three distances and an ice-level view over the lake, all postcard-worthy.
- 09 can climb the perches and ride the garland without contact problems.
- Tree plus landscape stay inside the frame budget in the widest shot, measured.
