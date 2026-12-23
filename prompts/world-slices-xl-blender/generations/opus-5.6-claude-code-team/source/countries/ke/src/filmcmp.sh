#!/bin/bash
# approved file against the candidate through the real film chain (assemble + grade), processor only: filmcmp.sh old|new frames
cd "{{FOLDER}}"; w=$1; fr=$2; [ $w = old ] && F=countries/ke/ke_cp2_0428.blend || F=countries/ke/ke_new.blend; [ $w = new ] && L=both || L=main; O=countries/ke/cache/film_$w
KE_FILE=$F python tools/ws.py cpu --mem 18 --max 1700 -- blender -b --factory-startup --python countries/ke/src/filmtest.py -- --layer $L --only ke --frames $fr --res 960x540 --spp 48 --sky-spp 16 --cpu 6 --out $O > /tmp/film_$w 2>&1; grep -aE "FILMTEST|FRAME|Error|LOD ke|killed|ws\]|BAD" /tmp/film_$w | cut -c1-220
