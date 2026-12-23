#!/bin/bash
# bash shared/a4dev.sh cc ROUND EL "ENV vars" items...   dev build + counts + 40 m rule (one CPU job each) + stills of the four views and the items
cd "$(dirname "$0")/.."; cc=$1; r=$2; el=$3; shift 3; C=countries/$cc/cache
DEV=1 OUT=$C/dev.blend python tools/ws.py cpu --max 900 -- blender -b --python countries/$cc/build.py > $C/dev.log 2>&1; echo "$cc build exit $?"
grep -q "Saved as" $C/dev.log || { echo "BUILD FAILED, no stills"; tail -14 $C/dev.log | cut -c1-240; exit 1; }
grep -A8 "SECTION FAILED" $C/dev.log | cut -c1-230; grep "^\[$cc" $C/dev.log | tail -${TAIL:-14} | cut -c1-120
(python tools/ws.py cpu --max 600 -- blender -b $C/dev.blend --python shared/a4cols.py --python shared/a4rule40.py -- $cc $C/rule40.png > $C/count.log 2>&1; grep -E "COLS|RULE40|EMPTY|Error" $C/count.log | cut -c1-420) &
. shared/a4views.sh; [ -n "$NOV4" ] && V4=()
BLEND=$C/dev.blend bash countries/us/shoot.sh $cc $r ${RES:-1280x720} ${SPP:-40} $el "${V4[@]}" "$@"; wait
