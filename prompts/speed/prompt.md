# Speed

Make a photorealistic 30-second Blender film for X about a world where the faster something moves, the bigger it gets.

You manage the production team. Take the film from an empty scene through a checked, finished MP4 with synchronized sound. Write the scripts, build the assets, simulate the action, render it, inspect the result and revise it. Keep the project reproducible. If you have a team, divide the work among the six roles below. If you work alone, use the same division to organize the project.

## What the viewer should see

Someone on a third-floor balcony is filming an ordinary street on their phone. They drop a coin. By the time it hits the road it is wider than a car. A moment later there is a perfectly ordinary little coin sitting in a six-meter dent.

Make that enough for someone watching on mute to understand the rule within four seconds. Each subsequent event should let them predict a little more. Just before the ending, give them time to realize what rain would mean.

Play it completely straight. Nobody explains the rule or reacts for the audience. The humor comes from the consequences, especially the small car giving one impatient honk. The only impossible thing in this world is the relationship between speed and size.

## Format and point of view

- Exactly 30.000 seconds, 900 frames at 30 fps, 1080 x 1350 pixels, portrait 4:5.
- One uninterrupted first-person take from the same balcony. No cuts, time ramps, aerial moves, inserts or transitions. End on contact with the lens.
- The first frame is the thumbnail. Open in daylight with the action underway. No black lead-in, titles, subtitles, diagrams, logos, watermark or end card.
- Shoot like a modern phone with a roughly 26-35 mm equivalent lens. Use deep focus, natural color, crisp detail and very little daylight motion blur. Avoid added grain, artificial depth of field, lens flares, dramatic grading and letterboxing.
- Include real location sounds and synchronized effects. No music, voices or narration.

## One physical law

Write one function and use it for the coin, tennis ball, car, pigeon and raindrops. Work in meters and seconds.

    target size in meters = size at rest + 0.5 * speed in meters per second
    uniform scale = current size / size at rest

Use the diameter of the coin (0.024 m), tennis ball (0.067 m) and raindrop (0.003 m), the pigeon's full wingspan (0.65 m) and the length of the car (4.3 m). A car traveling at 11 m/s should settle at 9.8 m long. A drop at 9 m/s should be about 4.5 m across. Apply the scale evenly around the object's center. Preserve its proportions, including all attached parts and surface detail.

Measure the translational speed of the center in world space. Include vertical motion in free flight. On the ground, count travel along the surface and exclude the change in center height caused by shrinking. Wheel rotation, coin spin, wingbeats and camera motion do not count toward speed.

Smooth the speed through two successive first-order filters, each with a 0.10-second time constant. For a time step dt, use k = 1 - exp(-dt / 0.10). Update a by adding k * (speed - a), then b by adding k * (a - b). Use b in the size formula. Initialize both to the speed before the action starts. Use this same response for every subject. It lets the ball clear the glove before it expands and prevents a single-frame size flash at impact.

Use gravity of 9.81 m/s². For fast contacts, simulate at 3,000 steps per second and sample every 100th step for the film. Solve collisions using the current shape and radius at every step. Account for the slope, the coin's tilted rim, tire contact, the ball's compression and the changing clearance under the bird. Never let an expanding object pass through the hand, road, railing, parked cars or buildings.

When an object comes to rest it returns to its ordinary size. The damage stays. Keep every dent, crack and wet patch in the same place for the rest of the shot. Avoid unrelated visible motion that would raise questions about the rule. Keep trees, washing, pedestrians and passing traffic out of the action. Show only a gloved hand and sleeve, with the wrist held still during each release.

## Build the street

Place the phone roughly nine meters above a residential street that slopes downhill away from the viewer. Establish the railing at the lower edge of the picture. Leave enough room beside the phone for the pigeon to perch and a clear flight path to a streetlamp. Plan the coin impact, four ball contacts, car stopping point and two rain impacts on the same street map before detailing anything.

Use four-story plaster and brick houses, irregularly spaced windows, recessed frames, shutters, drainpipes, flower boxes, tiled and slate roofs, dormers, curbs, patched asphalt, road markings, drains and parked cars of different ages. Include a van and recognizable compact cars for scale. Make the nearest surfaces convincing at full resolution. Carry the street into a believable neighborhood with roofs, yards and distant trees. Build enough behind and above the camera to appear in reflections and in the final upward view.

