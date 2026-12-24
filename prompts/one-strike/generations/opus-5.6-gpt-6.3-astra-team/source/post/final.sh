#!/bin/bash
# DELIVERY in one go (CAM). From the project root:  bash post/final.sh        CPU only, 6 threads, about 4.5 min
# Stops if one used frame is not a fresh graded farm frame or the mix does not fit. Writes render/one_strike_MASTER.mp4, render/one_strike_X.mp4, render/thumb/*.png, render/DELIVERY.txt
PY=venv/Scripts/python.exe; export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
rm -f render/DELIVERY.txt; nice -n 5 $PY tools/q.py run --timeout 1500 -- $PY post/edit.py final --nograde 2>&1 | tee tmp/cam/final.log
grep -q "NOT FINAL\|SOUND MISMATCH\|CHECK \|failed\|Traceback" tmp/cam/final.log && { echo "STOP: not delivered, see above"; exit 1; }
[ "$(grep -c 'VERIFY.*878 frames decoded, out of place none.*sound offset 0 samples' tmp/cam/final.log)" = 2 ] || { echo "STOP: verification failed"; exit 1; }
$PY work/CAM/thumbs.py
{ date; grep "^OK\|^VERIFY" tmp/cam/final.log; for f in MASTER X; do sha256sum render/one_strike_$f.mp4; done; ls -l render/one_strike_MASTER.mp4 render/one_strike_X.mp4 | awk '{print $5/1048576 " MB", $NF}'; } | tee render/DELIVERY.txt
