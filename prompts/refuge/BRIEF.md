# REFUGE: film brief

A 30-second, single-take 3D film made in Blender. A dead rescue robot lies in a wasteland. A water drop lands on it, moss grows, trees grow, a forest arrives, and two small birds build a nest in its open chest. Three times, a vertical wipe turns the picture into its own wireframe and back, to show that all of it is real, editable 3D.

This is a remake of an existing film that you have not seen. I have watched it frame by frame and everything you need is written here. There are no reference images on purpose. Don't ask for screenshots, and don't search for or download the original. If something is unclear, make the choice that gives the better film and write it down.

**The goal is to beat the original.** Side by side, a stranger should pick ours. "How ours must be better" below matters as much as the shot description.

## HARD DEADLINE: 3 HOURS, EVERYTHING INCLUDED

**The user gave this film 3 hours in total, counted from the moment the orchestrator starts. That covers planning, building, rendering, sound, checks and the finished MP4. It is a limit, not a target. A finished film at 2:50 beats a better one at 3:05, which counts as a failure.** The exact clock time is in `DEADLINE.txt` in this folder. Check the clock (`date`) before you start anything that takes more than a few minutes.

| Time since start | What must be true |
|---|---|
| 0:10 | Shared scene rules written, all ten team members working |
| 0:30 | Rough blockout of the whole 30 s with the real camera move and timing. Render speed measured, render engine chosen |
| 1:00 | A complete, ugly but watchable 30 s film exists. From here on there is always something to deliver |
| 1:20 | First full version of every asset is in the master scene. The opening macro section starts its final render if it's ready |
| 1:45 | Everything locked. Final render running, section by section. No new features after this |
| 2:35 | All frames done. Only broken frame ranges get re-rendered |
| 2:50 | Final MP4 with sound, checked and in place |
| 3:00 | Hard stop |

**Render budget:** about 50 to 60 minutes of GPU time for 720 finished frames plus roughly 230 wireframe frames, so around 4 to 5 seconds per frame, everything included. Design the scene for that from the first minute: instancing, low sample counts with denoising, persistent data, and detail only where the camera sees it. Cycles is preferred. If the 0:30 measurement says it won't fit, use EEVEE for some or all sections.

**If time runs short, cut in this order:** background trees and ground cover, tiny props and hidden robot parts, the number of moss and feather strands, extra sound layers, Cycles samples. As a very last resort, render at 1600x900 and scale up, and say so in the report. **Never cut:** the single continuous take, the three wipes with their captions, the robot's face and REFUGE reveal, the golden wide shot, two birds that hold up in close-up, the amber light ending, and sound.

## Fixed specs

- 1920x1080 native render, 24 fps, exactly 30.0 s (720 frames), 16:9. No frame interpolation.
- One continuous camera move. No cuts, no hidden dissolves.
- H.264 MP4, yuv420p, faststart, AAC 48 kHz stereo, about -16 LUFS integrated, true peak below -1.5 dB.
- The first frame must already be a good thumbnail, never black.

## The world

**The robot, "REFUGE".** A humanoid mine-rescue robot, about 2.2 m tall if it could stand. It lies slumped and half buried, its body on a diagonal of about 40 degrees that rises from lower right to upper left. We see it from the side. In the wide shots, in screen terms:

