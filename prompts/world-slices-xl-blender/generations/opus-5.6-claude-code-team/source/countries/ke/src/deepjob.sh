#!/bin/bash
# deepjob.sh cc [nobuild]: bare slab with deep rock, then the far views and one view per room on the graphics card
cd "{{FOLDER}}"; cc=$1
if [ "$2" != nobuild ]; then python tools/ws.py cpu --mem 7 -- blender -b --python countries/ke/src/deep_test.py -- $cc > /tmp/dt_$cc.txt 2>&1; grep -v "^Info\|^Read\|Saved" /tmp/dt_$cc.txt | tail -14 | cut -c1-900; grep -q "^TRIS" /tmp/dt_$cc.txt || exit 1; fi
F="w_din:-560,560,-120:-160,560,-150:22:1300:290,34 w_dout:560,560,-120:160,560,-150:22:1300:70,28 w_drim:120,1720,130:-10,900,-60:26:1300:20,34"
python tools/ws.py gpu -- blender -b countries/$cc/assets/deeptest_$cc.blend --python countries/ke/src/multi.py -- countries/$cc/stills/dp_ 960x540 32 env $F @status/agent5/shots_deep_$cc.txt 2>&1 | grep "SHOT\|Error\|rror:\|ws\]"