Give the surfaces a history. Vary plaster repairs, worn paint, dirt at joints, sun fading, roof edges and roughness where tires travel. Keep readable brand names, street names and license plates out of frame. Compare the silhouette of the red car with photographs before spending time on its paint.

Set the scene in late afternoon just before a storm. Low, direct sunlight catches the fronts of the houses and the road against dark slate clouds. The growing shadows are essential evidence of changing size. Choose a sun direction that lets the coin's shadow cross the road and the pigeon's shadow climb the facades. Use one consistent sun and environment across the whole scene. Keep texture values plausible in linear light, roughly 0.08-0.14 for dry asphalt, 0.45-0.60 for pale plaster and 0.70 for white paint. Preserve texture in sunlit highlights and shaded feathers.

## Choreograph the take

Times are seconds from the start. Use these as the target beats. Let the exact simulated contacts drive the sound, damage, debris and suspension reactions.

### 0.00-3.85 | The coin

Begin the simulation about 0.13 seconds before frame one. A black softshell glove with a dark navy sleeve has just opened over the railing. The coin is already separated from the fingertips, still close enough to recognize. Follow it down without losing the parked cars that establish its size.

Give the coin a machined rim, worn relief, fine scratches and an uneven metallic sheen. Lock the detail to its surface so the scratches become enormous as it grows. Let the shadow swallow a section of road just before impact.

Aim for the rim to catch at 1.17 seconds and the face to slap down around 1.21 seconds at roughly 5.8 meters across. Break the asphalt into displaced plates with a shallow center, raised edges, radial cracks, little heaps of grit and a short puff of dust. Move the nearby parked cars briefly on their suspension. An alarm starts around 1.45 seconds.

Let the coin ring and wobble around its rim. As its center slows, it shrinks into the middle of the damage. It should settle by 3.05 seconds. Let the alarm die around 3.30. Hold on the tiny metallic glint surrounded by the huge dent long enough for the contrast to register on a phone.

### 3.85-10.06 | The tennis ball

Bring the hand back with a yellow-green tennis ball. Give the viewer a moment to see its ordinary size against the glove. Open the fingers at 4.40 seconds. Check the release from the side as well as through the phone.

Build the curved white seam, slightly worn rubber and patchy felt with a short dense pile and a few longer fibers. As the ball grows, the fibers should become visible along the silhouette without forming a bright halo.

Follow it downhill through four progressively smaller bounces. Aim for contacts at 5.54, 7.015, 8.27 and 9.34 seconds. Make the first expansion unmistakable. At the fast bottom of each arc the ball is enormous. Near the apex it is small again, with some size remaining from forward speed. Show a brief squash at contact, a rebound, then a diminishing roll to rest around 10.06 seconds.

Each bounce leaves a fresh round hollow. Make the hollows appear exactly under the ball on impact. The first crater remains in view whenever the framing permits.

### 8.20-13.10 | The approaching car

Introduce a red car in the distance while the last bounces are still happening. Keep it secondary until the ball clears its path. It comes uphill toward us, almost ten meters long, with its roof near the first-floor windows. Use the parked vehicles to make that scale obvious.

At 11.50 seconds the driver brakes for the damaged road. The important visual contradiction is that the car gets closer and smaller at the same time. Hold the camera steady enough to see it against fixed curbs and windows. Keep the tires planted as the body shrinks. Rotate the wheels according to their changing radius, dip the nose slightly under braking and let the suspension settle. Stop at ordinary compact-car size just short of the coin around 13.00 seconds.

Give the windshield believable dark reflections, a recessed interior, rubber seals, headlights with depth and a matte lower grille. Keep the driver out of sight.

### 13.10-19.90 | The pigeon

Swing the phone to the railing beside us at 13.10 seconds. Find a real-looking pigeon by 13.80, close enough to see it watching the phone with one eye. Let the viewer register the eye, beak, iridescent neck, layered feathers and toes wrapped around the rail before it moves.

The car gives a short offscreen honk at 14.45 seconds. At 14.60 the pigeon pushes off with its feet, opens its wings and accelerates into the street. Follow a fraction late. Within about a second its wings span much of the road. Aim for the strongest broad-wing view around 16.30 seconds, with the moving shadow clearly crossing the houses.

Animate the shoulders, elbows, wrists, primary feathers, tail fan and tucked feet as parts of one bird. Preserve feather detail on the sunlit underside. Check neighboring frames for abrupt changes in the tail or wing tips. Keep the wings clear of railings, flowers, walls and the lamp.

