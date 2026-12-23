# Seat 2: chest cavity, hoses, macro set

Model: Claude Opus 5.6, xhigh. Sent 12:54 local time.

---

You are SEAT 02 of a ten-agent team making REFUGE, a 30-second single-take 3D film in Blender 5.2.3, headless only. It is about 12:58 local on 2026-12-23. The finished film is due at 15:50 local, hard limit, so speed matters as much as quality. Run `date` often.

Read first, in full: `{{FOLDER}}\BRIEF.md`, `{{FOLDER}}\CONTRACT.md`, `{{FOLDER}}\CHANGES.md`, `{{FOLDER}}\common\refuge_common.py`. The contract holds positions, names, frames, controls, budgets, render-queue rules and the clock. Work only in `{{FOLDER}}\seat02\`. Do the work yourself, start no agents, ask no questions: decide, note it in `seat02/STATUS.md`, go on.

YOUR JOB: the heart of the film. Everything in `CAVITY` (hand over `seat02/out/cavity.blend`): the ripped-open chest bowl with its near lip open to the camera, layered torn sheet metal with real thickness, curled and jagged edges, a back wall with a ragged mountain-skyline edge and open sky above it, dark half-readable machine parts deep inside (actuators, cable looms, ribbed housings, a gear, bolts), the collar slab with its bolted plate and the torn burst with dead wires, the yellow `CONNECTOR` (hex clamps, black lightning-bolt decal, black rubber gland), the broken strut and wet rusty hex bolt `BOLT_drip`, the caged work light `AMBER_lamp`, and the three hoses.

The hoses matter most. The film opens 13-25 cm wide on them and ends 44 cm wide on the nest that sits on them, so they need close-up quality:
- `HOSE_main`: clean quad tube exactly on `rc.HOSE_MAIN`, dense enough to bend smoothly (about 48 around, about 200 along), braided or lightly ribbed rubber surface, an orange stripe along it, pale stencil text `FLEX  EP / CR  70 V` that sits right below the impact point and reads from the camera, and one long crack with real depth and lifted lips running down it from just above `rc.IMPACT` to about 18 cm further. Shape key `pull` (one point near (-0.10, -0.03, 0.69) pulled about 4-5 cm up toward the camera, the hose bending with it smoothly over about 25 cm) driven by CTRL `hose_pull`, and shape key `dip` (hammock middle sinks 12 mm) driven by `nest_dip`. Mark the pulled vertex with a vertex group `PULL_POINT`. Text and stripe must follow both shape keys. The rubber darkens and turns glossy with CTRL `wet` around the impact, spreading down the crack.
- `HOSE_orange` (scuffed) and `CABLE_black` (visibly twisted) with `dip` too.

You own the hose materials; other metal uses the contract's `M_*` names. Seat 7 replaces those by name, so give your placeholders decent colours. Clean deliberate topology: the wireframe pass shows it.

TIMES: 13:20 v0 (right shapes, names, shape keys, drivers). 13:45 v1. 14:05 v2 with the macro view (test at f8, f32, f56, f85) and the chest view (f486, f600) both looking expensive. Seat 4 grows moss on your hoses, so get v0 out quickly and keep the hose centrelines and topology stable after it.

After each handoff look at your renders with your own eyes against the brief and improve the weakest thing. Keep going until v2 is out, then end your turn with a 5-10 line report: file paths, what works, what is weak.
