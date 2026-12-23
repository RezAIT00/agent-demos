#!/bin/bash
# K.sh cc coarse|full : rebuild one country and print the numbers
cd "{{FOLDER}}"; python tools/ws.py cpu --max 1000 -- blender -b --python countries/$1/build.py -- $2 > /tmp/b_$1 2>&1; grep -E "STEP sa|Error|line |BUILD|ROO|killed|HERD|WALK|GRASS" /tmp/b_$1 | cut -c1-420; python countries/ke/src/campath.py $1 | grep -E "speed|yaw|Error"
