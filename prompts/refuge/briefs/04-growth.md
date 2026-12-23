# Seat 4: moss, seedling, birches

Model: Claude Opus 5.6, xhigh. Sent 12:55 local time.

---

You are SEAT 04 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat04\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat04/STATUS.md`, go on.

YOUR JOB: everything that grows. Hand over `seat04/out/growth.blend`, collection `GROWTH`. All of it is driven by CTRL `growth` (rc.drive on a geometry nodes input), continuous, no popping, fast to evaluate.

1. Moss (`MOSS_*`), seen from 13-25 cm wide in the opening, so it needs close-up quality: a green speck appears in the crack at `rc.IMPACT` at f38, swells tuft by tuft (real little leafy shoots, several instanced variants, bright fresh green against near-black, darker at the base, translucent tips), runs down the hose, by f108 jumps to `HOSE_orange` and puts up thin red-brown spore stalks with capsules, by f192 it has crept along the hoses to the soil heap. It keeps growing slowly to the end but leaves the seat of the nest and the `FLEX EP / CR` text mostly readable. The front of the growth is irregular, following the crack first. The moss sits on the EVALUATED surface of `HOSE_main` / `HOSE_orange` (seat 2 makes them, with shape keys `pull` and `dip`), so it moves with the hose when a mesh point is pulled at f74-104. Reference the hose objects by contract name as `refuge_ext` stand-ins; the master swaps in the real ones. The real hoses arrive at about 13:20 in `seat02/out/cavity.blend`.
2. The seedling at `rc.SEEDLING`: breaks the soil at f200, first two leaves open by f216, a leafy 40 cm sapling at f258. Its leaves are the brightest thing in the frame, lit from behind. It is the same object that becomes the hero birch `BIRCH_hero` during f288-317: trunk about 5-6 cm at the base, 4-5 m tall, thick roots gripping the metal and soil heap (visible at right in the chest shots), white peeling black-scarred bark.
3. `BIRCH_2` starts next to it at (0.95, 0.75, 0), and `BIRCH_bg_*` rise across the background hills and around the robot. Believable trunk taper, branching with thin drooping twigs, bark that goes from reddish-brown thin stems to white with age, leaves modelled as real small geometry with translucency, one tree with yellowing leaves at far left. Compose them for the golden wide at f366-396 (camera about 6 m back, looking +Y, frame about 4.4 m wide): trunks at different depths, framing the robot, sky open around its head, camera corridor and bird lanes clear. Wind: big branches slow, leaves quick, subtle, no shimmer.

Moss on wood and metal elsewhere in the forest phase is welcome if it is cheap (robot shoulder top, collar, ground stones).

TIMES: 13:20 v0 (moss patch growing on stand-in hoses, a simple sapling, rough birches in place). 13:45 v1. 14:05 moss final, since the opening macro f1-108 starts its final render at 14:10. 14:15 trees v2. Test views: f45, f58, f85, f108 for moss; f200, f216, f258 for the seedling; f317, f345, f380 for the forest; f600 for the hero birch's roots. Look at your own renders critically. End your turn when v2 is out with a 5-10 line report: file paths, what works, what is weak.
