#!/bin/bash
# 09. 03's arm test on all my shots at once (about a minute): bash assets/09/tools/arms_all.sh [step] [shots ...]
st=${1:-4}; shift; list=${@:-SH010 SH020 SH030 SH040 SH050 SH060 SH070 SH080 SH090 SH100 SH110 SH120 SH130 SH140 SH150 SH150B}
mkdir -p review/09/wip/arms
for s in $list; do (timeout 170 python tools/bl.py assets/09/tools/arms.py -- $s $st > review/09/wip/arms/$s.txt 2>&1) & done; wait
for s in $list; do grep -h "with an arm\|Error" review/09/wip/arms/$s.txt | sed 's/with an arm more than 8 mm inside the head; worst/|/' | cut -c1-190; done
