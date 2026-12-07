# DRAWN SWORDS: treatment

Sixty seconds, 24 fps, 1,440 frames, 1920x1080. No words anywhere.
Two swordfighters duel on a ridge above a sea of clouds. The animation style is a weapon:
whoever wins an exchange drags the whole world into the way *they* want to be drawn.

## The law of the styles

> **Only a held clash or an opening eye can change how the world is drawn.**

1. **A held clash cuts the frame.** Blades meet, time stops, and a hairline cut runs across
   the whole image along the line of the stroke. The cut is a real plane in the world,
   through the contact point. The far side is already drawn in the next style, both halves
   live. Then the plane sweeps on through the world and the new style takes over.
2. **An eye-opening radiates.** The new style soaks outward from the iris with a wet,
   irregular ink edge: across the face, then the body, then the world.
3. **Ticks don't count.** Parries inside an exchange spark but do not hold, so they cannot cut.
4. **Rubber cannot cut.** In the cartoon, A's blade goes soft. She is stuck in the cartoon
   until she forces her own eyes open.
5. **Style is momentum.** A's home is the painted pastoral; B's is deadpan and serious.
6. **A shard keeps its style.** When the final clash shatters the frame, one deadpan shard
   crosses B's head, and it stays deadpan until the end.
7. A holds screen left and B screen right within each shot. The camera crosses the line only
   by visibly moving across it.

## The 3D approach

**One world, seven renderers.** The ridge, the grass blades, the boulders, the stone gate,
the pine, the far peaks, the cloud sea and both fighters are real geometry (the cloud sea is
ray-marched as a height volume, so the great slashes can cut a canyon into it). Nothing is a
backdrop card except the farthest sky. The camera is a true perspective camera that orbits,
cranes, dives and rolls; it is almost never side-on.

Each style renders that world from scratch. They share the geometry and nothing else:

| style | surfaces | line | light and lens | rig |
|---|---|---|---|---|
| painted | two soft tones laid with brush noise, drawn cloth folds, paper | thin warm line with wobble | soft shadows, haze, sun rays, depth of field | natural, on twos |
| sakuga | hard three-tone cel, hard rim light, hair gloss bands | crisp tapered blue-black | bloom, hard shadows, aberration | snappy, ones in action |
| ink | black, white, screentone and hatching in screen space | heavy pressure swings | no colour, no blur | held keys |
| cartoon | flat candy colour, one shade, one fat highlight | very thick, even | no depth of field | ball joints, squash and stretch, eyes on stalks |
| deadpan | one flat tint, no light at all | one wobbling pen weight | none | circle head, dot eyes, noodle limbs, on fours |
| serious | heavy black shadow, cross-hatching, grit, burning rim | dense | low key, heavy depth of field | bulked, gritted |
| woodblock | flat blocks, bokashi gradients, printed cloth patterns, wood grain | fine even keyline | no shadows, no blur | printed faces, mie |

**Fighters.** Each is a posed skeleton with two-bone IK, a lofted body, and simulated chains
for hair, scarf, cord, sleeves and coat panels, evaluated as a pure function of time. Faces are
projected onto a sculpted head per style. Close-ups use a separate eye stage: a real eyeball
with a refracting cornea over an iris with depth, individual lashes, a wet tear line, and the
opponent rendered live into the reflection.

**Effects live in the world:** leaves, stone and dust are instanced geometry with depth;
blade trails are ribbons swept by the actual sword; sparks and shock rings are placed in 3D.

## The fighters

**A, the swordswoman.** Small, compact, quick. Dark fringe and a tail tied high with a long red
cord. Amber eyes. Moss-green coat with split skirts, dark trousers, wrapped boots; a slim
single-edged blade. Low stance, explosive entries. Signature: the **rising crescent**.

**B, the swordsman.** Tall and lanky. Long high ponytail, half-lidded eyes, long faded-indigo
scarf. Ash-grey wrap top, wide slate trousers, straw sandals. A very long blade carried on the
shoulder. Does as little as possible until he doesn't. Signature: the **falling weight**.

## Beats and camera plan

120 BPM, one beat = 12 frames, D minor. Azimuth is read from the side-on line: "behind A" looks
past A at B.

