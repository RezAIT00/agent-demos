#!/bin/bash
# refresh.sh : rebuild out/growth.blend (about 10 s, no GPU) only if seat 2, 6 or 8 handed over something newer. Safe to run before every assemble.
cd "{{FOLDER}}"; O=seat04/out/growth.blend; N=0
for f in seat02/out/cavity.blend seat06/out/robot.blend seat08/out/world.blend common/refuge_common.py; do [ "$f" -nt "$O" ] && { echo "newer: $f"; N=1; }; done
if [ $N = 1 ]; then seat04/run.sh build.py > seat04/tests/build.log; grep "Error\|SAVED" seat04/tests/build.log; else echo "growth.blend is up to date"; fi
