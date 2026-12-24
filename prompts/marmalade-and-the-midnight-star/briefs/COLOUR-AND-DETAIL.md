# COLOUR AND DETAIL (00, 22 Dec, 18:00). This comes before all other work.

Our pictures need far more of both, the finished light included. I accepted `f318` this afternoon; that was my mistake, my bar was too low. Side by side with `review/gates/A_reveal_f150.jpg` it is a brown picture.
Story, timing and Marmalade's design **stay as they are.**

| Picture (`review/wip00/look/`) | brown | black | bright | what my eye says |
|---|---|---|---|---|
| **standard** `s_f0150` | 4 % | 2 % | 35 % | blue, teal, violet, small gold lights: gold is precious because it is rare |
| **standard** `s_f0030` | 0 % | 0 % | 42 % | five colours, clean whites |
| C1 SH010 f318 street | **61 %** | 16 % | 15 % | dark brown beams everywhere, upper storeys dead, all windows the same yellow, snow the colour of sand, bare walls |
| C2 SH020 f584 face | **39 %** | 22 % | 20 % | he is lovely, the world behind him is a dark brown smear; four felt puppets; torn ears |
| C3 SH120 f2353 square | **38 %** | 3 % | 25 % | a yellow-grey veil over everything, empty grey floor, no Christmas on any house, few dancers |
| C4 SH140 f2940 roof | 8 % | 4 % | 11 % | plain dark blue sky without aurora, grey-pink snow, no star light on the two faces |

`python tools/look_check.py <pictures>` gives these numbers. They are a warning light. **The eye decides.**

## The goal: four pictures, C1 to C4, at final quality
They are shown as before/after pairs. Everything else that needs final light waits for them. The bar: next to `A_reveal_f150.jpg` they make you say "wow".

**Round 1** (everybody lands the big step first, details after): when your part is in, write ONE line in `board/LOOK.md`: number, time, what landed, which of C1-C4 it changes. Do not render the four pictures yourself at full size;
look at your own part with half-size stills. **08 renders all four** (`still`, full size, tag `look1`) as soon as 05, 02, 06, 04 and 10 have their line in, and tells me. I look, I note, round 2. Finals only when I say so.

## Colour: contract section 7 has the new rule. The plan for the picture
1. **Three layers in every village picture.** Cool: sky, shade, snow in shade (blue, violet, teal). Candy: painted houses, clothes, bulbs. Gold: windows, star, lantern, **an accent, never a wash**.
2. **Behind Marmalade's face stand cool colours:** teal, powder blue, mint, plum. Never coral, mustard or raspberry directly behind his orange head. His hat stays the strongest red in the frame.
3. **Brown is for small things** (a barrel, a sledge, a paw of a bear). No beam, trunk, wall or floor of a village picture is brown as an area.
4. **Snow** is clean: blue-violet in shade, peach within a metre or two of a window, with pools of red, green, teal and pink under the strings. Hue 20 to 50 with little saturation and half brightness is sand, and sand is a fault.
5. Fewer colours at a time where the eye must rest: around the subject, softer contrast and calmer detail.

## Detail
The eye finds something new wherever it lands. **No bare wall and no bare ground larger than a character** in the front 40 metres. Layers: big shape, medium shape (garland, awning, window box), small shape (berry, bow, icicle, frost). In groups of 3 and 5, never evenly spread.
Everything from instances and procedural materials: no new texture files over 1K, no big caches, C: is nearly full. Keep 08's corridor and all clear zones free, and all perches, paths and beats as they are.

## Who does what

