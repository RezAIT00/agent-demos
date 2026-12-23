#!/bin/bash
# bc.sh [step]  build, then check three frame ranges side by side (no render, no queue). BARGS=stage tests seat 9's staged files
cd "{{FOLDER}}"
BL="{{BLENDER}}"; st=${1:-3}
"$BL" -b --factory-startup -noaudio --python seat03/build.py -- $BARGS > seat03/tests/build.log 2>&1; grep "WING\|LOAD\|GROUND\|SOLVE\|S3 saved\|Error\|line \|no key\|no control" seat03/tests/build.log
F=seat03/out/birds.blend; [ "$BARGS" = stage ] && F=seat03/tests/birds_stage.blend
i=0; for r in "489 560" "561 640" "641 720"; do i=$((i+1)); "$BL" -b --factory-startup -noaudio $F --python seat03/check.py -- $r $st > seat03/tests/chk$i.log 2>&1 & done
"$BL" -b --factory-startup -noaudio $F --python seat03/motion.py > seat03/tests/motion.log 2>&1 &
wait; grep -h "EVAL\|LAMP\|SCREEN 5[56]\|HIT\|CHECK\|Error\|line " seat03/tests/chk?.log; grep "foot\|jolts\|dead\|Error\|line " seat03/tests/motion.log | cut -c1-200
