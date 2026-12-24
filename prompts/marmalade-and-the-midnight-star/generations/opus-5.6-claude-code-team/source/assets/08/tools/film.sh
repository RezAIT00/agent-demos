#!/bin/bash
# bash assets/08/tools/film.sh NAME "SH020:481,540;..." "SH100:1825;..." : one GPU job per argument side by side, then review/sheets/08_NAME.jpg. LOOK, SC, COLS from the environment
N=$1; shift; O=renders/stills/08_tmp_$N; rm -rf $O build/08_log_${N}_*; i=0
for P in "$@"; do python tools/bl.py --gpu assets/08/tools/film.py -- "$P" $PWD/$O ${LOOK:-draft} ${SC:-40} > build/08_log_${N}_$i 2>&1 & i=$((i+1)); done
wait
grep -h -i "error\|FAILED" build/08_log_${N}_* | sort | uniq -c | head
python tools/sheet.py $O --out 08_$N --count 90 --cols ${COLS:-6} | tail -1
