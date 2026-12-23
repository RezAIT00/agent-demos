#!/bin/bash
cd "$(dirname "$0")/../../.."; o=countries/in/stills/$1; mkdir -p $o; shift
python tools/ws.py gpu --max 600 -- blender -b countries/in/cache/taj_test.blend --python shared/multishot.py -- $o 960x540 40 ${AZ:-325} ${EL:-14} 0 none "$@" 2>&1 | grep -E "SHOT|Error|line |ws\]"
fs=(); for i in "$@"; do fs+=("$o/${i%%=*}.jpg"); done; python shared/sheet.py $o/sheet.jpg 2 900 "${fs[@]}"
