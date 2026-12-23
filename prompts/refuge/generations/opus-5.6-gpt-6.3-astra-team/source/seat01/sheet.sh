#!/bin/bash
# sheet.sh <dir> <out.png> f1 f2 ...  two columns of 960 px
FF="{{FFMPEG}}"
D=$1; O=$2; shift 2; n=$#; L=""; i=0; a=(); for f in "$@"; do a+=(-i "$D/f$(printf %03d $((10#$f))).png"); L="$L|$((i%2*960))_$((i/2*540))"; i=$((i+1)); done
F=""; for ((j=0;j<n;j++)); do F="$F[$j:v]scale=960:540[v$j];"; done; for ((j=0;j<n;j++)); do F="$F[v$j]"; done
"$FF" -v error -y "${a[@]}" -filter_complex "${F}xstack=inputs=$n:layout=${L:1}" -frames:v 1 "$O"
