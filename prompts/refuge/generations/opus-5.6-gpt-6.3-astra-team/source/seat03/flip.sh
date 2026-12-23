#!/bin/bash
# flip.sh engine pct cols name:f0:f1:step:cam ...   one queue turn for all sheets
cd "{{FOLDER}}"
BL="{{BLENDER}}"
FF="{{FFMPEG}}"
e=$1; p=$2; c=$3; shift 3; L=seat03/tests/flip_$$.log
node {{RENDER_QUEUE}} --name refuge-seat03 -- "$BL" -b --factory-startup -noaudio "${BLEND:-seat03/out/birds.blend}" --python seat03/preview.py -- $e $p "$@" > $L 2>&1
grep -i "error\|Traceback\|FLIP\|line " $L | head
for s in "$@"; do IFS=: read n f0 f1 st cam <<< "$s"
  k=$(ls seat03/tests/$n/*.png | wc -l); r=$(( (k + c - 1) / c ))
  "$FF" -y -loglevel error -framerate 24 -i "seat03/tests/$n/%04d.png" -vf "drawtext=fontfile='C\:/Windows/Fonts/arial.ttf':text='%{eif\:$f0+n*$st\:d}':x=6:y=4:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.5,tile=${c}x${r}:padding=3" -frames:v 1 -update 1 seat03/tests/$n.png &
done; wait; date