As the bird brakes, it fans its tail, pitches up, extends its feet and shrinks. Land on the lamp around 18.30 seconds at ordinary size. Close the wings, settle the toes and give it one small shake at 18.90. Allow the camera to settle with it.

### 19.90-21.60 | The pause

A cloud blocks the sun. Fade direct light from 19.90 to 21.20 seconds and let the hard shadows disappear across the whole street together. Keep the scene readable in the cool skylight. Let the phone exposure adjust a little late. Introduce distant thunder around 20.90, then leave a distinct hush before the first impact. Give the audience a moment to work out what is coming.

### 21.60-30.00 | Rain

At 21.60 seconds let a single van-sized drop of clear water fall past the buildings. Hold enough of the architecture around it to make its size legible. At 23.30 it bursts on the road. Show a fast spreading sheet, a breaking crown and shrinking fragments. Once the motion dies, all that remains is a tiny wet spot.

A second drop hits the stopped red car's roof at 24.40 seconds. Let the suspension respond to the hit. Keep the roof visible through the splash. Give this hit its own metallic sound.

Start looking up at 24.75 seconds. By 25.90 the dark sky is full of huge falling drops at different depths. Build roughly a hundred staggered paths with a smaller set of carefully choreographed foreground drops. Preserve clear gaps and a few roof edges for scale. Avoid a regular grid, tiny sparkling noise or a wall of identical spheres.

Use a water index of refraction of 1.333. Give the drops slight oscillations, traveling surface ripples and changing silhouettes. Show inverted, distorted views of the actual street inside them. Keep the environment fixed in world space so the refracted roofs bend as the phone turns. Check that the drops read as water in motion instead of floating glass ornaments.

One drop is directly overhead. Let it grow to fill the picture. A crest bends the eaves and roof tiles across its upper surface while the clouds remain visible through the center. End the take exactly as it reaches the lens at 30.00 seconds. No fade or aftermath.

## Camera and sound

Animate the phone as a person trying to keep up. Pick a physical eye position and respect the balcony's limits. Use restrained hand tremor, slight tracking delay, small overshoots and corrections. Let the camera be steadier during the shrinking car and the pause. Use the swing to the pigeon and the tilt into the sky to reveal new information. Keep the horizon, field of view and perspective continuous. Never use a zoom to fake a size change.

Build a stereo soundscape from real, properly licensed recordings. Start with quiet residential air and maintain a consistent sense of height and distance. Keep the glove and nearby wingbeats close, the road impacts below and the thunder far away. Preserve a little ambience even in the hush. Shape each sound to the visible object's changing size and speed.

- Layer the coin's edge strike, deep flat impact, asphalt fracture, suspension rattle, scattered grit and metallic spin-down. Let the ringing grow lighter and more delicate as the coin shrinks.
- Give the four ball hits a rubber attack, low body and short outdoor reflections. Reduce the weight and duration with each bounce. Leave space for the approaching engine.
- Follow the car through acceleration, tire noise, braking, settling and one impatient honk. Place the horn toward the car after the camera turns away.
- Sync individual wing strokes to the animation. Let the sound expand from a nearby flutter to a heavy rush of air, then resolve into a light landing and feather shake.
- Contrast the quiet before the rain with the first broad splash, the sharper roof strike and the rising overhead rush. Stop picture and sound together.

Use the contact records for synchronization. Check each visible strike within one frame. Inspect recordings for speech, unwanted music, clipping and background distractions. Check spectrograms if direct listening is unavailable. Mix to approximately -16 LUFS integrated with true peaks at or below -1.5 dBTP. Measure the encoded file again.

## Production responsibilities

Keep one person responsible for the whole film and final decisions. Give each role the complete brief and access to the same camera, scene scale and timing.

1. **Direction and integration.** Own the common size law, timeline, camera, sun, exposure, assembly, test renders, final rendering and encoding. Judge every second for clarity at phone size.
2. **Street and damage.** Own the street map, architecture, road slope, railing, parked vehicles, lamp, sky and all persistent damage. Publish the exact contact surfaces first so the other work can begin.
3. **Bird and car.** Own the pigeon's anatomy, feathering, rig, launch, flight and landing, plus the moving red car, wheels, braking and suspension.
4. **Hand, coin and ball.** Own the glove, sleeve, releases, coin and ball simulations, dust, chips and parked-car reactions. Publish exact impact locations and times for the street and sound.
5. **Rain.** Own the falling water, refraction, splashes, residual wet spots, overhead field and final lens contact. Check the street and car geometry before freezing the trajectories.
6. **Sound and independent review.** Own the recordings, edit, mix and synchronization. At each review, first watch the assembled sequence muted at 300 pixels wide. Report what is understandable without explanation, where attention goes and which details break the illusion.