- **Head, upper left of centre, facing right and tilted slightly down, as if looking into its own chest.** It wears a miner's hard hat in chipped off-white enamel with a yellow centre ridge, a round headlamp at the front and a thin loose wire looping over the top. Under the brim is a dark recessed visor band with three round glass lenses in a row, the largest nearest us, with faint cyan-blue glass. An angular off-white cheek guard has an oval louvred vent. The jaw is a separate angular plate. On the back of the head is a round ear drum in a chamfered housing, with two bent thin antennas and a looping cable. The neck is a black ribbed bellows with one thick hose curving down behind it.
- **Shoulder, far left.** A big chamfered armour box in off-white with a wide yellow band. On the band, in heavy black squared stencil capitals: REFUGE, with a small hexagonal arrow emblem to its left. Below it, small and grey: MINE 17. A tiny dark tag reads RESCUE. Below the box is a large round shoulder joint: concentric dark steel rings, bolts around the rim, three radial brackets, a bright hex bolt in the centre.
- **Arm.** From the joint, the upper arm goes down and left into the ground with an exposed hydraulic piston (bright chrome rod) and an elbow drum. It's only visible in the widest framing.
- **Collar and upper chest.** A long, thick slab running up the diagonal, off-white over dark steel, with a dark bolted plate near its top end. Past that plate the metal is torn off: a burst of jagged, rusted, splintered sheet with a few dead wires curling out against the sky.
- **Ribs.** Four off-white armoured rib plates hang along the lower left of the chest, parallel, each a long flat bar with a slot, a clevis pin and stencilled labels R-1, R-2, R-3, R-4. R-2 is the rustiest.
- **Chest cavity, the heart of the film.** The front of the chest is ripped open into a wide bowl about 55 cm across. The back wall is dark steel with streaks of orange rust and a ragged torn upper edge like a mountain skyline, with sky behind it. There are dark, half-readable machine parts deep inside.
- **Hoses.** They sag across the bowl like a hammock, from a yellow connector collar at upper left (hex clamps, black lightning-bolt decal, black rubber gland) down and round to the right:
  - the main hose: dark grey rubber, about 6 cm thick, an orange stripe along it, pale stencilled text FLEX  EP / CR  70 V, and one long crack running down it
  - a thinner scuffed orange hose to its left
  - a black, twisted cable to its right
- **Lower body, right side.** A heap of soil has gathered where the chest meets the pelvis. Two broken curved struts rise to the upper right from it, and a heavy clevis arm with a round eye sits in front. Ridged dark machinery goes into the ground.

**Materials.** Nothing is clean. Chipped enamel shows primer, then steel, then rust. Edges are worn, water streaks run downhill in world space, dirt sits in the crevices. The rust increases through the film, most of it during the forest change.

**The wasteland (0 to 11 s).** Broken dark slate and gravel, low bare hills fading into blue-grey haze, a heavy moving sky in slate blue with soft brighter gaps. Cold, soft, directional light from the upper right.

**The forest (from about 13 s).** The same place, decades later. Young birches with real white, peeling, black-scarred bark. Grass, ferns, broadleaf ground plants, leaf litter, stones still showing through. Warm low sun from behind left, thick bright morning mist, light shafts, one tree with yellowing leaves at far left, out-of-focus leaves close to the lens at lower right.

**The birds.** An invented species, about 15 cm long, like a cross between a blue tit, a bluebird and a jay. Swept-back spiky crest in slate-to-bright blue with pale tips, white brow stripe, black eye stripe, white cheek, slim dark-grey beak, blue wings with fine black barring and one cream wing bar, a long narrow tail, thin pinkish-brown legs. Bird A (left) has a saturated orange breast. Bird B (right) is paler, buff and grey-beige.

**The nest.** A deep cup about 18 cm across, woven from hundreds of real strands: dry grass, thin twigs, a few pale bark strips, some orange-gold fibres, bits of moss. It sits in the lowest part of the hose hammock.

## The shot, second by second

