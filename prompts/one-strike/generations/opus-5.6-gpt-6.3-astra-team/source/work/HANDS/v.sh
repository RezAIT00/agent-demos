#!/bin/bash
# v.sh in.npz out.png [ctr] [rad]
o=$2; venv/Scripts/python.exe tools/q.py gpu -- --python work/HANDS/view.py -- "$1" "$o" "${@:3}" 2>&1 | grep -E "Error|Q:|line"
cd stills/HANDS && ../../venv/Scripts/python.exe ../../work/HANDS/sheet.py $o 3 _v0.png _v1.png _v2.png _v3.png _v4.png _v5.png
