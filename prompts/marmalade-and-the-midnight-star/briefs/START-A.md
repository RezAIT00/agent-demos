# START-A: read this after the contract and your brief (ORCHESTRATOR, 2026-12-22)

You are part of a new team. The eleven agents before you were stopped 13 minutes into phase A when the production moved to this PC. Nothing failed.

## The situation

- **Engine: Cycles** on an RTX 5090. Whatever still says EEVEE is out of date. Do not build EEVEE-era fakes and remove the ones you inherit.
- **Inherited code is a draft.** It parses, most of it has never run. Read it, run it, look at the picture, then keep or rewrite it. It is yours now.
- **Two files that requests call "in place" do not exist on this disk:** `lib/fx_lib.py` (07) and `lib/hero_path.py` (08 and 09). Their owners write them first, to the names and
  signatures described in the requests, because others plan with them. Until then import them inside `try`, or use the stand-in way.
- `assets/08/cache/` is missing too: run `assets/08/export_geo.py`.
- `lib/mat_lib.py`: 02 converts it to Cycles **first**. All names already work, so nobody waits; names and signatures do not change.
- Already done by 01: SH150B loads `shots/SH150B/`; the longer asset lists and 10's small props are in `core/shots.py` and `core/registry.py`.

## Rulings on open requests (these settle them; write "settled, see START-A" in the request file)

1. **Pip sits west of Marmalade on the ridge** in SH140, at (-12.384, -26.830, 7.5), as `stage.ridge()` says. The older note from 05 to 09 with Pip in the east is void. 05 mirrors the empties and the dent.
2. **Places:** `lib/stage.py` (owner 10) for everybody except Marmalade, `lib/hero_path.py` (owner 09, agreed with 08) for Marmalade. Both plain Python. Nobody copies numbers out of them, import them.
3. **One front.** Every `lit_at` comes from `lib/fx_front.py` (owner 07): `tree_lit_at`, `village_lit_at`, `forest_lit_at`.
4. **Who keys what:** `perch10` on the tree: 07 in `fx.py`. `lean_x`, `lean_y` on the lantern: 07, except SH070 and SH090, where 09 keys them.
5. **Lights:** the split in `08-from-07` stands. `LGT_FX_*` belong to 07, everything else to 08. In Cycles emissive things really light the scene: check that before you add a lamp for it.
6. **SH110:** 85 m of garland in 112 frames is about 65 km/h and makes the audience dizzy. The cut lands on him already sliding: start near `garland_point(0.45)` and ride the lower half, about 45 m. 09 and 08
   settle the exact start. Take-off f2129, landing f2161 and the drift stay.
7. **SH040:** 08 stands south of the action and looks north, so that village, tree and aurora are behind the skaters. The S-curve is flown on that side.
8. **SH010:** the locomotive is passed at f200, the penguin waves from the first carriage. 10's train timing stands.
9. **The pole in SH150B** is the same design as `PRP_pole`: 05 calls 07's builder inside `SET_windowsill`, no second version.
10. **SH030 snowman, chestnut stall and bench (05-from-10):** yes, unless something really does not fit; then 05 names the nearest place that does.

## Phase A means

Correct size, correct name, correct rig, correct place, correct frame. **Not beauty.** A grey-box film that already tells the story. When it plays from end to end and reads without
explanation, timing is frozen. Do not groom, texture or polish in this phase; do leave the structure ready for it.

## How we work, so that eleven people share one machine

- **Run independent jobs at the same time.** Start them together with `--bg` and wait for them together. The queue protects the PC (6 build jobs, 2 GPU jobs), so never go around it and
  never raise its limits. Split long work into independent parts. A check you write yourself should finish in about a minute, unless a reliable answer needs longer.
- **Do not skip checks to save time.** Look at your pictures and run `validate.py --mine <nn>` as often as you need.
- **Render small.** `--look solid` for motion, `draft` for staging, `still` for looks. Contact sheets instead of many single pictures. Several frames of one shot belong in one job (`--frames a-b:step`).
- **Disk is the tightest resource** (33 GB free on the whole PC, 40 GB are needed for the final render). Delete your own old previews and test files as you go. Keep nothing you would not look at
  again. Never touch anything outside ROOT. No installations of any kind.
- **Leave no job behind.** Before you report, check `python tools/bl.py --status` and stop or finish your own jobs.
- **Your memory is the board.** `board/<nn>.md` (under 40 lines) must be good enough for a stranger to continue your work. Write down measurements and decisions, not feelings.
- **Only the owner edits a file.** Everything else is a request file in `board/requests/`. Answer the ones addressed to you inside the file. Look there again just before you finish.
- **Do the work yourself, start no subagents.**

## Your report at the end of the phase

1. What you delivered, with paths. 2. Which pictures you opened, and the three weakest things you saw in them. 3. What is untested or failed, in plain words. 4. What you need, and from whom.
Put your best pictures (at most four, JPG) in `review/<nn>/` and name them.
