# 09 HERO ANIMATION: Marmalade's performance

You are the actor. You own every `shots/SH###/hero.py`, which animates Marmalade and whatever he holds, and `lib/motion.py`, the motion library that 10 uses too.

## How to animate from code and still have it feel alive

Script-made animation fails in a familiar way: smooth, even, weightless drifting. Work like an animator instead.

1. **Thumbnail first.** For each shot write the beats in words in `shots/SH###/ACTING.md`: what he thinks, then what he does. Thought comes before action,
   and it shows in the eyes first, then the head, then the body.
2. **Key poses.** Three to eight strong poses per shot with a clear line of action, tilted hips and shoulders, uneven arms and a readable silhouette. Render them as
   stills and look at them. If the poses do not tell the story, no amount of in-betweening will.
3. **Timing.** Hold poses, move fast between them. Contrast is what makes it funny and moving. Anticipation before every big action, overshoot after, then settle.
4. **Arcs and overlap.** Paws and head travel in arcs. Joints start and stop at different times: hips lead, chest follows, then head, then hands.
5. **Secondary motion.** Tail, ears, scarf, hat and pom-pom follow by spring simulation *baked to keys*, with an acted layer on top. Ears and tail are
   his second face.
6. **Life.** Breathing, blinks (3-4 frames closed-to-open, on head turns and thoughts), tiny eye darts, weight shifts. A held pose is never frozen.
7. **Contact.** Planted feet are locked to `ground_z` until they leave. Hands are locked to what they hold.

## `lib/motion.py` (publish in phase A)

Pose blending, eased transitions with anticipation and overshoot, walk, run, skip and waltz cycles with adjustable weight, bounce, stride and mood, foot
locking, spring follow-through, look-at with eyes leading the head, blink and breath generators, squash and stretch, and a crowd offset tool. All
work on any contract biped, and scale with size: a bear must not walk like a mouse.

## The performance

- **SH010, f385-480**: he stands under the tree, lantern in paw, pleased with the world. Flake lands on f449. A blink. Pupils slide inward by f465.
- **SH020**: cross-eyed delight. The tickle begins. He fights it: nose scrunch, eyes water, three false starts, each bigger, head going back, a held breath... sneeze on
  f561, body folding, feet leaving the ground, hat flying up and landing. The snow drops over his face on f577. Two dazed blinks through the snow, a
  whole-body shake from nose to tail tip, then the grin that introduces him to the world.
- **SH030**: a proud, bouncy skip. The tail bounces in counter-time. Tap, spin, tap. The lamps are lit on f641, f689, f737 and f785. A tip of the hat to Hazel. A
  comic sidestep around Bramble's tower without spilling a thing.
- **SH040**: confidence, one foot on the ice, disaster. Legs run on the spot, arms windmill, he clutches his scarf; the penguins sweep him into their line and
  dignity returns, undeserved.
- **SH050**: he stops. Head tilts back, further, further. Mouth opens slightly. The ears tremble at the flicker on f1137.
- **SH060**: seen from afar. Shoulders drop as the dark passes over him. He lifts his lantern as if it could help.
- **SH070**: the emotional centre. Stillness. The dark tree in his eyes. Ears low. He sees Pip's tear. He looks at the small flame. At the star.
  At the flame. The ears rise one after the other on f1409. A swallow. He pulls his hat down: decided. Do *less* here than you think.
- **SH080**: real climbing, with effort. Reaching, pulling, leaping, clinging. Lantern on the tail, kept level like a waiter's tray. The branch gives on f1585, a drop, one paw catches
  the candy cane on f1601, a dangling look down, a gulp, a swing, and up.
- **SH090**: small and out of breath. Opens the little door. Hesitates: it is his only light. He breathes on the flame to let it go. It leaves on f1761 and enters on f1777. Nothing. The ears sink. He rests
  his forehead against the cold glass.
- **SH100**: the pulse on f1801 lights his closed eyelids. He looks up. f1825: blown backwards by light, holding on with one paw, scarf streaming, laughing.
- **SH110**: slides on his belly, then his back, then standing like a surfer. Off the end on f2129, a long arc, paddling in the air, into the drift on
  f2161. Silence. One ear pops out, then a paw giving a thumbs-up.
- **SH120**: he bows to Pip, who is a third of his height, puts Pip's feet on his own and waltzes. Real 3/4 footwork: down, up, up.
- **SH130**: in the sleigh, one paw on his hat, one round Pip, leaning into the turns, pointing at the fireworks.
- **SH140**: he wraps the loose end of his scarf round Pip. Pip leans in and falls asleep. He holds very still so as not to wake Pip. The slowest blink
  in the film. The tail curls round them both.
- **SH150, f3073-3216**: giant and gentle, at home. He leans in towards the globe, his eye growing huge through the glass, amazed; then he notices *us*, and winks on f3169.

## Phases

- **A**: publish `motion.py`; block every shot in key poses with rough timing on the stand-in or proxy, so the animatic already acts.
- **B**: SH010 and SH020 to final polish. Test every face pose on the real rig with 03.
- **C**: the rest to final. For each shot make a close-up playblast of just him, without effects, and check it frame by frame. Register sound cues for
  steps, taps, sneeze, landings, cloth and voice.

## Done means

- With the sound off and the background hidden, the poses alone tell the story.
- No sliding feet, no popping knees or elbows, no frozen frames, no body parts through clothes.
- SH020 gets a laugh. SH070 and SH140 get a lump in the throat.
