#!/bin/bash
# full rebuild: sims -> parts -> blend (+ preview renders given as args)
set -o pipefail
bash work/HANDS/run.sh work/HANDS/simgrip.py 2>&1 | grep -E "Error|strain|Q:"
venv/Scripts/python.exe work/HANDS/prep.py > /dev/null || exit 1
venv/Scripts/python.exe tools/q.py cpu -- --python work/HANDS/build.py 2>&1 | grep -E "!!|Error|PUBL|Q:|line"
bash work/HANDS/run.sh work/HANDS/laypv.py 1,14,38,66 stills/HANDS/lay.png | grep -E "Error|Q:"
