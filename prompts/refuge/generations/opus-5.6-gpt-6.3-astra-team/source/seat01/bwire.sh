#!/bin/bash
# after the stills: wire frames of the sapling fix with seat 10's own renderer, into my folder
cd "{{FOLDER}}/seat01"; BL="{{BLENDER}}"; R="{{FOLDER}}"
for i in $(seq 1 1500); do grep -q "PREVIEW DONE" tests/bt_1.log && break; sleep 1; done
node {{RENDER_QUEUE}} --name refuge-seat01 -- "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_B.blend" --python "$R/seat10/render.py" -- --pass wire --frames 293,295,297,299,300,301,302,303 --resolution 1920x1080 --data-dir "$R/seat01/out/wire_B" > tests/bt_3.log 2>&1
echo BWIRE DONE > tests/bt_done.log