| Time (s) | What we see |
|---|---|
| 0.0 to 1.3 | Extreme macro, almost dark, very shallow focus. At top centre, a wet rusty hex bolt with a water drop swelling, stretching and letting go. The yellow connector is out of focus at lower left. The camera tilts down with the falling drop. |
| 1.3 | The drop hits the main hose right on the crack. A small crown and fine droplets fly out, backlit. The hose shines wet, with beads on it. The hose runs diagonally from top centre to lower right, with FLEX and EP / CR readable. |
| 1.6 to 2.4 | A green speck appears in the crack exactly where the drop landed. Moss swells out of it, tuft by tuft, very bright green against the dark. |
| 2.3 to 4.5 | **Wipe 1.** A vertical line enters from the left, reaches about 45% of the width at 3.3 s, then slides back out left. Left of the line is wireframe. The camera pulls back slowly. Moss runs down the hose, jumps to the orange hose and puts up thin red-brown spore stalks. |
| 4.5 to 8.0 | The pull-back speeds up into a smooth crane move. Ribs, collar, head, shoulder and sky come into view in that order. The reveal of the face and the word REFUGE is the first big moment, fully readable at 7.5 s. |
| 8.0 to 10.8 | Slow drift outward. Clouds race in time-lapse. A seedling pushes out of the soil at the right end of the moss, opens its first two leaves and becomes a leafy sapling about 40 cm tall. Its leaves are the brightest thing in the frame. |
| 10.8 to 12.0 | **Wipe 2** crosses the whole frame from left to right. |
| 12.0 to 13.2 | Full wireframe. In here, the years pass: the sapling becomes a tree, a second one starts beside it, more rise across the hills, the ground gains cover. |
| 13.2 to 15.2 | The line slides back from right to left, resting near the middle for about 0.8 s, and uncovers the forest. First cool and misty, then warmer. |
| 15.2 to 16.5 | The widest and most beautiful frame of the film. The whole robot, arm included, sits in golden mist between birches, with foreground leaves out of focus. |
| 16.5 to 20.2 | The camera pushes in toward the chest. The head leaves the top of the frame. The light goes from golden haze to cool, deep shade inside the chest, with sunlit mist behind the torn edge. The birch at right now has thick roots gripping the metal. The nest is there, empty. |
| 20.2 to 21.2 | **Wipe 3** crosses from left to right. Bird A flies in inside the wireframe, flares, and lands on the near rim of the nest. |
| 21.5 to 24.6 | Caption at lower left with two animation curves (see below). At 22.4 to 23.1 the line slides back out left, and bird A turns from wireframe into full plumage, perched on the left rim. |
| 23.2 to 24.0 | Bird B bursts in from the upper right, large and motion-blurred, brakes with spread wings, and lands on the right rim with its back half turned to us. Bird A flinches: it ducks, sleeks its crest flat, then recovers and raises it. |
| 24.0 to 25.5 | The camera eases closer. Bird B holds a tuft of dry grass, moss and white down in its beak. |
| 25.5 to 26.3 | Beak to beak, the tuft passes from B to A. Both beaks hold it for a moment, then B lets go. |
| 26.3 to 28.2 | A bends down and works the tuft into the rim with two or three tucking pushes. B watches, tilting its head. |
| 28.2 to 30.0 | A straightens up, crest high, and chirps once at about 29.2 s with its beak clearly opening. Then our new ending (next section). |

