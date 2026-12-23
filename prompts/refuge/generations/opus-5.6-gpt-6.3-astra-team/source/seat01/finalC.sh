#!/bin/bash
# finalC.sh : after the director's word. Freeze master_C with the newest handoffs, short audit in parallel, then stills in two short tickets.
cd "{{FOLDER}}/seat01"; R="{{FOLDER}}"; BL="{{BLENDER}}"
[ -e ../master/LOCKED_C ] && { echo "master_C is LOCKED"; exit 1; }
rm -f tests/fc_*.log tests/fc_done; date +%T; ls -la --time-style=+%T ../seat03/out/birds.blend ../seat05/out/light.blend; sha256sum ../seat03/out/birds.blend | cut -c1-16
bash run.sh --pack --out "$R/master/master_C.blend" | grep -vE " f380 " | tee tests/fc_build.log
[ -e ../master/master_C.blend ] || { echo "BUILD FAILED"; exit 1; }
B() { "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_C.blend" "$@"; }
Q="node {{RENDER_QUEUE}} --name refuge-seat01 --"
( for t in 580,621,656,660,668 690,696,703,720; do $Q "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_C.blend" --python preview.py -- "$R/seat01/out/stills_C" 100 16 $t blur > tests/fc_stills_${t%%,*}.log 2>&1; done; echo done > tests/fc_done ) &
python audit.py "$R/master/master_C.blend" 486 720 > tests/fc_audit.log 2>&1 &  A=$!
B -P ../seat05/check_master.py 2>&1 | grep "^S5M" > tests/fc_s5.log & A="$A $!"
B --python headdepth.py > tests/fc_head.log 2>&1 & A="$A $!"
B --python tests/tailgap.py -- 510 720 3 > tests/fc_tail.log 2>&1 & A="$A $!"
B --python tests/bill.py -- 650 672 > tests/fc_bill.log 2>&1 & A="$A $!"
wait $A
bash seam.sh "$R/master/master_B.blend" "$R/master/master_C.blend" 486,495,500,505,507,509 > tests/fc_seamB.log 2>&1
bash seam.sh "$R/master/master_C_cand.blend" "$R/master/master_C.blend" 510,530,555,574,580,621,660,690,700,720 > tests/fc_seamC.log 2>&1
python birds.py "$R/master/master_C.blend" 486 720 2 > tests/fc_birds.log 2>&1
echo "== s5"; tail -n 2 tests/fc_s5.log; echo "== seam B/C"; cut -c1-220 tests/fc_seamB.log; echo "== cand/C"; cut -c1-220 tests/fc_seamC.log | head -40; echo "== birds"; cut -c1-400 tests/fc_birds.log
echo "== audit"; tail -n 40 tests/fc_audit.log | cut -c1-260; sha256sum ../master/master_C.blend; date +%T; echo FINALC CHECKS DONE
