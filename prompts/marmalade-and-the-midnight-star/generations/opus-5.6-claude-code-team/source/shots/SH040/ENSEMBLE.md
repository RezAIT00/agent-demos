# SH040 ensemble (f817-1008): The Frozen Lake

Skating is long, quiet glides with sudden pushes. The joke needs the penguins to be *really* good.

| Frames | Penguins (A leads, B late, C chaotic) | Fergus |
|---|---|---|
| 817-896 | figure of eight in a line, one push per beat (A on it, B two frames late, C five), flippers out and tilted into the curve, free leg behind. f865: all three change feet with a hop | far, building speed, arms wide, scarf and tail streaming |
| 881-905 | come out of the eight behind Marmalade's back | f873 jump, f881 lands into a spin, seven turns, faster as the arms close |
| 905-913 | A sees Marmalade in trouble, looks at B, B nods, C waves | f905 opens the arms, brakes, **f913** deep bow, tail as a cape |
| 913-945 | low, fast, in step now | mid bow looks up, sees Marmalade windmilling, one eyebrow |
| **949** | scoop: A and B glide past on his left, C hits the back of his knees with the belly and stands him up, paws land on B's shoulders | hands on hips, then applauds slowly |
| 961-1008 | conga: kick left, kick right on beats, all together with Marmalade by f977. **f981** C trips over nothing, falls on the belly, catches Marmalade's tail and is towed, waving | glides in beside the line, copies one kick |

Line: `stage.conga(k, f)`, k = 0 A, 1 B, 2 Marmalade, 3 C. Speed 0.2 m a frame.
Shore (y -104 to -107): CRD_01 to 04 with mugs, clap on the bow; two children (when 01 adds more crowd) push a chair over the ice.

**Sounds**: `skate_push` per push, `skate_spin` f881-905, `skate_stop` f911, `applause_small` f915, `body_flop` f981, `penguin_honk` f949 and f981.
