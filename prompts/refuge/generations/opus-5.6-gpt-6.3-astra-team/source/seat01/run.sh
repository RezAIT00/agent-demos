#!/bin/bash
# rebuild: eye positions (if the birds changed), camera exports, master
cd "{{FOLDER}}/seat01"; BL="{{BLENDER}}"
if [ ../seat03/out/birds.blend -nt out/eyes.json ]; then "$BL" -b --factory-startup -noaudio --enable-autoexec ../seat03/out/birds.blend --python eyes.py 2>&1 | grep -E "^EYES|Error"; fi
if [ out/eyes.json -nt out/camera.json ] || [ camera.py -nt out/camera.json ]; then "$BL" -b --factory-startup -noaudio --python camera.py 2>&1 | grep -E "^S1|Error"; fi
"$BL" -b --factory-startup -noaudio --enable-autoexec --python assemble.py -- "$@" > tests/assemble.log 2>&1; grep -E "^S1|Error|^0[0-9] |f380 |images" tests/assemble.log; date
