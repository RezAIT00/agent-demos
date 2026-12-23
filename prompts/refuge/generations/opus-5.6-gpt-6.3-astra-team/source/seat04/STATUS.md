# Seat 04 (growth) status
- 13:05 v0 handed over: `out/growth.blend`, collection `GROWTH`: MOSS_main, MOSS_crack, MOSS_orange, MOSS_cable (+ _stalks), BIRCH_hero, BIRCH_hero_sapling, BIRCH_2, BIRCH_bg_00..17.
- Rebuild: `seat04/run.sh build.py` (10 s, no GPU). Test shots: `QUEUE=1 seat04/run.sh shot.py -- 58,108 50 32 cavity tag=x`.
- **Blender 5.2 change:** a geometry nodes modifier input is `md.properties.inputs.Socket_2.value`, not `md["Socket_2"]`. Driver: `rc.drive(md.properties.inputs.Socket_2, "value", "growth")`. The example in refuge_common.drive() fails.
- Moss is bound to hose vertex indices of seat02/out/cavity.blend. If seat 2 changes the vertex count, re-run build.py. If it doesn't match, the moss falls back to rest positions (stays put, does not explode).
- Modelled in code only, no outside files used so far.
- 13:17 v1: bare stretches on hoses, colour/height variation, readable FLEX text, 3 more thin birches, brighter sapling. Checked: no instance pops or vanishes on any frame (cont.py). About 52k instances, 0.02 s evaluation per frame.
- **Re-run build.py after** seat 2 (hoses/cavity), seat 6 (robot pose) or seat 8 (SOIL_heap, ground) change geometry: moss on the robot, roots and tree feet are baked to those surfaces.
- 13:23 `seat04/refresh.sh` rebuilds growth.blend only when seats 2, 6 or 8 have newer files (10 s, no GPU). Seat 1: please run it before each assemble.
- 13:29 v2 candidate out. Hose moss is FINAL (only `refresh.sh` rebuilds if seat 2 changes the hoses). Every birch starts from zero size on its own clock, the sapling's shoots ride up into the crown (nothing vanishes), moss turns partly olive/brown with the years, sapling and roots refined.
- 13:39 **Hose moss LOCKED for the opening** (checked at f54, f86, f108, f600 on the 13:37 master: text clear, uneven height, olive and brown tufts appear only with the years). Built against seat 2's cavity.blend of 13:37; after any newer hose file run `seat04/refresh.sh` once (7 s).
- 13:42 **v2 final**: trees, sapling, moss, roots. Looked at in the real master at f46-108, 206-258, 296-345, 380-385, 430-520, 600. Six consecutive full-size frames at f380: leaves stay coherent, no shimmer. No instance pops or vanishes at any growth frame (cont.py, first.py).
- Checks, all without GPU: `run.sh cont.py` (pops), `run.sh first.py` (first appearance of trees), `run.sh bindcheck.py` (moss sits on the live hoses).
- Outside files used: none. Everything is modelled in code.
- Next: only fixes on request. Before the final assemble run `refresh.sh`.
- 13:45 **v2.1**: sapling shoots and hero trunk share one wind function (`stem_wind`); worst gap f203-340 is 1.5 mm (was 162 mm at f301), see `attach.py`. Leaf flutter and twig swing cut by a third on all birches. Moss identical to the locked opening file, which is kept as `locked/growth_opening.blend`.

## 15:06 NEST_fine (optional extra) - READY, judged better
- `out/nest_fine.blend`, object `NEST_fine`: 1056 woven + 830 loose dry grasses, 143,010 triangles, 7 straw / grey-brown tones. NEST, TUFT, nest.blend, master_C2 untouched.
- Add to a new master with `seat04/nest_fine_add.py`: `import nest_fine_add; nest_fine_add.add(scene)`. It parents to the live NEST_ctrl and joins NEST's three collections; S5_near_lamp and S5_nest are light linking, a plain append would miss them.
- Tested in master_C2 (not saved): same matrix as NEST at f530, 572, 620; looked at f530, 572, 620, 650, 700-702, 716. No strand across birds, bills or tuft seen; strands steady f700-702.
- Hidden to f529, on from f530. The switch is covered by the full wireframe f510-538. Wire pass skips it (`refuge_nowire`).
- Needs beauty f539-720 rendered again. Clearance to birds.blend AND birds2.blend (15:03): nearest 3.6 mm, Bird B claws f576 (vertex distances, every 6th frame f540-720).
- Crops: `nf/compare_620.png`, `nf/compare_716.png` (top = delivered, bottom = with NEST_fine).
