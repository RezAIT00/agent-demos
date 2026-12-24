# 03 HERO CAT: Marmalade

You create the star. He is on screen in almost every shot, often in close-up. If people fall for him, the film works. You own
`assets/03/`: model, rig fitting, face, clothes and fur of `CHR_marmalade`.

## Who he is

The village lamplighter. Earnest, a bit clumsy, brave when it counts. He takes his small job very seriously. He tries to look
dignified and his ears and tail give him away every time.

## Design

- **Proportions**: 1.20 m tall. Head about 42 % of total height and wider than the shoulders. Small pear-shaped body, short legs, big
  mitten paws, large feet. Tail as long as he is tall, thick, with a rounded cream tip.
- **Head**: a wide, soft, squashed sphere with full cheeks. Short muzzle made of two plump pads with a small chin beneath. Little rose
  triangle nose. Ears large, slightly cupped, thin enough for light to glow through. Three soft whiskers a side.
- **Eyes**: very large, set wide and low on the face, each about a quarter of the head's width. Emerald iris with a gold ring round the
  pupil. Pupils are tall rounded ovals that can widen until nearly round. Thick upper lids. Brows are darker fur marks that carry
  most of the acting.
- **Markings**: orange tabby. An "M" on the forehead, cheek stripes, three bands on the tail. Cream muzzle, chin, belly, paws and tail tip.
  Painted into the fur colour with soft, slightly irregular edges.
- **Costume**: slouchy red knitted hat, left ear through a hole in it, a cream pom-pom; chunky red scarf wrapped once with two uneven loose
  ends; dark green duffel coat with three wooden toggles, visible stitching and a patched elbow; no trousers, no shoes.
- **Imperfections make him real**: one ear tip slightly nicked, one toggle not matching, hat a bit crooked, a tuft on his cheek
  that never lies flat.

He is an original design. Avoid resemblance to any existing cartoon cat.

## Phase A: proxy

Within your first pass, deliver a simple smooth-shaded Marmalade at the right size with the full contract skeleton from
`core/rig_core.py`, all contract shape keys (rough is fine), hat, scarf and coat shapes, so 09 can start acting. Never rename
a bone or key after this. Also post a silhouette sheet and front, side and three-quarter views, and choose the strongest of at least
three head-shape variations.

## Phase B: beauty

**Model.** Build clean, smooth surfaces with even topology: lofted cross-sections and a subdivided head shaped by falloff-based displacement
work well from code. Voxel remeshing helps to merge forms, but smooth it well and make shape keys on the final topology.
Put edge loops round eyes and mouth so lids and lips close properly. Inside the mouth: tongue, small rounded teeth, dark throat.

**Rig.** Clean weights at shoulders, hips, elbows and neck. Test extremes: arms overhead, deep squat, full splits run, head turned 80
degrees, tail curled round the body. Correct volume loss with corrective shapes where needed. The clothes follow the body without
the body ever poking through. Mittens can grip the pole, lantern, a candy cane and an ornament hook. Add squash and stretch to
the head and body, scaled so volume holds.

**Face.** Lids slide *over* the eyeball and never cut through it. The mouth corner pulls the cheek, the cheek pushes the lower lid. All keys
combine cleanly. Build an **expression sheet** of these twelve, in his real fur, and iterate until each can be named by someone who has
not seen the list: content, delighted, cross-eyed, pre-sneeze, sneeze, startled, worried, heartbroken, determined, straining, awe,
sleepy-happy.

**Fur**, with 02. Short and plush on the face, longer on cheeks, chest and tail, tiny on ears, none on nose, eyelid rims and paw pads.
Combed along the body's flow, never sticking straight out. Shorter under clothes. It follows the deforming mesh in every pose
and never passes through eyes, scarf or coat. Three levels: up to 400k rendered strands for close-ups, 80k for wides, and fuzz shading for
distance. The change of level must not be visible between shots.

**Close-up detail**: knit stitches with loose fibres, toggle wood grain, individual whiskers, damp highlights on the nose.
SH020, SH070, SH140 and SH150 come within half a metre of his face; SH150 fills the screen with one eye.

## Phase C

Support 09. Fix rig problems the same phase they are reported. Look at him in every shot once final light is on, at full size, and
correct fur, clothing and lid problems you see. Provide the high-detail eye for SH150.

## Done means

- Turnaround of eight angles, the twelve-expression sheet, a ten-pose stress test and three lit close-ups, all looked at and all good.
- The validator passes: complete skeleton and shape keys, no unweighted vertices.
- In a plain grey-lit still, with a neutral face, he already looks as if he is thinking something.
