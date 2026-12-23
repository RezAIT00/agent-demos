#!/bin/bash
# run.sh script.py args   (build only)   |  QUEUE=1 run.sh script.py args (through the render queue)
BL="{{BLENDER}}"
cd "{{FOLDER}}/seat04"; S=$1; shift
if [ -n "$QUEUE" ]; then node {{RENDER_QUEUE}} --name refuge-seat04 -- "$BL" -b --factory-startup -noaudio --enable-autoexec --python-exit-code 1 -P $S -- "$@" 2>&1 | grep -v "^Fra:\|Saved:\|^$\|ahead of you" 
else "$BL" -b --factory-startup -noaudio --enable-autoexec --python-exit-code 1 -P $S -- "$@" 2>&1 | grep -v "^$"; fi
