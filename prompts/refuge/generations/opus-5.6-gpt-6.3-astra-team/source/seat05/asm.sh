#!/bin/bash
# private copy of the full scene for light tests (no render)
B="{{BLENDER}}"
"$B" -b --factory-startup -noaudio --enable-autoexec --python "{{FOLDER}}/seat01/assemble.py" -- --out "{{FOLDER}}/seat05/tests/m/my_master.blend" 2>&1 | grep -E "BROKEN|FAILED|hook|S1 saved|Traceback|Error|MISSING|real |stand-in|copy"