| frames | style | what happens | camera |
|---|---|---|---|
| 0-71 | ink \| painted | **E1**: A's closed eye under a hairline cut. It opens; B is in the iris; paint soaks out. | macro across the eye, slow drift |
| 72-155 | painted | The ridge. B waits beyond the gate. | starts on A's face, orbits back and cranes out until the world turns out to have depth |
| 156-191 | painted | B yawns. | low three-quarter from behind A's side, pushing in on a long lens |
| 192-215 | painted | A's thumb eases the blade free; one glint. | macro on the guard, creeping closer, shallow focus |
| 216-239 | painted | A sinks into a coil. | behind A's shoulder, low, pressing in |
| 240-287 | painted → sakuga | The charge and **C1**. | tracks the run from behind A, drops, snaps to a Dutch low angle at contact, orbits 36° during the hold |
| 288-335 | sakuga | Three ticks, then A leaps. | a new angle per tick: high, ground-level, overhead; cranes up with the leap |
| 336-383 | sakuga → deadpan | **C2**: B stops it one-handed. | from below the locked blades, orbiting; then a flat, lazy medium |
| 384-431 | deadpan | A swings with everything; B leans back, yawning; the tree loses a limb. | follows the stroke past B to the tree |
| 432-491 | deadpan → serious | **E2**: two dots become serious eyes. | tight on B, snap push, then cranes back as the world turns heavy |
| 492-551 | serious | B raises the long blade. Silence. | low under the blade; a high wide; then close past the steel |
| 552-623 | serious → sakuga | **C3, hero 1**. The ridge cracks and the cloud sea is cut to a canyon. | 100° orbit through the hit-stop, then snaps far back and high |
| 624-671 | sakuga | A skids and drops to one knee. | low, circling to the front, closing on the face |
| 672-719 | sakuga → ink | **E3**: ink floods from the pupil. | macro |
| 720-767 | ink | A black-and-white flurry. | four panels land, each its own 3D camera (low, high, behind, ground) |
| 768-791 | ink → cartoon | **C4** throws A into the air. | close under the sweep, pulling out as A flies |
| 792-815 | cartoon | A hangs until they look down. | from below against open sky, swinging round |
| 816-863 | cartoon | The blade bends like rubber. A stares. | medium, then a snap to A's front |
| 864-895 | cartoon | **E4**: the eye-pop. | head-on, pulling back to hold the stalks |
| 896-934 | cartoon → sakuga | **E4b**: A forces their eyes open. | macro |
| 935-947 | sakuga | The lunge. | dives with A, rolls, whips round to the point of contact |
| 948-1050 | sakuga → woodblock | **C5, hero 2**. The gate is cut; a printed cloud wave rises. | orbit through the hit-stop, then wide and slow past the gate |
| 1051-1103 | woodblock | Two mie, with clappers. Both coil. | a low close-up each, then wide |
| 1104-1199 | all | **C6-C11**. The cuts stack faster than they can open. | a new violent angle per clash: low, overhead, over the shoulder, Dutch |
| 1200-1247 | split | **E5**: both open their eyes. | two macro eyes, pushing in together |
| 1248-1271 | painted \| woodblock | The last rush. | low wide, accelerating into the gap |
| 1272-1324 | every style | **C12, hero 3**: the frame shatters into seven styles of one instant. | each shard has its own live orbit of the frozen clash; the shards fall to reveal the moon |
| 1325-1439 | painted, night | A sheathes. B's ponytail slides off. B pats their head. They bow. | slow circle to A, cut to B, then crane up to the moon |

## The eye-openings

| | lids start | who | what opens | what soaks out |
|---|---|---|---|---|
| E1 the hook | 33 | A | one eye, 11 frames, flutter, overshoot, pupil tremor, B in the iris, a hair across it | painted |
| E2 serious | 444 (a snap) | B | two dots become hard eyes in one frame | serious, from 452 |
| E3 ink | 677 | A | one eye, ink from the pupil | ink, from 680 |
| E4 eye-pop | 866 | A | both eyes spring out on stalks and snap back | none |
| E4b forced | 912 | A | A strains their own lids open | sakuga, from 918 |
| E5 both | 1214 | A and B | split screen; A's iris holds B as a woodblock print, B's holds A as a painting | none: the two styles stand side by side |

## Hit list

| clash | contact | scale | switch | what breaks | sound |
|---|---|---|---|---|---|
| C1 | 264 | 2 | painted → sakuga | grass ring, leaves | thump, short tuned steel |
| ticks | 288, 300, 312 | 1 | none | none | light steel |
| C2 | 336 | 3 | sakuga → deadpan | leaves | steel, toy piano |
| (whiff) | 387 | - | none | the tree limb | air, a late wooden crack |
| C3 hero | 552 | 7 | serious → sakuga | crater, gate cracked, cloud canyon | silence, sub, stone, long wind |
| C4 | 768 | 5 | ink → cartoon | tree crown | thump, steel |
| C5 hero | 948 | 8 | sakuga → woodblock | gate cut in two, cloud wave | silence, huge drum, stone, clappers |
| C6-C11 | 1104, 1128, 1146, 1160, 1172, 1184 | 6-8 | one per clash | rocks, dust | thump, steel, a new orchestra each time |
| C12 hero | 1272 | **10** | into every style | the frame itself, B's ponytail | silence, the biggest drum in the film, soft glass |

## Sound

One original theme (D minor, 120 BPM) re-orchestrated on the switch frame: strings, flute and
piano (painted); drums, overdriven plucked guitar, bass and brass (sakuga); taiko, bamboo
flute and a three-string pluck (ink); tuba, xylophone and pizzicato (cartoon); toy piano
(deadpan); strings, brass and choir (serious); koto, taiko and wooden clappers (woodblock).
The climax layers them; the ending returns to the painted hand and resolves to D major.
Every clash: a low-mid thump, tuned steel under half a second, a body layer and a tail, with
the music ducked hard and a breath of near-silence before the big ones.

## Three moments to rewatch

1. **The hook:** a half-ink eye opens and paints the world out from its iris.
2. **Rubber cannot cut:** the sword goes floppy mid-stroke.
3. **The shatter:** one instant, held, in every style at once, then falling away to the moon.
