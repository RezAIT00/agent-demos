#!/bin/bash
# bturns.sh : the B stills in four short queue turns, log tests/bt_<n>.log
cd "{{FOLDER}}/seat01"; BL="{{BLENDER}}"; R="{{FOLDER}}"; Q="node {{RENDER_QUEUE}} --name refuge-seat01 --"
P(){ $Q "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_$2.blend" --python preview.py -- "$R/seat01/out/$3" 100 32 $4 blur > tests/bt_$1.log 2>&1; }
rm -f tests/bt_*.log
P 1 B stills_B 109,125,145,164,181
P 2 B stills_B 380,230,258,330,345
$Q "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_B.blend" --python "$R/seat10/render.py" -- --pass wire --frames 293,295,297,299,300,301,302,303 --resolution 1920x1080 --data-dir "$R/seat01/out/wire_B" > tests/bt_3.log 2>&1
P 4 B stills_B 410,440,470,500
P 5 A stills_B108 108
echo BTURNS DONE > tests/bt_done.log
