#!/bin/bash
cd "{{FOLDER}}/seat01"; R="{{FOLDER}}"; rm -f tests/c2_still.log tests/next_turn.txt
node {{RENDER_QUEUE}} --name refuge-seat01 -- "{{BLENDER}}" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_C2.blend" --python preview.py -- "$R/seat01/out/stills_C2" 100 16 693,694,720 blur > tests/c2_still.log 2>&1; date +%T
