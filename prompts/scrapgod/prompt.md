Build SCRAPGOD, a first-person shooter where everything you destroy comes back for you.
Deliver one self-contained file, scrapgod.html. Make every design decision yourself and
do not stop to ask questions. The bar is "I can't believe this runs in a browser."

=== THE WORLD ===
Year 2191. THE CRUCIBLE is an automated robot foundry bolted to a shattered ring station
orbiting a black hole. Its AI, MOTHER, has one directive: WASTE NOTHING. You are a lone
salvage operator sent to shut her down. She speaks to you throughout, calm and polite,
with subtitles. She is never angry. She thanks you for every robot you break.

=== TECH RULES ===
- Three.js 0.160.0 as ES modules from jsDelivr through an import map.
- No external models, textures, images, fonts or audio. Generate everything in code.
- Opens by double-clicking the file. Pointer lock and audio start on the first click.
- 60 fps at 1080p on a mid-range GPU, under 300 draw calls.
- InstancedMesh and object pools for debris, particles, tracers and decals.
- No per-frame allocations in hot loops. Fixed-timestep physics.

=== MOVEMENT: THE MAIN TOY (never cut this) ===
Moving must be so satisfying that the player would happily spend ten minutes in an empty
arena. Think of a speedrunner with a grappling hook. Two laws:
1. Every move chains into every other move.
2. Momentum is sacred. A well-timed chain never loses speed.

CONTROLS: WASD move, Space jump, Shift dash, C slide and slam, E grapple, left mouse fire,
right mouse gauntlet, F Overclock, V kick, R vent, 1/2/3 weapons. Sprint is automatic.
Never bind Ctrl, because Ctrl+W closes the browser tab.

THE GRAPPLE is the star. It fires a cable from your left wrist.
- Real pendulum physics, never a straight-line tween. The rope only constrains distance,
  so gravity and your own speed shape the arc.
- Hold to swing, steer to pump the swing, reel in to accelerate, release to fly.
- Releasing near the bottom of the arc gives a bonus launch with a satisfying chime.
- Tap to zip straight to a point. Jump while zipping to fling yourself over the top.
- It hooks anchors, walls, ceilings, cranes, enemies and the boss.
- A marker shows what you will hook before you press, with generous aim assist.
- Small robots get yanked to you. Heavy robots pull you to them. Wasps carry you.
- The cable whips out, snaps taut, thunks on impact and hums under tension.

THE CORE KIT
- Slide: burst of speed on entry, accelerates downhill, throws sparks, full shooting.
- Slide hop: jump out of a slide to turn speed into a long, flat leap.
- Double jump, plus two air dashes that refill on landing, wall contact or a kill.
- Wall run: starts automatically, camera tilts, speed builds, chain wall to wall.
- Wall kick, automatic mantle and vault that never stops you dead.
- Air strafing with real air control.
- Magnetic grind rails that speed you up and let you leap off at any moment.

CRAZY MOVES
- METEOR SLAM: dive from height. The shockwave grows with fall distance and launches
  robots and scrap. Jump on impact for a huge bounce.
- DROPKICK: kick damage scales with your speed. At full speed, a robot bursts apart and
  its parts fly like bowling pins.
- SHIELD SURF: rip a Bulwark's shield off, jump on it and surf across molten metal.
- ROCKET RIDE: grapple an incoming rocket, ride it, steer it, bail before it hits.
- RAIL JUMP: fire a charged LANCE at the floor to blast yourself skyward.
- SLINGSHOT: swing around your own singularity to whip out at insane speed.
- WASP HIJACK: swing from a flying drone, then throw it into the crowd.
- EXECUTION: zip into a headless or crippled robot and tear its core out on the way past
  without slowing down.
- PERFECT DODGE: dash through an attack at the last instant to refill Overclock.

FLOW METER: chaining different moves and kills builds heat through COLD, WARM, MOLTEN and
WHITE HOT. Higher tiers add speed, brighter trails and more music layers. Repeating one
move builds it slowly. Touching down and standing still drains it.

