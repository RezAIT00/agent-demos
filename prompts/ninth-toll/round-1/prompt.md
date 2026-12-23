# NINTH TOLL, pure code edition. Read this fully, then move fast.
46.7 s anime action film, 1920x1080, 24 fps, 1120 frames. **Style: Solo Leveling, with insane impact frames.** Original characters and story. Everything is made in code: no image, video or music models, no downloaded assets, no stock samples, no looking at ../ninth-toll images. Only code and fonts installed on Windows.

**CLOCK (check with `date +%H:%M`): first working version of your whole part by 19:00. Keep improving until the FREEZE at 19:15. At 19:15 your files must work; reply and stop. The director renders at 19:16 whatever is there.** So: rough version of everything first, then polish the weakest thing, again and again. A finished 8/10 beats an unfinished 10/10.

**Story.** When the bell tolls nine, the city dies. The WARDEN, a 5 m iron giant, rings it with every blow. HAKU must end it before the ninth. He takes eight, and strikes the ninth himself.
- HAKU: early 20s, sharp face, messy medium black hair with one white streak in the bangs, glowing cyan eyes, long black high-collared coat with silver buckles, torn hem and dark crimson lining, bandaged forearms, black gloves, long black single-edged greatsword with glowing cyan cracks. Calm, lethal.
- THE WARDEN: jagged black iron plate with molten crimson cracks, horned helm with ONE vertical glowing red slit, thin broken iron ring halo, tattered crimson cape, enormous black iron war hammer. After T4 the helm is split, a burning eye behind it.

**The look.** Solo Leveling anime: crushed blacks (big areas of near-black), ONE dominant hue per shot (cyan-blue or crimson), white-hot highlights, razor rim light, glowing eyes and weapons leaving light trails, aura like fire, extreme low angles and foreshortening, tiny man against a giant, ash and embers everywhere. Confident ink lines. Never flat grey, never evenly lit, never centred and symmetrical unless it is on purpose, never bare background. If a frame looks like a 3D viewport or vector clip-art, fix the lighting, the crop and the pose first.
**Movement.** Anime timing: hold an extreme anticipation, cross the action in 2-4 frames, overshoot, settle. Character acting on twos (`twos(f)`), camera and effects on ones. Whole-body lines of action, weight, twist in spine and hips, no stiff symmetric poses. Something always moves (hair, coat, cape, ash). Camera always has intent: push, whip, tilt, dutch roll.

## Code ({{FOLDER}})
`PY={{FOLDER}}/.venv/Scripts/python.exe`. READ: lib/core.py (renderer, mesh builders), lib/rig.py (skeleton, poses, Track, IK), lib/studio.py (Ctx, CLI in its docstring), lib/timeline.py (shots, hits), and the kit you use (lib/haku.py, warden.py, world.py, fx.py). shots/s08.py is a worked example. ref/ holds pure-code tools from an earlier project (ink/impact library, effects, audio synthesis) you may copy from; anything there that calls image, video or music models is off limits.
- 1 shot = shots/sNN.py with `render(f,ctx)`, FOCUS and DIR for its hits. The kits are stand-ins right now and get better underneath you as their agents publish. Signatures are locked, so code against them now.
- Look at your work constantly: `PY lib/studio.py still s06 10`, `PY lib/studio.py sheet s06`, then Read the image. Half size is quick, use --full only to judge detail.
- **Shared files: never break them.** Kit agents work in lib/<name>_wip.py, test it, then copy it over the real file in one step. Never change signatures, never edit someone else's file, core.py, rig.py, studio.py or timeline.py. If the core has a bug that blocks you, work around it in your file and mention it in your reply.
- Keep it deterministic and quick: at most about 2.5 s per full-quality frame including everything; seeded randomness; no state between frames.
- This PC is shared and short on memory: one render process at a time per agent, no multiprocessing, no `build` command, no GPU, no browsers, no video encodes, no installs, never kill processes you did not start. Do all your work yourself, spawn no agents.
- Flash safety: no more than 3 full-field light/dark flips in any 24 frames, cards held 2 frames, no strobing red. Heavy, not flickering.

Final reply: under 120 words. What works, what is weakest, anything the director must know.
