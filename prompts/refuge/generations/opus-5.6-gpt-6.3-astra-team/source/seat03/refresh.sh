#!/bin/bash
# refresh.sh   rebuilds seat03/out/birds.blend when seat 9's bird or nest, or my animation, is not the one it was built from (about 20 s with checks, no GPU).
# Compares size + time of the inputs with those of the last good build, so a file renamed into place with an older time is noticed too. Safe before each assemble.
cd "{{FOLDER}}" || exit 1
o=seat03/out/birds.blend; st=seat03/out/built_from.txt
now=$(stat -c "%n %s %Y" seat09/out/bird.blend seat09/out/nest.blend seat03/animate_birds.py seat03/build.py common/refuge_common.py)
[ -f "$o" ] && [ "$now" = "$(cat $st 2>/dev/null)" ] && { echo "S3 birds.blend is up to date"; exit 0; }
before=$(stat -c %Y "$o" 2>/dev/null); bash seat03/bc.sh "${1:-3}" > seat03/tests/refresh.log 2>&1
grep "LOAD\|S3 saved\|HIT\|Error\|Traceback" seat03/tests/refresh.log
if grep -q "S3 saved" seat03/tests/refresh.log && [ "$(stat -c %Y "$o")" != "$before" ]; then echo "$now" > $st; echo "S3 rebuilt OK"; else echo "S3 REBUILD FAILED, the old birds.blend is still in place"; exit 1; fi
