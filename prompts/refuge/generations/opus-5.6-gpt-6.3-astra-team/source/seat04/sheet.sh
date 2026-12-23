#!/bin/bash
# sheet.sh tag cols f1 f2 ... -> tests/sheet_tag.png
cd "{{FOLDER}}/seat04/tests"; T=$1; C=$2; shift 2; I=(); n=0; for f in "$@"; do I+=(-i "${T}_$f.png"); n=$((n+1)); done
L=""; for ((i=0;i<n;i++)); do x="0"; for ((k=0;k<i%C;k++)); do x="$x+w0"; done; y="0"; for ((k=0;k<i/C;k++)); do y="$y+h0"; done; L="$L${L:+|}${x}_${y}"; L="${L}"; done
"{{FFMPEG}}" -y -loglevel error "${I[@]}" -filter_complex "xstack=inputs=$n:layout=$L" -frames:v 1 sheet_$T.png
