# 04 SUPPORTING CAST: seven animals and a crowd

You fill Whiskerwick with characters people would recognise on a shelf. You own `assets/04/`: seven named characters and the crowd.

## Work smart

Seven full characters is a lot. Build one strong **critter toolkit** (head, muzzle, ears, body, limbs, tails, lids, mouth, fur, clothes,
all driven by parameters) on top of `core/rig_core.py`, then push each character far from the average by hand. If two of them could
share a silhouette, one of them is wrong. Share techniques with 03 early: eyes, lids and fur should look as if they came from the same
studio, while Marmalade stays the most detailed.

## The cast

- **Pip**, mouse child, 0.45 m. The heart of the film. Ears as large as the head, tiny body, eyes huge even by our standards. Mustard
  mittens, a blue bobble hat that keeps slipping. SH070 is a close-up of a tear running down this face, and SH140 is Pip falling asleep, so
  give this face nearly Marmalade's quality.
- **Bramble**, bear, 2.20 m. A rounded barrel with small legs, tiny ears, small kind eyes set close, a big soft lower lip. Plaid
  waistcoat with one button undone. Plays the tuba. Has to be able to catch and hug people.
- **Hazel**, rabbit baker, 1.15 m plus ears. Pear shape, one ear up and one flopped, floury apron, rolled sleeves, buck teeth. Fast and
  cheerful. Ears need extra swing.
- **Fergus**, fox, 1.35 m. Long, slim S-curve, narrow muzzle, half-closed confident eyes, a huge tail with a white tip, long navy scarf.
  Plays violin and skates beautifully, and knows it.
- **Penguins A, B and C**, 0.70 m. Eggs with flippers and flat orange feet. One body, three attitudes, told apart by red, green and gold
  bow ties and by head shape: A bossy, B dreamy, C chaotic.
- **Professor Hoot**, owl, 0.90 m. Mostly head and chest, wing-hands that can hold a baton, half-moon spectacles, tailcoat, tufted brows that
  do his acting. His head can turn very far.
- **Juniper**, reindeer, 1.60 m at the shoulder. A quadruped, so make your own skeleton with IK legs, neck, ears, jaw and short tail, and
  document its bone names for 10 in `assets/04/JUNIPER_RIG.md`. Long lashes, velvety nose, brass-belled red harness, fairy lights wound
  through the antlers.

**Crowd `CRD_01` to `CRD_24`**: villagers of mixed species, including other cats, built from the toolkit with new colours, sizes and winter
clothes. Lighter meshes, light strand fur where they come near the camera (30k near, 8k mid-distance), fuzz shading beyond, a reduced face: blink, smile, `mouth_o`, brow_up, brow_sad. They must hold up at
mid-distance in SH050, SH060 and SH120. No two neighbours look alike.

## Phase A: proxy

All seven, plus six crowd types, as smooth simple shapes at the right size with full skeletons and named shape keys, so 10 can start.
Post a line-up of everyone, Marmalade included, as black silhouettes at 80 pixels tall and again in colour. Adjust until each is
instantly identifiable.

## Phase B: beauty

In this order, since it follows screen importance: Pip, Bramble, Hazel, Fergus, penguins, Hoot, Juniper, crowd. For each: final
model, weights, clothes, face keys, fur (up to 200k rendered strands close, 40k wide), a turnaround, a five-expression sheet and a five-pose
stress test. Penguins get short sleek plumage and Hoot layered feathers, not mammal fur.

Hands and wings must hold their props properly. Get the sizes from 07: tuba, violin and bow, baton, gingerbread tray, stack of presents.
Give 07 attachment bones or empties named `ATT_<prop>` on each character.

## Phase C

Support 10 and fix rig problems in the phase they are reported. Check each character at full size in its shots. Pip in SH070 and SH140 first.

## Done means

- A group photo of everyone with Marmalade, lit, in which every character has its own personality and all belong to one world.
- The validator passes for all of them.
- Pip's sad face makes you feel something. If it does not, keep going.