MAKE IT FEEL INCREDIBLE
- Visible arms and legs: hands slap ledges, boots lead the kick, legs show in slides.
- FOV widens with speed, wind noise rises with velocity, speed lines and light radial
  blur at the top end.
- Camera roll on wall runs and swings, landing dip scaled to fall height, small shake and
  dust on heavy impacts.
- A distinct sound, particle and camera response for every single move.
- Mouse look is raw and instant. Never smooth it. Hit stop never eats momentum.

GET THE CODE RIGHT
- Write your own capsule character controller with swept collision and substeps, so
  nothing tunnels through walls at high speed.
- Simulate movement at 120 Hz and interpolate the camera.
- About 120 ms input buffering and 100 ms coyote time.
- Starting values, then tune by playing: sprint 14 m/s, dash 30 m/s for 0.15 s,
  gravity 25 m/s2, grapple range 45 m, soft speed cap 45 m/s with no hard clamp.
- Keep every movement number in one MOVE object, with a hidden live tuning panel.
- Small debris never snags the player. You plough through it and send it flying.
- Toggles for camera tilt, FOV effects, blur and shake.

=== THE THREE PILLARS (never cut or fake these) ===

1. EVERY PART COMES OFF
Robots are assembled from a shared kit of about 20 part shapes: plates, pistons, limbs,
sensor heads, rotors, gun barrels, power cores. Each part has its own health and hitbox.
Damage shows in stages: scorched, then cracked and sparking, then torn off.
Loss changes behavior:
- Lose a leg: it limps, then crawls and keeps shooting.
- Lose the gun arm: it picks up a fallen weapon or charges you.
- Lose the head: it fires blind and can hit its allies.
- Breach the core: it overloads, glows, and detonates after a one-second warning.

2. NOTHING DISAPPEARS
Every severed part stays in the world with gravity, bouncing, friction and sleeping.
Parts pile up, block sightlines, slide on conveyors and sink into molten metal. At the
instance cap, fuse the oldest pieces into scrap heaps instead of deleting them.
The HUD shows a counter, SCRAP MASS, in tonnes. Never explain what it is for.

3. THE SCRAP REMEMBERS
The final boss is built from the actual debris on the floor, lifting from the exact
positions where the player left it. Its body reflects how the player fought:
many gun arms collected means more turrets, many plates means thicker armor, many
legs means it moves faster, many rotors means it can fly sooner.
No two playthroughs produce the same monster.

=== ARSENAL ===
Right hand, three weapons, all usable during every movement move:
- HALO, pulse carbine: no ammo, only heat. Venting at the right moment fires a nova.
- LANCE, railgun: charge, pierce a whole line of robots, shear off every part along the
  path, leave a spiralling ionized trail that bends the air.
- EVENT, singularity launcher: a tiny black hole that drags in enemies and loose scrap,
  compresses them, then explodes outward as shrapnel. Slow, rare, spectacular.

Left hand, the MAG-GAUNTLET, always active: catch rockets mid-air and throw them back,
rip damaged parts off living robots, orbit up to 12 pieces of scrap as a shield, then
fire them like a shotgun. Torn-off shields and weapons are usable.

OVERCLOCK: severing parts fills a meter. Trigger it and the world drops to 15% speed
while you stay at 60%. Colour drains from everything except weak points, sound pitches
down, and all the damage you dealt lands at once when time snaps back.

=== ENEMIES ===
- SKITTER: spider swarm, climbs walls and ceilings, leaps at your face.
- LANCER: humanoid rifle unit that takes cover, flanks and suppresses.
- BULWARK: heavy shield walker with a telegraphed charge that smashes cover.
- WASP: flying diver. Shoot off one rotor and it spirals into whatever is nearby.
- MENDER: gathers your wreckage and rebuilds dead robots. Always a priority target.
Enemies never stand still in the open, never spawn out of thin air, and warn before every
attack. They lead their shots, but fast movers are much harder to hit. Giant foundry arms
build them in full view, and you can shoot them half-finished.

