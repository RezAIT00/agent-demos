#!/bin/bash
# sheet.sh cols   make contact sheets for whatever was rendered last (rendered.txt)
cd "{{FOLDER}}"; FF="{{FFMPEG}}"; c=${1:-4}
for s in $(cut -d' ' -f3- seat03/tests/rendered.txt); do IFS=: read n f0 f1 st cam <<< "$s"
  k=$(ls seat03/tests/$n/*.png | wc -l); r=$(( (k + c - 1) / c ))
  "$FF" -y -loglevel error -framerate 24 -i "seat03/tests/$n/%04d.png" -vf "drawtext=fontfile='C\:/Windows/Fonts/arial.ttf':text='%{eif\:$f0+n*$st\:d}':x=6:y=4:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.5,tile=${c}x${r}:padding=3" -frames:v 1 -update 1 seat03/tests/$n.png &
done; wait; ls seat03/tests/*.png
