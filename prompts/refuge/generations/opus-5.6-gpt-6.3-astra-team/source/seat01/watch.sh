#!/bin/bash
# watch.sh <seconds>: rebuild whenever a handoff in the table (or the common file) is newer than the master; stops early when tests/turn3.log is done and $2 is given
cd "{{FOLDER}}/seat01"; end=$(( $(date +%s) + $1 )); H="../seat02/out/cavity.blend ../seat03/out/birds.blend ../seat04/out/growth.blend ../seat05/out/drop.blend ../seat05/out/light.blend ../seat06/out/robot.blend ../seat07/out/materials.blend ../seat08/out/world.blend ../common/refuge_common.py camera.py"
while [ $(date +%s) -lt $end ]; do
  new=""; for h in $H; do [ $h -nt ../master/master.blend ] && new="$new $h"; done
  if [ -n "$new" ]; then echo "$(date +%T) rebuild for$new"; bash run.sh | grep -E "EARLY|FAIL|BROK|lacks|hook|good copy|clearance|Error|TOTAL|MISSING|NOT|bad: [1-9]"; fi
  [ -n "$2" ] && grep -q "$2" $3 && break
  sleep 4
done; date
