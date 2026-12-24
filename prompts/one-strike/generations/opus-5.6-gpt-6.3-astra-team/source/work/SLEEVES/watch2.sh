# waits for a finished shot (all graded frames, no temp files, nothing written for 40 s) that is not in tmp/slq/done.txt, then runs the check on it
declare -A N=([S04]=56 [S08]=64)
while :; do for s in "${!N[@]}"; do grep -qx "$s" tmp/slq/done.txt && continue; d=render/graded/$s; [ -d $d ] || continue
 n=$(ls $d | grep -cE '^[0-9]{4}\.png$'); [ "$n" -ge "${N[$s]}" ] || continue
 [ -z "$(find $d -name '*.png.*')" ] && [ -z "$(find $d -name '*.png' -newermt '-40 seconds')" ] || continue
 echo "$s" >> tmp/slq/done.txt; python work/SLEEVES/mqa.py ${s}final $d > tmp/slq/${s}f.txt 2>&1; echo "READY $s $n"; exit; done
 # S05: old frames exist, so wait until f33-54 are all newer than 12:44 (rev 3)
 if ! grep -qx S05 tmp/slq/done.txt; then k=0; for f in $(seq 33 54); do p=render/graded/S05/00$f.png; [ -n "$(find $p -newermt '2026-12-24 12:44:00' 2>/dev/null)" ] && k=$((k+1)); done
  t=$(ls render/graded/S05 | grep -cE '^[0-9]{4}\.png$'); if [ $k -ge 22 ] && [ $t -ge 54 ] && [ -z "$(find render/graded/S05 -name '*.png' -newermt '-40 seconds')" ]; then echo S05 >> tmp/slq/done.txt; python work/SLEEVES/mqa.py S05final render/graded/S05 > tmp/slq/S05f.txt 2>&1; echo "READY S05 $t"; exit; fi; fi
 # S02 rev 2: f17, f30, f68 rendered again
 if ! grep -qx S02r2 tmp/slq/done.txt && [ "$(find render/graded/S02/0017.png render/graded/S02/0030.png render/graded/S02/0068.png -newermt '2026-12-24 12:46:30' ! -newermt '-20 seconds' | wc -l)" = 3 ]; then echo S02r2 >> tmp/slq/done.txt; echo "READY S02r2"; exit; fi
 # S09 with the new cloth: f90-156 all written again after 12:55
 if ! grep -qx S09r2 tmp/slq/done.txt; then k=$(find render/graded/S09 -name '????.png' -newermt '2026-12-24 12:55:00' ! -newermt '-40 seconds' | sed 's/.*\///;s/.png//' | awk '$1+0>=90' | wc -l); if [ $k -ge 67 ]; then echo S09r2 >> tmp/slq/done.txt; python work/SLEEVES/mqa.py S09final render/graded/S09 > tmp/slq/S09f.txt 2>&1; echo "READY S09r2"; exit; fi; fi
 sleep 20; done