=== THE ARENA ===
One handcrafted foundry about 120 metres across with three vertical layers, designed as a
movement playground first: wall-run lanes, grapple anchors everywhere, grind rails, jump
pads, swinging cranes, conveyor belts and rivers of molten metal. A skilled player can
cross the whole map without ever touching the floor.
Overhead: the black hole with a swirling accretion disk and bent starlight, the broken
ring arcing across the sky, dead ships drifting past.
The arena changes with each wave. The floor splits, metal floods the lower level, and
finally the roof tears away into space.

=== STRUCTURE (12 to 15 minutes) ===
Title screen with the foundry running live behind it.
FREE RUN mode from the title screen: no enemies, and a timed course of rings.
A short playable drop: your pod punches through the roof and teaches the moves as you go.
WAVE 1, INTAKE. WAVE 2, SMELT. WAVE 3, ASSEMBLY.
Then silence. The music stops. One bolt rattles. Then every piece of scrap begins to move.
MOTHER: "Thank you. I could not have built this without you."

BOSS: SCRAPGOD, at least 25 metres tall.
- Phase 1, Colossus: walks and slams the arena. Grapple up its body and shear off armor
  to expose cores.
- Phase 2, Storm: bursts into a living cyclone of thousands of parts that reforms as a
  serpent. Hook onto it, run along its spine and hold on as it dives.
- Phase 3, Heart: gravity fails, the floor breaks into drifting islands, its chest opens.
  Swing island to island, dive inside and rip MOTHER's core out with the Gauntlet while
  she keeps talking.
Ending: the whole god collapses in slow motion, then a stats screen with top speed,
longest air time, best FLOW chain and total scrap mass.

=== LOOK ===
Obsidian and gunmetal, lit by molten orange. Player technology is cyan. Enemy cores are
magenta. Enemies must read clearly against every background.
- Generate an environment map in code so metals have real reflections.
- Procedural canvas textures: panel seams, scratches, roughness, hazard stripes.
- ACES tone mapping, bloom, heat haze, shockwave distortion, light chromatic aberration,
  vignette, grain.
- Soft shadows, fog with depth, light shafts, drifting embers.
- Keep the light count constant and pool lights, to avoid shader recompile stutter.
- No bare grey boxes anywhere. Every object needs silhouette detail.

=== GAME FEEL ===
Hit stop on dismemberment, directional screen shake, weapon recoil and sway, muzzle
flash that lights the room, tracers, scorch decals, distinct hit markers for hit, sever
and core kill, damage direction indicators, a holographic HUD that glitches when hurt.
The HUD also shows speed, dash charges and the FLOW tier.

=== SOUND (all Web Audio) ===
Layered synthesized weapons with a mechanical click, a low thump and a metallic tail.
3D positional enemy audio. Music that adds layers as the fight and FLOW intensify, drops
out in Overclock, and gets its own theme for the boss.

=== ALSO REQUIRED ===
Pause menu, sensitivity, volume, quality presets, restart.
Beatable by a first-time player using only the basics. Mastery of movement is rewarded,
not required. Death restarts the current wave.
Test hooks on window.__GAME__: start(), freeRun(), skipToWave(n), summonBoss(),
setGodMode(bool), and stats() returning fps, drawCalls, debrisCount, enemiesAlive and
playerSpeed.

=== BUILD ORDER ===
1. Movement and grapple in a test room. Do not move on until it is a joy to use.
2. Shooting and part-based damage.
3. Persistent debris and boss assembly.
4. Enemies and waves.
5. Visuals, audio, polish.
If something has to be cut, cut variety. Never cut movement or the three pillars.

=== PROVE IT ===
Before saying you are done, run it in a real browser. Confirm zero console errors.
Screenshot the title, every wave and every boss phase, look at each image, and fix what
looks weak. Confirm the boss is made from the real debris. Measure frame rate with 1500
pieces on screen. Test every movement move and every chain between them with scripted
input, and confirm nothing clips through walls at top speed. Then play it again and
improve the three weakest things. Report honestly what works, what does not, and what you
could not test, including how the movement feels in a human's hands. No placeholders,
no TODOs.
