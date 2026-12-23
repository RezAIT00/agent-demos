# Seat 3: bird performance

Model: Claude Opus 5.6, xhigh. Sent 12:55 local time.

---

You are SEAT 03 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat03\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat03/STATUS.md`, go on.

YOUR JOB: the birds' performance, f489-720, about ten seconds of the film and one of the three things it will be judged on. They must read as real small birds with intent, never as puppets gliding between poses.

Rig: seat 9 delivers a stand-in rig `seat09/out/bird_rig_v0.blend` at about 13:13 with the bone and control names in contract section 7. Until then write the script against those names (make your own box-bird with the same names if you want to test at once). The real birds, nest and tuft arrive as `seat09/out/bird.blend` and `nest.blend`. Your `seat03/animate_birds.py` has `animate(...)` that runs on any file with that rig. `seat03/build.py` loads seat 9's latest files, places both birds, nest and tuft, animates, and saves `seat03/out/birds.blend` with collection `BIRDS`. That file is what the master uses, so you are also the integrator of birds + nest + tuft.

Beats (contract section 4 has the frames): A flies in from the left at f489, about 4-5 wing beats at 14-18 beats per second with a real downstroke/upstroke path, flares with body pitched up, tail fanned, legs reaching forward, touches down f505, absorbs it, folds wings with a shuffle. It looks around in snappy turns (2-3 frames) with holds, blinks, tail flicks. B bursts in from upper right f557, big, brakes hard, lands f570 with its back half turned to us, carrying the tuft in its beak. A flinches f566-582: ducks, crest slams flat, body leans away, small wing flick, then recovers and the crest rises. f612-632 beak to beak: B leans in, both hold the tuft about f618-626, B lets go. A bends down f632-672 and works the tuft into the rim with three uneven pushes, B tilts its head to watch. A straightens f672-680, crest high. One chirp f684-692: body lifts, throat swells, beak clearly opens twice in one syllable. Amber light f694: both notice it, A's tiny flinch, then settles.

Details that sell it: overlapping action, head stabilised in space while the body moves, weight shifts, feet planted by IK on the nest rim, breathing, crest feathers lagging, no two things starting on the same frame, no perfectly still holds. Bird bodies never pass through each other, the nest or the hoses. The tuft moves like a soft object with loose fibres and is pushed into the nest and stays there. Nest (`NEST`, parented to `NEST_ctrl`) dips by CTRL `nest_dip` x 12 mm, feet and birds go with it; if you want other dip timing, put the numbers in your STATUS.md and tell me in your report.

Export `seat03/out/curves.json`: the real per-frame values and key frames of bird A's wing (`fold`/`flap`) and head (head pitch), f486-600, for caption 3.

TIMES: 13:25 v0 with the stand-in rig (all beats in place), 13:45 v1, 14:10 v2 on the real birds. Check motion with cheap flip-book sheets (EEVEE or Cycles at 25% size, every 2nd frame, from `rc.beat_camera` or seat 1's camera at `seat01/out/camera.json` when it exists), and look at them critically. End your turn when v2 is out with a 5-10 line report: file paths, what works, what is weak.
