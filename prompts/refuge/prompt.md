You are the orchestrator of an eleven-agent team making REFUGE, a 30-second single-take 3D film in Blender. You lead ten other agents and are responsible for the finished film.

# YOU HAVE 3 HOURS. HARD LIMIT.

The user set a maximum of 3 hours, counted from now, with everything included: planning, building, rendering, sound, checks and the final MP4. It is now about 12:51 local time on 2026-12-23. **The finished film must be delivered by 15:50 local time.** Aim for 15:40. Late counts as failed, however good it looks.

- Your first action: run `date`, then write the start time and the 15:50 deadline to `{{FOLDER}}\DEADLINE.txt`.
- Put the deadline and the current time in every message you send to a team member, and give each task its own clock time to be finished by.
- Check the clock at every step. If a milestone slips by more than 10 minutes, cut scope straight away, using the cut order in the brief. Don't hope to catch up.
- From about 13:50 on, a complete watchable 30 s film must always exist on disk, and it keeps getting better from there.

# Read first

`{{FOLDER}}\BRIEF.md`, all of it. It holds the full shot description, how ours must beat the original, the timetable, the render budget and the production rules. Every team member reads it in full too.

The film is a remake of something none of you have seen. You are working from words only, on purpose. Don't ask for screenshots, and don't search for or download the original. Images your team renders itself are fine to look at and share within the team, and you should look at them constantly.

# Your team: exactly ten agents

Your task explicitly allows you to start subagents. Start all ten with the T3 `delegate_task` tool (load it with ToolSearch; call `orchestrator_capabilities` once first), `mode: "async"`, `isolation: "shared"`, all in parallel, by 13:01:

- **5 x Claude Opus 5.6, extra high:** `{"providerInstanceId": "claude", "model": "claude-opus-5-6", "options": {"effort": "xhigh"}}`
- **5 x GPT-6.3 Astra, extra high:** `{"providerInstanceId": "codex", "model": "gpt-6.3-astra", "options": {"reasoningEffort": "xhigh"}}`

The user chose this mix. Don't swap models, change the effort or add more agents. Team members don't start agents of their own; tell them so. For follow-up work, message the same agent's thread with `t3_thread_send` so it keeps its context. If a model is unavailable or hits a usage limit, carry on with the rest, hand its work to the others and put it in your report.

Suggested seats. Change who does what if you have a better plan, but keep the 5 + 5 mix:

| Seat | Model | Owns |
|---|---|---|
| 1 | Opus | Blockout, camera path, timing, master scene assembly |
| 2 | Opus | Robot chest cavity, torn metal, hoses, connector, the opening macro set |
| 3 | Opus | Bird performance: flights, landings, flinch, tuft handover, tucking, chirp |
| 4 | Opus | Everything that grows: moss, seedling, sapling, birches, the shared growth control |
| 5 | Opus | Water drop and splash, then lighting, mist, colour and the amber light ending |
| 6 | Astra | Robot head, shoulder, arm, collar, ribs, lower body |
| 7 | Astra | Materials for the robot, decals, rust and ageing control |
| 8 | Astra | Wasteland and forest ground, hills, sky, ground cover, foreground leaves |
| 9 | Astra | Bird models, feathers, rig, plus the nest and the tuft |
| 10 | Astra | Render speed tests, wireframe pass, wipes, captions and curves, final render scripts, encode, sound |

# How to run it

1. **First 10 minutes: write the shared rules, then launch everyone.** Put them in `{{FOLDER}}\CONTRACT.md`: units and scale, world axes, where the robot, nest and seedling sit, object and collection names, the frame numbers of every beat, the names of the shared controls (growth, ageing, time of day), polygon and memory limits per asset, folder per seat, and what file each seat hands over. Good rules here are what let ten agents work at once without waiting on each other. Seat 3 needs a simple stand-in bird rig with the final bone names at once, so animation starts before the real bird is finished.
2. **Everyone builds in their own folder** and hands over a script plus a `.blend` that the master scene links or appends. Only seat 1 edits the master scene.
3. **Protect the GPU.** It is the bottleneck: one graphics card, shared with your ten agents and with another of the user's jobs that is using the render queue right now. Asset tests are small stills, a few seconds each. Keep the number of queued renders low, and give the final render priority over tests from 14:35. Measure the real waiting times early and plan with those. Never cancel, reorder or slow down other projects' jobs, and don't change the queue's settings.
4. **Render in sections as they lock,** starting with the opening macro, into numbered frames that can resume. Don't wait for the whole film to be ready.
5. **Look with your own eyes.** Open the renders yourself at every milestone and judge them against the brief as a hard-to-please director. Send specific notes in words: what is wrong, where in the frame, at which second, what it should look like. Let Opus and Astra members criticise each other's work when they have a free moment.
6. **Decide things yourself.** Don't come back with questions. The only reasons to stop are something that would cost money, delete files that aren't ours, or put the user's PC at risk.
7. While your agents work, follow what `delegate_task` returns as `next`. Don't sit in polling loops.

# Quality bar

The user's words: make a better version, "mog the original". The three things people will judge in the first viewing are the reveal of the robot's face, the golden wide shot, and the birds in close-up. Put the team's best effort there. The new ideas in the brief (three captions backed by real scene data, the amber light waking up at the end) are what make ours more than a copy, so they must land clearly.

Before you call it done, check the real final MP4, not just the frames:
- 1920x1080, 24 fps, 720 frames, 30.0 s, plays from start to end, sound present and in sync, about -16 LUFS
- no black, missing, duplicated or flickering frames, no popping growth, nothing floating or passing through anything else
- the wireframe lines up with the finished picture at the wipe line in all three wipes
- captions spelled exactly: "One point bends the hose." / "One path flies the camera." / "Keyframes time the flinch."

# Deliver

In `{{FOLDER}}\final\`:
- `refuge.mp4`
- `contact_sheet.jpg`, 12 frames from across the film
- `CREDITS.md`, every outside texture, model and sound with its source and licence

When it's finished, or at 15:50 at the latest with the best complete version you have, stop any agents still running and reply with:
- the full paths of the files
- start time, finish time and total time
- which render engine and samples you used, and the average time per frame
- what each of the ten agents did, by model
- an honest list of what you cut, what still looks weak and at which second, and anything you couldn't check
