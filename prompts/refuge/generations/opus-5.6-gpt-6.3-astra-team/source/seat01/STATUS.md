# Seat 01 status (14:01)
- **Opening f1-108 frozen, second GO given 13:46:** `master/master_A.blend`, `master/GO_A2.txt`. Do not touch this file while seat 10 renders.
- Working master: `master/master.blend`, rebuilt whenever a handoff is newer.
- `run.sh`: eye positions, camera export, master (about 15 s). `watch.sh <seconds>`: rebuild on every new handoff.
- `freeze.sh B 109 488 "120,181,260,..." 64`: frozen self-contained master, audit of its range, full-size stills through the queue.
- `audit.py <master> f0 f1`: all parts in parallel, under a minute. Pops now count only what the camera can see.
- `tests/objdiff.py`: lists every object, mesh, material and control that differs between two masters.
- Camera f1-108 is final. From f486 focus follows the birds' real eyes; it updates by itself when seat 3 hands over.
- B locked (`GO_B.txt`). C candidate: `master/master_C_cand.blend`, waits for the director's word on the lamp light. Then: `freeze.sh C 486 720`, `cturn.sh C`, `birds.py`, `seam.sh` B against C.
- `birds.py <master> f0 f1`: both birds on every second frame against everything near them. `seam.sh <old> <new> <frames>`: what differs between two masters.

## 14:05
- master_C_cand (birds 13:59:57, light 13:55:39): all 11 beauty stills looked at, clean. Wire f520 still in the queue. Not final.
- Bill of bird A: in the rim twigs f654-657 (max 6 mm), touches at f668. Left as it is, it fits the tucking. f656 and f668 added to the final stills.
- Interim report sent to the director. Waiting for the director's word on the late birds and light files, then `bash finalC.sh` (freeze, short audit, two still tickets). No GO_C, no LOCKED_C before the light is confirmed.

## 14:16
- master_C.blend frozen (built 14:12:05, birds 14:09:02, light 14:10:54), GO_C.txt written, LOCKED_C set, write-protected. sha256 da2c8525ad044d833e8aedaa44a0b00d6fb84324400a392900b4a5023a3eebc9
- Waiting: the director's go to seat 10, and whether light_end.blend (f694-720) becomes master_C2.blend.

## 14:31
- master_C2.blend built 14:28:58 (light_end.blend 14:22:48), f694-720 only, GO_C2.txt written, LOCKED_C2 set, write-protected. sha256 e8cf1bd345bf9d8af7d8bff974a7c5a28daf48b46d7824100160dbc2e1dee832
- master_C.blend untouched, checksum still da2c8525...ebc9. Proof scripts: c2proof.py, tests/graph.py. assemble.py has a new option --light <file>.

## 15:05, bird look round
- `buildD.sh [birds file]`: master_D = master_C2 + birds2.blend + nest_fine.blend, no camera rebuild, all checks, 26 s. `waitD.sh` starts it when seat03/READY_D.txt says FINAL. Compare: `cmpD.py`, parts: `tests/partcheck.py`.
- assemble.py: new options --birds, --extra. The first extra step removed all lamps by mistake (clean-up called as seat 4), found by the driver check and fixed before any delivery.
- Fuzz and NEST_fine carry refuge_nowire = True (hidden in the wire pass), told the director.
- TEST version built 15:04 and clean. Waiting for FINAL (about 15:11), then GO_D.txt.

## 15:08
- master_D.blend built 15:08:14 from birds2 FINAL 15:08:02 + nest_fine 15:02:03, all checks OK, GO_D.txt written, locked. sha256 2519a741f0765a58d15f5e96d8ac1f449e4d86119a9ad9979c91b5355f206bea. No stills made (GPU kept free, director's order).

## 15:10
- master_D rebuilt 15:10:11 with DARK EYES (assemble.py --dark-eyes, buildD.sh with DARK=--dark-eyes), sha256 f8e8369174a989f57fa803e81cb511ad79517ab50fa5b2e484b43aaf9345f605. 15:08:14 version kept as master_D_prev.blend. Locked.
