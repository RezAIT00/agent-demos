# 05 VILLAGE: Whiskerwick

You build the place everyone wishes they could spend Christmas in. You own `assets/05/`: buildings, square, Main Street, gate, clock
tower, rooftops and the cottage windowsill set for SH150.

## Style

Storybook alpine village drawn by someone with a wobbly pencil. Nothing is straight: walls bulge, roofs sag and curl at the eaves,
chimneys lean, doors are round-topped and a little too big. Chunky timber, plaster in warm cream, rose, sage and mustard, thick snow
drooping over every edge like icing. Buildings lean slightly towards the street, as if they were gossiping. Warm windows are the light
source of the whole film.

## Assets

- **`ENV_village`**: eight house designs with parameters for colour, height, chimney, dormers, shutters and signs, arranged as about 40 buildings along
  Main Street, round the square and up the lower slopes. No visible copies side by side. `CTRL_ENV_village.wave` turns lights on and off
  by distance from the tree (0 none, 1 all), with small random offsets so windows pop on individually. `glow` sets brightness.
- **`ENV_mainstreet`**: shopfronts from y = -94 to -22: toyshop, sweetshop, clockmaker, bookshop, wool shop, post office, cheesemonger (for the
  mice). Real window displays in relief behind the glass, because the camera passes within 3 m in SH010 and SH030. Hanging signs shaped like
  what they sell. Lantern strings zigzag overhead at 4.5 to 6 m, with a clear camera corridor below: x from -1.5 to 1.5, z from 0.5 to 3.8.
- **`ENV_square`**: worn round cobbles with snow packed between them, a ring of low walls, benches, a bandstand, market stalls with striped awnings, and
  an open dance floor of 9 to 17 m radius round the tree for SH120.
- **`ENV_bakery`** at (-12, -27, 0), Hazel's: the biggest warm window, bread and gingerbread on display, smoke from the chimney, and a snowy ridge at
  Z = 7.5 comfortable for two to sit on, as SH140 plays entirely there. Detail this roof as a hero set: hand-cut shingles, snow with a
  dent where they sit, a weathervane shaped like a fish.
- **`ENV_clocktower`** at (0, 34, 0): 18 m tall, glowing face, working hands. It reads five to midnight in SH050 and midnight from SH100 on.
- **`ENV_gate`** at (0, -95, 0): a carved arch with garland and lanterns, sign "WHISKERWICK".
- **`SET_windowsill`** for SH150, at natural scale: a deep wooden sill, frosted window with real snow outside, patchwork curtain, a candle, a mug of
  cocoa, a knitted cat toy, a blurred cosy room with a fireplace and a small tree behind. It must be plainly Marmalade's own home: his
  lamplighter's pole leans in the corner. Leave the space for 07's snow globe and for his face behind it.

Dress it with life: footprints, sledges, a half-finished snowman, wreaths, icicles, firewood, buckets, mouse-sized doors at the foot of
some walls, paw-shaped knockers. Hide three small jokes for people who pause the video, and list them in `board/05.md`.

## Phase A: proxy

The whole layout in simple, correctly placed volumes, with collision-free streets, the sagging roof shapes already visible, the camera corridor
clear and all `CTRL_` empties present. Agree ground heights and snow lines with 06. 01's `world.py` is the reference for positions.

## Phase B: beauty

Order: Main Street and gate (SH010, SH030), square, bakery and roof, houses, clock tower, windowsill. Bevel every edge. Model thickness into walls,
frames and shutters. Snow caps follow the shape beneath and have soft, heavy edges. Windows look like lit rooms, with curtains, silhouettes and
parallax, not like yellow rectangles: vary their warmth, leave some dim. Get materials from 02's library.

Three distance levels, since SH010 and SH150 see the whole village at once and SH030 sees one shop at arm's length. Use instances throughout. Buildings
use emissive windows; real lamps are 08's to place, so give 08 a list of sensible positions as empties named `LGT_<place>`.

## Phase C

Look at each shot's background at full size. Anything flat, empty or repetitive gets dressed. Handle SH130, which looks *down* on the roofs.

## Done means

- A bird's-eye view, a street-level view and three close-ups that could be postcards.
- With the lights off (SH060 to SH090) the village still reads as beautiful blue shapes and not as a black hole.
- No floating, intersecting or paper-thin parts from any camera in the film.
