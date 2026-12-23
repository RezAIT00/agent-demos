# Seat 03 - bird performance and integration (birds + nest + tuft)

15:08 FINAL out/birds2.blend, the bird look round. Built by build2.py from seat 9's FINAL bird2.blend of 15:06:59, with the locked animation of 14:09:02 (poses f486-720 difference 0, 262 curves all there). birds.blend and curves.json untouched. 860,959 triangles, 0.004 s per frame. Bills, feet, collisions same as before, eyes fully covered at all 13 blinks. Handoff READY_D.txt, picture tests/sk_n.png (CPU sketch, not a render). Fallback not used: tests/b2/v2rc.blend.
14:10 **GO, birds locked: v3.2, `seat03/out/birds.blend` of 14:09:02** (`READY_C.txt`). Director's fix: B's far wing lies on the back.
- Cause: the wings hang on the chest bone, and the chest turns up to 14 degrees with the head, which swung the far wing off the body. Now a counter turn (9 degrees inward + 0.72 x chest turn) and 1.5 mm closer in, resting fold 0.94 like the near wing. It closes f575-581. Its flicks stay small (fold not below 0.905).
- Measured on the mesh, B f600-720: rear half of the far wing stands off 2.1-3.4 mm (before 4-14, near wing 3-7, 10.7 in one small flick at f678), 0 % under the skin. Its tip crosses some feathers at the tail base, about as many as the near wing's tip does; not visible in the renders. A raised tip avoids that but opens the gap again.
- A's far wing had the same fault (up to 18 mm at f655, up to 19 % under the skin at f690) and has the same fix from f511.
- Sheet in Cycles: `B_far_wing.png` (f580, 590, 621, 650, 690, 720). `fartail.py` measures wing against tail and body.

