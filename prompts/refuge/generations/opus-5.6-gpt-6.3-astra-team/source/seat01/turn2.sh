#!/bin/bash
# one queue turn: check stills of the current master, then the encode of the 30% film
cd "{{FOLDER}}/seat01"
"{{BLENDER}}" -b --factory-startup -noaudio --enable-autoexec ../master/master.blend --python preview.py -- "{{FOLDER}}/seat01/tests/check2" 50 24 1,37,140,152,164,181,380,470,600,690 > tests/check2.log 2>&1
"{{FFMPEG}}" -v error -y -framerate 6 -i tests/then_block_frames/b_%04d.png -vf "fps=24,format=yuv420p" -c:v libx264 -crf 18 -threads 8 out/blockout_v0.mp4
echo TURN2 DONE
