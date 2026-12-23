#!/bin/bash
# path.sh cc frames... : stills along the camera path in one go, plus extra shots given as name:pos:look:lens:frame
cd "{{FOLDER}}"; cc=$1; shift; a=(); for f in "$@"; do [[ $f == *:* ]] && a+=("$f") || a+=("f$f:path=$cc:$f:::$SUN"); done
countries/ke/src/shots.sh countries/$cc/$cc.blend countries/$cc/stills/p_ "${a[@]}"