## Build a reproducible scene

Run Blender in background mode at low priority using Python scripts. Build the geometry, materials, lighting, camera, rigging, animation and physics in code. Use original work, assets you own or CC0 assets with verified provenance. Keep a record of source, author, URL and license for every imported asset and recording. Keep downloads separate from scripts. Avoid generated stills, prerecorded video backgrounds and generated sound effects.

Establish the shared map, law, event list and camera before building detailed assets. Use one Blender unit per meter, X to the right, Y downhill away from the balcony and Z up. Frame 1 is time zero. Frame f is at (f - 1) / 30 seconds.

Keep one authoritative timeline for camera cues, lighting, sound and action. Bake each moving subject's center, orientation and uniform scale once. Store the sampled motion and a separate list of contacts with event ID, time, position, speed, size and contact type. Have the street, camera and sound read those records. When an impact changes, regenerate everything that depends on it.

Use a separate scene module for each role with stable entry points and unique object names. Start with simple proxies and replace them in place. Parent each moving assembly to a single uniformly scaled root. Keep texture coordinates, displacement and fine detail local to the object so they travel and grow with it. Build detail for the largest on-screen size.

Bake simulations before rendering. Include a few samples before and after the shot for shutter evaluation. Save the assembled scene and verify that a frame rendered alone matches the same frame in sequence. Avoid dependencies on live playback, handlers or the order in which frames are rendered. Keep a versioned copy of the last approved assembly.

## Review before committing to the final render

1. **Block out the whole shot.** Render all 30 seconds with simple geometry, the actual size law, the full camera move and rough sound. Watch at normal speed and muted. Check that the first four seconds explain the rule, the approaching car visibly shrinks and the quiet beat sets up the ending.
2. **Set the visual standard.** Render the strongest moment first. Then make full-resolution tests of the coin impact, the tiny coin in the crater, the close pigeon, the bird at full span and the sky full of water. Compare them with real phone photographs of equivalent materials, streets, cars, birds and water under similar light.
3. **Iterate at least three times.** Open the images at full size. Identify the three strongest giveaways in each round, fix their causes and render the same views again. Compare each result against the last round and the target. Judge every asset through the actual phone camera in the assembled scene.
4. **Check motion between the stills.** Inspect consecutive frames of both releases, the coin rim, all four bounces, tire contact, wing and tail motion, the lamp landing, the cloud transition, splashes and final drop. Look for sliding textures, clipping, floating objects, sudden scale changes, flickering reflections, premature damage and one-frame lighting changes. Check the measured sizes against the shared law.
5. **Watch a complete half-resolution rough with sound.** First watch it muted at phone size, then at full speed with sound. Check the reaction timing, clarity of the silhouettes and the pause before the rain. Review the weakest passages frame by frame. Fix and rerender them before locking the scene.
6. **Freeze and render.** Lock the approved assets, motion, camera, lighting and mix together. Render numbered frames in Blender Cycles with denoising. Test difficult frames for noise and temporal stability before choosing sampling settings. Make the render resumable and validate existing frames before skipping them.

## Finish and deliver

Encode a high-quality master and a smaller X-ready MP4 from the same finished frames and mix. Use H.264, yuv420p, constant 30 fps, AAC stereo at 192 kb/s or better and fast-start metadata. Preserve the full 4:5 image. Make a 4-by-3 contact sheet with twelve representative frames from across the film.

Decode both finished files from beginning to end. Verify resolution, frame rate, duration, audio, frame count and order. Check for black, frozen, missing or duplicated frames, brightness spikes and visible seams between rerendered sections. Recheck the actual encoded opening, pigeon and final water sequence at phone size. Confirm that the mix remains synchronized through the last frame.

Deliver the two MP4s, contact sheet, source scene, scripts and asset credits. Keep any process notes outside the film. Report any remaining visible defects and distinguish checks you actually performed from anything you could not verify.
