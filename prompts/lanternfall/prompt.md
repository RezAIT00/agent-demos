Start every agent at the same time, each with its own message below. Put [CONTRACT.md](CONTRACT.md) in an empty `{{FOLDER}}` first.

## Producer agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: PRODUCER (harness, stubs, still, sheet and turntable tools, the GPU lock, two-pass far/near renderer, integration, QA, final render, encode and delivery). You are also the team's lead for quality.

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

Deliver the harness with stubs for every role, tools/still.mjs, tools/sheet.mjs, tools/turntable.mjs and tools/gpu-lock within your first 20 minutes, and announce them in TEAM.md, because nine agents are waiting on them. Then keep reviewing every still the others post in TEAM.md and send blunt, specific feedback when anything falls below the bar (boxy silhouettes, flat textures, repeated parts, murky frames, video-game look).

Wait for all nine status/*.done files, integrate, review contact sheets of the whole cut at 1-second steps and full-size stills of every beat, send fixes back through TEAM.md, then render the final. Master audio to about −14 LUFS with true peak at −1 dBTP or lower, and measure the peak flashes per second. Delete frame images after encoding.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 4, and more whenever a sub-part can be built in parallel. Suggested split: the render pipeline and capture, the live page, contact sheets and frame QA, audio measurement, and several reviewers who each check one third of the film. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/producer.done, out/space-battle.mp4 and out/contact_sheet.jpg exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Fighters agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: FIGHTERS (src/fighters/: the Warden hero fighter, Hollow fighters, drones, missiles and the instanced swarm).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

The hero fighter is on screen for most of the film, often within a few metres of the camera, so it is the most important model in the film. Meet every number in the contract's detail bars: at least 250 parts, bevelled edges, a framed canopy with a detailed pilot, magnetic-nozzle engines, 16 RCS clusters, opening bay doors, thousands of fasteners, individual varied tiles and real wear. The Hollow fighter must read as a completely different design language (gunmetal, copper, trusses, foil tanks) and never as a box. Deliver a rough version with the full interface early and announce it in TEAM.md, because Film and VFX depend on your anchors; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 6, and more whenever a sub-part can be built in parallel. Suggested split: hull and tiles; cockpit, canopy and pilot; engines, nozzles and RCS; weapons, bay and gear; wear and procedural materials; Hollow fighter; missiles and swarm craft. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/fighters.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Warden capital agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: WARDEN CAPITAL (src/warden/: the 1.4 km carrier and at least 5 frigates of about 300 m).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

White ceramic and cobalt, long and purposeful. The carrier has a spin-gravity ring turning at the 1 g rate, two lit hangar bays with launch rails, cranes and crews, four fusion drives, long radiator wings, point-defence turrets, tracking dishes and thousands of lit windows. Each ship has at least 20,000 instanced detail parts and panel-level variation, so no two hull sections look the same. Deliver a rough version with the full interface early and announce it in TEAM.md; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 5, and more whenever a sub-part can be built in parallel. Suggested split: carrier bow and command section; carrier midsection and spin ring; hangar bays with launch rails, crews and lights; stern, drives and radiators; frigate family with variants; greeble, window and material systems. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/warden.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Hollow capital agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: HOLLOW CAPITAL (src/hollow/: two 2.2 km battleships, the flagship and its sister, plus escorts).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

Gunmetal, burnished and oxidised copper, heavy and industrial: armour slabs on exposed truss spines, a spinal railgun along the keel, at least 12 turret blisters, layered Whipple armour that shows its spaced layers where damaged, an armoured reactor section aft, four radiator wings glowing by temperature, foil-wrapped spherical tanks and crimson and amber running lights. The flagship needs a convincing breakup: it splits into three sections with torn structure, exposed decks, glowing edges and hanging cables. Each ship has at least 20,000 instanced detail parts. Deliver a rough version with the full interface early and announce it in TEAM.md; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 5, and more whenever a sub-part can be built in parallel. Suggested split: bow and spinal railgun; midsection, turrets and armour; reactor, drives and radiator wings; breakup sections and interiors; escorts; greeble and material systems. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/hollow.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Planets agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: PLANETS (src/planets/: the gas giant, its rings and near-camera ice boulder field, the volcanic moon as a globe and as low-altitude terrain with umbrella plumes and lava lakes, the ocean world seen from orbit, and the small moons).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

The worlds must hold up at every altitude: flowing bands and storms on the giant, rings that become real 3D boulders near the camera, ring shadows on the planet and the planet's shadow on the rings. The volcanic moon has crusted lava plates, sulfur frost, black flows, lava lakes glowing by blackbody colour and 300 km plumes falling in ballistic curtains. The ocean world from orbit has purple and crimson continents, turquoise shallows, cloud decks with shadows, a hurricane, sun glint, night-side lightning and a thin blue limb. Never a blurry texture stretched over a sphere. Deliver a rough version with the full interface early and announce it in TEAM.md; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 5, and more whenever a sub-part can be built in parallel. Suggested split: gas giant bands and storms; ring sheet and boulder field; volcanic moon globe; volcanic terrain, lava and plumes; ocean world globe, clouds and hurricane; moons. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/planets.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Atmosphere agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: ATMOSPHERE (src/atmosphere/: physically based sky scattering from sea level to space, volumetric clouds, the thunderstorm and lightning, the ocean surface with foam and spray, the coast, sea stacks and purple forest, the airglow band and aurora).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

The entry, the storm, the wave-top chase and the unbroken ascent depend on you. The ascent passes through the sky's real layers in order: cloud deck, blue to indigo to black, the green airglow band at about 95 km, aurora curtains from 100 to 250 km, then the thin blue limb. Clouds are volumetric with silver linings and god rays, the sea has real waves, foam and spray, and the forest shows individual trees at low altitude. Deliver a rough version with the full interface early and announce it in TEAM.md; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 5, and more whenever a sub-part can be built in parallel. Suggested split: sky scattering; volumetric clouds and storm; ocean, foam and spray; coast, sea stacks and forest; airglow and aurora. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/atmosphere.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Sky agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: SKY (src/sky/: the emission nebula, the starfield, the star itself as disc, flare source and light colour, and the fold distortion).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

Space must be vivid in every frame: a raymarched or layered volumetric nebula in true emission-line colours (magenta hydrogen, teal oxygen) with gold dust lanes, dark pillars with bright ionisation rims, reflection nebulosity and Bok globules, a dense starfield with blackbody star colours and a real brightness distribution, and a star with a physically plausible flare. The fold is a gravitational-lensing effect (an Einstein ring, smearing, blue shift ahead and red shift behind), not a tunnel or rainbow streaks. Deliver a rough version with the full interface early and announce it in TEAM.md; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 3, and more whenever a sub-part can be built in parallel. Suggested split: nebula volume and colour; starfield; the star and its flare; the fold lensing effect. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/sky.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## VFX agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: VFX (src/vfx/: engine plumes, RCS puffs, railgun shots and tracers, lasers, missile trails, explosions in vacuum and in air, debris, frozen venting crystal clouds, entry plasma, damage and burn marks, the lava splash and the ring-ice burst).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

Every effect follows the contract's law: vacuum explosions are a ramped flash and a shell of incandescent debris cooling white to red plus glittering frozen vapour, never a billowing fireball; air explosions are real fireballs with smoke; lasers are invisible except where they cross gas or ice; plumes are wide and faint in vacuum and narrow with shock diamonds in air. Every effect is a pure function of t and its event, and none flashes more than the contract allows. The flagship's reactor failure and crystal cloud is the film's climax and must be spectacular. Deliver a rough version with the full interface early and announce it in TEAM.md; then add detail.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 6, and more whenever a sub-part can be built in parallel. Suggested split: engine plumes and RCS; railguns, tracers and point defence; lasers and burn marks; missiles and trails; vacuum explosions, debris and frozen venting; air fireballs and smoke; entry plasma; the flagship reactor failure. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/vfx.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Film agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: FILM (src/film/: the shot list, the choreography of every ship, missile and shot, the camera, lights and exposure, post-processing, and the event and cue lists).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

It has to feel like a real cinematic: close, purposeful camera moves, a frame 0 that stops people scrolling, motion that obeys the contract's physics, a fleet battle that is dense and readable, and an ascent that is one unbroken shot. Block the whole 48 s with stand-ins first and publish the events and cues early so VFX and Sound can work against them; then tune every shot against the real modules once their .done files exist. Do not end your turn until you have tuned your shots against all the real modules, not only the stubs.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 6, and more whenever a sub-part can be built in parallel. Suggested split: one subagent per beat (rings hook, volcanic moon, entry and storm, the ascent, the fleet battle, the return and loop), a choreography and physics checker, and a post-processing and grading subagent. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/film.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````

## Sound agent

````text
You are one of 10 agents building LANTERNFALL, a detailed 48-second cinematic space battle to post on X. Your role: SOUND (src/sound/: the original score and the sound design, rendered offline from Film's cue list, mastered and measured).

Read {{FOLDER}}\CONTRACT.md first and follow it exactly. Work in that folder. The whole team (Producer, Fighters, Warden capital, Hollow capital, Planets, Atmosphere, Sky, VFX, Film and Sound) is starting now, at the same time as you.

A first attempt by one agent working alone was thrown away because it looked like a cheap video game: boxy ships, flat textured worlds, no detail. This time the bar is a real feature-film space battle that people pause and zoom into.

Follow the contract's pilot's-ears rule and its pleasant-sound rules. The score is an original, hummable, epic hybrid-orchestral theme that holds its breath at the top of the ascent, erupts when the battle appears, peaks at the flagship's breakup and loops seamlessly at 48 s. Work against Film's cues as soon as they exist and re-render when they change. Deliver audio_report material (ebur128, astats, spectrogram, short-term loudness) for the Producer.

Use a lot of subagents. You are expected to spawn your own team of subagents with your native subagent tool (or any delegation tool you have): at least 3, and more whenever a sub-part can be built in parallel. Suggested split: the score and its orchestration; hull-borne and atmospheric sound design; mixing, mastering and the audio report. Give each subagent a precise brief that quotes the contract's bar, keep each one inside its own subfolder of your folder, review what it returns on rendered stills, and integrate it yourself. Also spawn at least one fresh-eyed reviewer subagent to critique your stills harshly against the contract before you finish. List every subagent and what it built in TEAM.md.

Check your work on rendered stills, not just in your head: wide, medium and the 2 m close-up. Do not end your turn until your part truly meets the bar and status/sound.done exists. Quality matters more than speed: take as long as you need.

Final reply: what you built, every subagent you used and what it did, what you checked (with still paths), and your weakest points.
````