14:01 **GO, birds locked: v3.1, `seat03/out/birds.blend` of 13:59:57** (`READY_C.txt`). 597,894 triangles, 0.002 s per frame.
- New since 13:53: from f510 on the wing nearer to the lens rests at fold 0.94, so it lies whole on the flank (before, up to 21 % of B's wing sat under the skin and only a thin blade showed). `curves.json` written from the same build.
- f486-509 is identical to `master_B.blend` of 13:54:30 (`samebirds.py`, 415 mesh-frames, difference 0.00000 mm).
- Seen in Cycles in the master at f505, 535, 561, 573, 600, 622, 650, 688, 712, 50 % size: `tests/m_*.png` (f505 is in `tests/m_v3/`, same pose).
- Known and accepted: thin moss stalks brush A's tail (f505, 637-673, 697). A blinks at f710-712, so a still of f712 shows its eye closed. In the slow heave A's beak and breast press into the nest rim (f655-657), intended.
- Tests from now on only in `tests/var/`, never in `out/`.

13:53 **v3 out: `seat03/out/birds.blend`, on seat 9's approved bird (13:52:41)**, 597,894 triangles, evaluation 0.003 s per frame. `curves.json` rewritten with A's new looks.
- **Turn for the plane of focus:** only B moved, 25 degrees round the rim toward the lens and 18 degrees more with its back to us. A stays: turned with B, its tail goes 33 mm into the frozen main hose. Eye depth gap 51-55 mm at rest, 65-73 mm in the pushes (was about 90). B's nearest distance to the lens 12.0 cm (f557.5).
- **Focus (seat 1):** the f-stop table is in `tests/eyes/fstop.py`. With the focus following the birds after f514 the lens stays at f/3.2 to f/5.9.
- **What looked mechanical in v1 and what changed:** A looked about every 8.5 frames, now the looks have uneven lengths (double take f513/517, long stare to f525, short glance f528, long nest look f533-543). The hand-over was mirrored, now B offers first and A answers three frames later, tugs small then strong, and rocks back with a tail flick. The three pushes were alike, now a light double dab (f640/643), a slow heave with the whole body (f650-657) and a fast trembling tuck (f664-668). Both birds noticed the lamp at once, now A at f698 and B at f702.
- **Secondary motion:** six crest feather pairs lag and settle one by one, tail flicks after head turns, a feather ruffle with a shake at f599-606 (feathers near the eye stay flat, so the eye is never covered).
- **Nest:** twigs that no film camera ever sees are removed, only as many as the 600k limit needs. The build compares all remaining points with the original and keeps the full nest if anything moved.

## Decisions v3 (these replace the older numbers below)
- B's feet at (0.081, -0.021, 0.702), yaw 110 deg. Beak-to-beak point (0.026, -0.044, 0.761). A and the tuft's place in the rim are unchanged.

13:35 **v2.2 out: rebuilt on seat 9's released bird (v1.9)**, 569k triangles, director's round 2 in. Seen in Cycles in the master at f561, 573, 688, 703, 720 (`seat03/tests/m_*.png`, with the previous bird mesh, same animation).
- For seat 5: at f559-562 B is close to the lens and nearly black in Cycles, so the spread wings hardly show. A soft fill on its back for f557-566 would bring them out. At f703-720 the lamp glass looks flat yellow, not glowing.

13:30 **v2.1 out: director's notes round 2 are in** (same file, `seat03/out/birds.blend`):
- f559-562: B brakes with wings spread wide and its back tilted to the lens, upper side of the wings visible. No more wings straight up.
- f570-574: B lands wings up and folds at once, wings closed at f573. Measured on the mesh: f569-575 at most 0.8 % of a wing is below the skin (f570), 0 % at f573.
- f684-692: A chirps with cheek, eye and open beak turned into seat 5's KEY_chest. f698-706 both look at the lamp with their beaks still visible; f707-720 A's face stays in the warm key.
- Gap lamp to birds f689-720: 0.078 to 0.117 of the picture width to A, 0.043 to 0.058 to B.

13:25 v2 out in `seat03/out/birds.blend` (collection BIRDS): **real birds, real nest, real tuft from seat 9**, 535k triangles, all beats f489-720. The 13:23 master already uses it. `seat03/out/curves.json` is real data for caption 3 (`wing.value`, `head.value`, `keys`).
13:14 v1 out (stand-in birds, director's notes round 1 in).

**When seat 9 releases a newer `bird.blend` or `nest.blend`:** run `bash seat03/refresh.sh`. It rebuilds `birds.blend` only when something is newer, runs the collision checks and prints the result (about 20 s, no GPU, no queue). Seat 1: safe to run before every assemble. Tested on seat 9's staged 13:28 bird: works, same clean numbers.

## Changes v1 -> v2
- Wings fold without going through the body: the lowest safe wing angle per fold is measured on the real mesh.
- B lands with its tail higher, so it no longer brushes the nest.
- Tuft ends draped in the near rim: moss and white down stay visible to f720.

## Decisions
- Bird A's feet are at (-0.056, -0.067, 0.702), 3.3 cm round the rim from the contract point, facing yaw +8 deg. At the contract point its tail goes through the main hose. Bird B is on the contract point (2 mm further out), yaw 128 deg, its back more to us.
- Beak-to-beak point (0.024, -0.031, 0.761). Tuft ends in the near rim at (0.008, -0.084, 0.703).
- **Dip timing is the contract's, unchanged.** Birds and TUFT are parented to NEST_ctrl, so they ride `nest_dip`. I only add a small rock (max about 3 deg) on NEST_ctrl's rotation for landings and pushes.
- Birds and tuft are hidden (render + viewport) before f487 (A) and f556 (B, TUFT).
- Keys are baked: every 1/4 frame in flight, every 1/2 frame elsewhere, linear. Motion blur sees real wing arcs.

## Checked (no render)
- A-B never touch. A-nest only where the beak goes into the rim (f653, f667, intended). B-nest none.
- Main hose: A's tail (f505, f507) and left wing (f509) come within the check's 4 mm safety margin (2.2 mm into it at most), no real contact.
- Seat 4's moss (`moss.py`): only the thin stalks on the hose brush A's wing (f500-511) and tail (f505, f662-686, f716).
- Planted feet stay put, they move only in steps.

## Tools
`bc.sh [step]` build + collisions + motion numbers. `moss.py` birds against moss. `sk.sh` fast CPU pose sketches. `flip.sh` flip-book sheets, one queue turn. `mshots.py` stills from the master with my newest BIRDS put in (memory only), one queue turn. `depth.py` head depth and lens distance.

## Outside files
None.
