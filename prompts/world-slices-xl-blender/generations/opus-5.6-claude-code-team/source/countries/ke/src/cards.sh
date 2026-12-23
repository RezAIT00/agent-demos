#!/bin/bash
# the card jobs of CP2, in the order asked for, each one short. every one goes through the queue by itself: cards.sh 1|2a|2b|3|4a..4c|5a..5c   (film camera and film sun everywhere)
cd "{{FOLDER}}"; G="python tools/ws.py gpu --max 400"; M="countries/ke/src/multi.py"; S=countries/ke/stills
f() { for q in "$@"; do echo -n "$q:film=ke:${q#f}:::::1920x1080@${SP:-64} "; done; }
case $1 in
1) for w in old new; do [ $w = old ] && B=ke_cp2_0428 || B=ke; $G -- blender -b countries/ke/$B.blend --python $M -- $S/dustgpu_${w}_ 1920x1080 48 env $(SP=48 f f1272 f1301); done;;
2a) $G -- blender -b countries/ke/ke.blend --python $M -- $S/cp2_ 1920x1080 64 env $(f f1210 f1226 f1231 f1240 f1272 f1301 f1340);;
2b) $G -- blender -b countries/ke/ke.blend --python $M -- $S/cp2_ 1920x1080 64 env @status/agent5/shots_ke_wide.txt;;
4a|4b|4c|5a|5b|5c) c=ke; b=1201; [ ${1:0:1} = 5 ] && c=au && b=1051; i=$(( $(printf "%d" "'${1:1}") - 97 )); a=$((b + 50*i)); $G -- blender -b countries/$c/$c.blend --python countries/ke/src/clip.py -- $c $a $((a+49)) 1 960x540 24 film $b;;
3) python tools/ws.py gpu --exclusive --max 400 -- blender -b countries/ke/ke.blend --python countries/ke/src/times.py -- ke film 1240 1301;;
esac 2>&1 | grep -aE "CLIP|SHOT|TIME|FILM|Error|ws\]" | cut -c1-220