**05 village** (the biggest lever)
- New `WALL`, `PAINT`, `WOOD`, trim in `layout05.py`: raspberry, teal, mustard, mint, powder blue, plum, coral, pistachio. **Every facade one clean colour, neighbours and the house across the street always contrast.** Beams become painted trim: cream, white, or a deep colour of the house (navy, berry, pine). At most one house in eight keeps dark wood.
- Check the paint under our gold light, not in the palette: mint and powder blue turn grey in it. Take the albedo stronger if needed.
- The west side of the street is behind him in SH030, the ring houses behind the dancers in SH120: apply rule 2 there.
- Coloured doors, shutters, awnings; bulbs along the roof edges and gables; different window lights (mostly gold, some rose, some with a small lit tree or a moving silhouette).
- On the houses: garlands with bows and berries, wreaths, icicles, frosted panes, painted hanging signs, window boxes with holly. In the shop windows toys, cakes, sweets, clocks. On the ground sledges, barrels, parcels, lanterns, candy canes, snowmen, cocoa stall with steam (steam with 07), bunting.
- C4: the chimney pots, gable and ridge near the two of them get the same love: a string of bulbs along the ridge, a coloured gable, icicles, tiles showing at the snow's edge.
- First landing: palette + trim + roof-edge bulbs + garlands. Second: the small things.

**08 light**
- Wonder, Joy and Peace half to a full stop brighter **through the lights**. Windows do not burn out.
- Cool sky fill and a cool rim, so that the upper storeys live and gold is an accent. Take the gold wash off the ground.
- The coloured bulbs really colour walls, snow and faces: grouped coloured lights along the strings (a few per colour and bay, not one per bulb).
- Aurora visible wherever there is sky. **C4: aurora behind their heads, star gold on both faces, cool rim from the aurora side.**
- You lead the four pictures. Your finished street light of 17:49 is a good base for faces; the colour changes on top of it.

**02 look and grade**
- Why do our whites go sand? Test it: look "Medium High Contrast" against a softer one for the shadows, slope of `wonder` (1.025 / 0.985 is warm on top of warm light), black offset. Then separation: cool shadows, clean whites, **no plain saturation boost**. Marmalade's fur, cream and hat keep their colour (your HOLD).
- Snow material: clean, with sparkle that is seen at 5 to 20 m, blue subsurface tone in shade.
- The reveal and f30 must not get worse: check f1, f30, f150 after every change of the grade.
- Dark act: **deep blue, teal and violet instead of black**; stars, ice glints, coloured glass that catches the flame. It stays dark. At f1825 the colour must feel twice as strong as the frame before.

**06 tree and ground**
- C2: behind him needle clusters that can be read, painted green to blue-green, not dark smears; trunk hidden by boughs, garland, ribbon and parcels instead of a black-brown column. Ornaments in many shapes and colours (balls, bells, stars, candy, little animals), real reflections, velvet ribbon, tinsel.
- Ground: footprints, sledge tracks, soft drifts and crumbs along every edge, wet cobbles that mirror the bulbs (with 05: cobbles are not brown, slate blue to violet).

**04 animals** (now the biggest gap to Marmalade)
- The same eye quality as his: iris depth, wet line, one clear catchlight, lids that shape an expression. Fur by strands near the lens, stitched and patterned clothes in **clean candy colours** (no beige, no olive), white cuffs and collars that read.
- First the four of C2 (nobody there may look like a felt puppet), then the pairs near the lens in C1 and C3, then Pip in C4 (his ear looks like a potato: thin, rosy, fur at the edge).

**10 crowd**
- C3: rings of dancers at **three depths**, 10 to 12 couples in the middle ring, children and small groups outside, two couples close to the lens per bar. Everyone with a real expression.
- C1: twice as many people in the street, in small stories, corridor free. C2: reactions to him that can be read without sharpness.

**03 hero**
- The edges of his ears (`f584`, `B1_1`): clean fur, no torn cloth, no flaking pink. That comes before the other repairs. Then the faces as planned.

**07 air**
- Layered snow at three depths, glitter near lights, chimney smoke lit in the colours of windows and aurora, sparks at the stalls, **confetti in the Joy act** (SH100 end to SH130, C3), steam of the cocoa. Never in front of a face.

**09** goes on with acting and the new cameras: SH090, SH070, SH060, SH040. C4: check the two faces in the new light with 08, eyes on the aurora.
**11** goes on when the cameras are in. **01**: see your own message.

## What goes on as planned
Animation, the new cameras, Gate B2 sheets, repairs. **No final light and no full-size finals of other shots until I say so.** `--first` favours the four proof shots and the open camera playblasts.
