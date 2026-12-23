#!/bin/bash
# bash countries/us/shoot.sh CC ROUND RES SPP EL items...
cd "$(dirname "$0")/../.."; cc=$1; r=$2; res=$3; spp=$4; el=$5; shift 5; o=countries/$cc/stills/$r; mkdir -p $o
cj=countries/$cc/cache/cam.json; python tools/ws.py gpu --max 1200 -- blender -b ${BLEND:-countries/$cc/$cc.blend} --python shared/multishot.py -- $o $res $spp ${AZ:-285} $el ${EXP:-0} $cj "$@" 2>&1 | grep -E "SHOT|Error|error|ws\]|line |Peak" | sort -u | tail -40
fs=(); for i in "$@"; do fs+=("$o/${i%%=*}.jpg"); done; python shared/sheet.py $o/sheet.jpg 2 900 "${fs[@]}"
