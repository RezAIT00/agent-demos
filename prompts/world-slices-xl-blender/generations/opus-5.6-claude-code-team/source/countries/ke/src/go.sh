#!/bin/bash
# go.sh cc coarse|full shots...   base rebuild + test shots for one country
cd "{{FOLDER}}"; cc=$1; m=$2; shift 2
python tools/ws.py cpu --max 170 -- blender -b --python countries/ke/src/base.py -- $cc $m > /tmp/base_$cc 2>&1; grep -hE "BASE|Error|line " /tmp/base_$cc | cut -c1-200
countries/ke/src/shots.sh countries/$cc/assets/base_$cc.blend countries/$cc/stills/b_ "$@"
