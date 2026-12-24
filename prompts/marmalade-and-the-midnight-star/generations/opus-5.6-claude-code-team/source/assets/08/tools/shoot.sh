#!/bin/bash
# bash assets/08/tools/shoot.sh SH010 193-240:4 [look] [scale] [cols] : two jobs side by side, then a contact sheet at review/sheets/08_<shot>_<n>.jpg
S=$1; SPEC=$2; LOOK=${3:-draft}; SC=${4:-50}; COLS=$5
O=renders/stills/08_tmp_$S; rm -rf $O
python - "$SPEC" > build/08_parts_$S <<'P'
import sys
F=[]
for part in sys.argv[1].split(","):
    a,_,st=part.partition(":"); a,_,b=a.partition("-"); F+=range(int(a),int(b or a)+1,int(st or 1))
h=(len(F)+1)//2
print(",".join(map(str,F[:h]))); print(",".join(map(str,F[h:])))
P
i=0
while read -r P; do [ -n "$P" ] && python tools/bl.py --gpu assets/08/tools/shoot.py --blend build/shots/$S.blend -- $P $PWD/$O $LOOK $SC 1 > build/08_log_${S}_$i 2>&1 & i=$((i+1)); done < build/08_parts_$S
wait
grep -h -i "error\|traceback\|failed" build/08_log_${S}_* | head
python tools/sheet.py $O --out 08_$S --count 60 ${COLS:+--cols $COLS} | tail -2