**Light and colour.** The shadows are close to black with a slight blue tint (#080B0D to #151718), the midtones are desaturated slate (#3D4343 to #6E7471), and the highlights are warm cream, never pure white (#C3BDAA to #CFC6B2). Greens stay natural: moss is the only strong green before the forest. The bird shots have near-black shade, a warm low key light from the upper right, and orange rust glowing softly out of focus.

**The wireframe look.** The background and sky become flat dark navy (about #0E131B). Surfaces become dark translucent slate, with thin pale blue-grey mesh lines, hidden lines removed, and slightly brighter, thicker outlines. Parts that are yellow, orange or mossy keep a faint tint of their colour in the lines. The birds stay clearly blue and orange. The wipe line itself is thin, near white, with a soft narrow glow.

**The caption.** At lower left, starting 4.5% in from the left edge, in clean white Helvetica-style type about 4% of the frame height: "Keyframes time the flinch." Below are two rows: "Wing" in light blue (#8EC5FF) and "Head" in warm orange (#FFB454). Each has a thin curve about a quarter of the frame wide, small diamonds at its keyframes and a glowing dot that runs along it in time with the action. Fade in and out, nothing bouncy.

## How ours must be better

These are the weak points I saw in the original and the ideas it left unused.

1. **Make the claim visible, three times.** The original only captions the birds. Ours gets three matching captions in the same style, one per wipe:
   - Wipe 1: **"One point bends the hose."** One mesh point on the main hose lights up with a small move handle and is pulled a few centimetres. The hose bends with it, and since the hose crosses the wipe line, the finished side bends too, with its moss.
   - Wipe 2: **"One path flies the camera."** During the full wireframe, draw the real camera path still to come: a thin curve with keyframe diamonds, going into the chest. The film then flies exactly that path.
   - Wipe 3: **"Keyframes time the flinch."** as described above.

   All of it must come from the real scene data: the real vertex, the real camera curve, the real wing and head curves. No decorative fakes.
2. **An ending that pays off the name.** The original just stops. In ours, after the chirp at 29.2 s, a small amber work light deep in the chest behind the nest wakes up. It flickers once, then holds a weak, warm glow that rims the birds and the nest. The robot is still doing its job. Bird A gives a tiny flinch, then settles. Keep it quiet and small, no lens flare.
3. **Real wireframe.** Show the actual evaluated mesh of what's in the finished picture, with clean, deliberate topology on the robot and birds. The two sides must line up to the pixel at the wipe line, on every frame, including moving feathers and leaves.
4. **Trees that are trees.** The original's look like shrubs with leaves stuck on. Ours need believable trunk taper, branching, bark that changes with age, translucent leaves lit from behind, and wind that moves big branches slowly and leaves quickly.
5. **Feathers, not fur.** The original's birds look painted and furry up close. Ours need separate layered flight feathers with shafts and barbs that fan and fold properly, overlapping body contour feathers, a crest that moves as individual feathers, wet reflective eyes with a visible iris, and scaled legs whose toes really grip strands of the nest.
6. **Birds that behave like birds.** Fast, snappy head turns with still holds between them, blinks, weight shifts, tail flicks for balance, breathing. The nest dips and springs back when a bird lands. The tuft moves like a soft object with loose fibres. No gliding between poses.
7. **Growth without popping.** Moss, sapling, trees and ground cover all grow continuously from one shared time control. Nothing fades in, scales up from nothing in view or jumps. The wet patch from the drop is still there when the moss starts.
8. **Continuity that rewards a second look.** The same rust patches, dents and labels at every scale. The tree at the end is the seedling from 9 s, in the same spot. A few pieces of the nest are recognisably things from earlier, such as an orange hose fibre or a strip of birch bark.
9. **Stable, clean picture.** No denoiser crawl, flicker, fireflies or shimmering leaves. Real depth of field and motion blur. Mist with depth, not a flat white wash that hides the background.

## Sound

I only have a picture of the original's sound, not an ear on it, so treat this as direction and improve on it.

- 0 to 1.3 s: near silence, low air, the drop letting go. At 1.3 s, a wet hit with a deep, soft low boom under it.
- 1.5 to 10 s: a sparse, slow melody of single soft notes (felt piano or similar) over a warm low bed. Tiny organic creaks as the moss grows. Distant wind.
- 10 to 19 s: the music swells in width and warmth and peaks at the golden wide frame (15 to 17 s). Leaves, wind and first distant birdsong arrive with the forest.
- 19.5 to 21 s: it drops away to intimate, close quiet inside the chest.
- 20.8 to 21.6 s and 23.3 to 24.1 s: wing flutters in stereo, matched to the wing beats. Small claw and straw sounds.
- 22 to 28 s: the melody returns, very sparse. Straw rustle for the tucking.
- 29.2 s: one clear chirp. Then a faint electrical hum and tick as the light wakes, and a soft final note.

Use real recordings with a proper free licence, and list the source and licence of each. No AI-generated audio. Music may be composed by you and played with recorded, freely licensed instrument samples.

## Production rules

- **The user's own rules** are in `{{HOUSE_RULES}}\builder-rules.md`, between START and END. Follow them, with these exceptions for this project: the format is 16:9 (not 4:5), a team builds it instead of one builder, and the 3-hour deadline wins over the number of test rounds and over "Cycles only". Tool paths are in `setup.txt` in the same folder. Everyone uses the same Blender from that file (5.2.3 LTS).
- **Headless only.** Never open a Blender window, and never use the Blender MCP server, which controls the user's own open Blender.
- **Built by us.** Robot, hoses, moss, trees, nest and birds are modelled in code by this team. Poly Haven CC0 textures, skies, rocks and minor ground plants are fine. List what you use.
- **No spending.** No cloud rendering, no paid generators, no Colab. Everything renders on this PC.
- **The PC is shared** (RTX 4070 Ti with 12 GB, about 4.5 GB free when I checked; i7-13700K; 64 GB RAM). Other jobs use it too. Every Blender render and video encode goes through the render queue: `node {{RENDER_QUEUE}} --name refuge-<seat> -- <command>`. Read `SKILL.md` next to that script first. Never touch other projects' jobs.
- **Keep checks quick.** Test renders are small and low-sample, finishing in about a minute where that still gives a reliable answer. Do non-render work in parallel while renders wait their turn.
- **Everything stays in `{{FOLDER}}\`**, at most 60 GB. Don't change or delete anything outside it.
- Scenes are rebuilt by scripts, so any part can be regenerated. Save working `.blend` files too.
