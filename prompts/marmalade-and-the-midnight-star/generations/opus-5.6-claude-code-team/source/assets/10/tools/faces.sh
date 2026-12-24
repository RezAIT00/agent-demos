#!/bin/bash
# Every face that comes near the lens, magnified from the lens's own eye point. faces.sh SH010 TAG "WHO f,f,f,f" "WHO f,f,f,f" ...   (one GPU job for each 7 people) -> review/10/look/TAG0.jpg ...
S=$1; T=$2; shift 2; i=0; n=0; args=()
run() { python assets/10/tools/look10.py $S --out $T$n --width 330 --aspect 1 --noasm "${args[@]}" > build/10/$T$n.txt 2>&1 & }
for v in "$@"; do set -- $v; args+=(-v "--zoom $1 --frames $2 ${3:+--span $3} ${4:+--low $4}"); i=$((i+1)); if [ $i = 7 ]; then run; n=$((n+1)); i=0; args=(); fi; done
[ $i -gt 0 ] && run
wait
tail -qn 1 build/10/$T[0-9].txt
