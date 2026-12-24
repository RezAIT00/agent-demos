# waits until a finished shot (all graded frames) appears that is not in tmp/slq/done.txt, then runs the check on it
touch tmp/slq/done.txt; declare -A N=([S01P]=108 [S01]=108 [S02]=72 [S03]=66 [S04]=56 [S05]=54 [S07]=74 [S08]=64 [S09]=156 [S10]=96)
while :; do for s in "${!N[@]}"; do grep -qx "$s" tmp/slq/done.txt && continue
 n=$(ls render/graded/$s 2>/dev/null | grep -cE '^[0-9]{4}\.png$'); if [ "$n" -ge "${N[$s]}" ]; then sleep 5; echo "$s" >> tmp/slq/done.txt; python work/SLEEVES/mqa.py ${s}final render/graded/$s > tmp/slq/${s}f.txt 2>&1; echo "READY $s $n"; exit; fi; done; sleep 20; done
