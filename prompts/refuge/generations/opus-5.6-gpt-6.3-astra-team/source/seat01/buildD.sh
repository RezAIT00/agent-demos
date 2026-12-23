#!/bin/bash
# buildD.sh [birds file] : master_D = master_C2 with another birds file (default seat03/out/birds2.blend) and nest_fine.blend if it exists. Then all checks. No GPU, no camera rebuild.
cd "{{FOLDER}}/seat01"; T0=$(date +%s); R="{{FOLDER}}"; BL="{{BLENDER}}"
[ -e ../master/LOCKED_D ] && { echo "master_D is LOCKED"; exit 1; }
B=${1:-seat03/out/birds2.blend}; [ -e "../$B" ] || { echo "NO $B"; exit 1; }
X=""; [ -e ../seat04/out/nest_fine.blend ] && X="--extra seat04/out/nest_fine.blend"
ls -la --time-style=+%T "../$B" ../seat04/out/nest_fine.blend 2>/dev/null; FR=486,509,520,538,539,557,563,575,600,621,656,693,694,700,703,712,720; M="$R/master/master_D.blend"
"$BL" -b --factory-startup -noaudio --enable-autoexec --python assemble.py -- --pack --light seat05/out/light_end.blend --birds "$B" $X $DARK --out "$M" > tests/d/assemble.log 2>&1
grep -E "Error|BROKEN|FAILED|last good|lacks|MISSING|TOO EARLY|bad:|light lists|extra file|dark eyes|brought|removed|NOT from|per-frame|S1 saved|took" tests/d/assemble.log | cut -c1-400; echo "built after $(( $(date +%s)-T0 )) s"
O() { "$BL" -b --factory-startup -noaudio --enable-autoexec "$@"; }
O "$M" --python tests/objdiff_full.py -- "$R/seat01/tests/d/od_D.json" $FR > tests/d/od_D.log 2>&1 &
[ -e tests/d/od_C2.json ] || O "$R/master/master_C2.blend" --python tests/objdiff_full.py -- "$R/seat01/tests/d/od_C2.json" $FR > tests/d/od_C2.log 2>&1 &
O "$M" --python tests/graph.py -- "$R/seat01/tests/d/g_D.json" > tests/d/g_D.log 2>&1 &
[ -e tests/d/g_C2.json ] || O "$R/master/master_C2.blend" --python tests/graph.py -- "$R/seat01/tests/d/g_C2.json" > tests/d/g_C2.log 2>&1 &
O "$M" --python tests/partcheck.py -- "$R/seat01/tests/d/p_D.json" 520,563,600,656,703 > tests/d/p_D.log 2>&1 &
O "$R/$B" --python tests/partcheck.py -- "$R/seat01/tests/d/p_src.json" 520,563,600,656,703 > tests/d/p_src.log 2>&1 &
O "$M" -P ../seat05/check_master.py > tests/d/s5.log 2>&1 &
wait; grep "^S5M" tests/d/s5.log | grep -E "WRONG|without haze|broken|RESULT"; grep -l "Traceback" tests/d/*.log
python cmpD.py "$B"; sha256sum "$M" | tee tests/d/master_D.sha; echo "all done after $(( $(date +%s)-T0 )) s, $(date +%T)"
