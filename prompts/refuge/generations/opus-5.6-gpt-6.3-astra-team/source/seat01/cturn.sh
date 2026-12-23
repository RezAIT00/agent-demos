#!/bin/bash
# cturn.sh <X> : stills of master_<X> for section C (one turn), then wire f520 (second turn)
cd "{{FOLDER}}/seat01"; X=$1; BL="{{BLENDER}}"; R="{{FOLDER}}"; Q="node {{RENDER_QUEUE}} --name refuge-seat01 --"
rm -f tests/ct_*.log
$Q "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_$X.blend" --python preview.py -- "$R/seat01/out/stills_$X" 100 16 540,557,560,564,580,621,660,690,696,703,720 blur > tests/ct_1.log 2>&1
$Q "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_$X.blend" --python "$R/seat10/render.py" -- --pass wire --frames 490,500,509,520,538,545 --resolution 1920x1080 --data-dir "$R/seat01/out/wire_$X" > tests/ct_2.log 2>&1
echo CTURN DONE > tests/ct_done.log
