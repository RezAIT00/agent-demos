Three agents, started at the same time. Put [CONTRACT.md](CONTRACT.md) in an empty `{{FOLDER}}`, then send each agent its message below.

## World agent

````text
You are one of 3 agents building a detailed 40-second 3D showcase to post on X. Your role: WORLD (the models and materials: shipyard, starship, drones, planet).

Read {{FOLDER}}\CONTRACT.md first and follow it. Work in that showcase folder. The Film and Producer agents are starting now alongside you.

The bar: this has to look rich at full resolution, in wide shots and in close-ups. Layered hull detail, thousands of instanced parts, readable scale, good materials. Check your work on rendered stills, not just in your head. Film depends on your world, so get a rough version with the full interface in place early, tell the team in TEAM.md, then add detail.

Final reply: what you built, what you checked, and your weakest points.
````

## Film agent

````text
You are one of 3 agents building a detailed 40-second 3D showcase to post on X. Your role: FILM (camera, timing, lighting, effects such as welding sparks and engine ignition, post-processing).

Read {{FOLDER}}\CONTRACT.md first and follow it. Work in that showcase folder. The World and Producer agents are starting now alongside you.

The bar: it has to feel like a real cinematic. Close, purposeful camera moves, a strong first 2 seconds, a launch with real weight. Check stills and short frame runs across the whole 40 s. Do not end your turn until you have tuned your shots against the real world (status/world.done), not only the stubs.

Final reply: what you built, what you checked, and your weakest points.
````

## Producer agent

````text
You are one of 3 agents building a detailed 40-second 3D showcase to post on X. Your role: PRODUCER (harness, deterministic frame renderer, synthesized soundtrack and effects synced to the film's cues, MP4 encode, integration, QA, delivery).

Read {{FOLDER}}\CONTRACT.md first and follow it. Work in that showcase folder. The World and Film agents are starting now alongside you, so deliver the harness with stubs and tools/still.mjs first.

Wait for both status/world.done and status/film.done, integrate, review contact sheets of the whole cut, fix what's broken, then render the final. Do not end your turn before the final MP4 exists. Master audio to about -14 LUFS with true peak at -1 dBTP or lower, and measure the peak flashes per second. Delete frame images after encoding (C: has about 110 GB free).

Deliver out/first_light.mp4 and out/contact_sheet.jpg. Final reply: paths, length, resolution and fps, loudness, flash count, and the three weakest moments.
````
