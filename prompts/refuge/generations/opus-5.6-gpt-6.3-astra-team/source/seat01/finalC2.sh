#!/bin/bash
# stills of the frozen master_C, two short tickets, one after the other
cd "{{FOLDER}}/seat01"; R="{{FOLDER}}"; BL="{{BLENDER}}"; rm -f tests/fc_stills_*.log tests/next_turn.txt
for t in 558,563,621,656 668,690,703,720; do node {{RENDER_QUEUE}} --name refuge-seat01 -- "$BL" -b --factory-startup -noaudio --enable-autoexec "$R/master/master_C.blend" --python preview.py -- "$R/seat01/out/stills_C" 100 16 $t blur > tests/fc_stills_${t%%,*}.log 2>&1; done; echo STILLS C DONE; date +%T
