#!/bin/bash
# contract check of the published .blend files without touching final/: bash director/dry.sh eye seawall ...
R="{{FOLDER}}"
for w in "$@"; do FREEZE_DIR="$R/director/work/dry" "{{BLENDER}}" -b --factory-startup --threads 4 --python "$R/director/freeze.py" -- $w > "$R/director/work/dry/$w.log" 2>&1; echo "$w exit $?"; grep -E "PROBLEM|WARN path|FREEZE|rror:" "$R/director/work/dry/$w.log" | cut -c1-200 | head -12; rm -f "$R/director/work/dry/$w".blend*; done
