#!/bin/bash
# auditC.sh <X> : CPU only. All checks of section C on master_<X>, compared with master_B (f486-509) and with the previous candidate (f510-720)
cd "{{FOLDER}}/seat01"; X=$1; R="{{FOLDER}}"; M="$R/master/master_$X.blend"; O=${2:-$R/master/master_C_cand_prev.blend}; BL="{{BLENDER}}"
rm -f tests/ac_*.log
B() { "$BL" -b --factory-startup -noaudio --enable-autoexec "$M" "$@"; }
python audit.py "$M" 486 720 > tests/ac_audit.log 2>&1 &
B -P ../seat05/check_master.py 2>&1 | grep "^S5M" > tests/ac_s5.log &
B --python headdepth.py > tests/ac_head.log 2>&1 &
B --python tests/tailgap.py -- 510 720 3 > tests/ac_tail.log 2>&1 &
B --python tests/bill.py -- 650 672 > tests/ac_bill.log 2>&1 &
wait
python birds.py "$M" 486 720 1 > tests/ac_birds.log 2>&1 &
( bash seam.sh "$R/master/master_B.blend" "$M" 486,490,495,500,503,505,507,509,520,538,555 > tests/ac_seamB.log 2>&1; bash seam.sh "$O" "$M" 486,509,515,530,545,555,565,574,575,580,621,660,700,720 > tests/ac_seamO.log 2>&1 ) &
wait
date +%T; echo AUDITC DONE
