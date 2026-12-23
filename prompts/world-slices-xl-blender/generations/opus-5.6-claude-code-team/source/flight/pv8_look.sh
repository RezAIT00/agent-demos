#!/bin/bash
# After a run of the picture preview: grade it, take the distances out, look for popping, single odd frames and crawling noise. bash flight/pv8_look.sh 1232-1261 kenya
cd "{{FOLDER}}"; PY={{PYTHON}}; B={{BLENDER}}; r=$1; n=$2; D=renders/pv8
G() { python tools/ws.py cpu --max 400 --mem 4 -- blender -b --factory-startup --python ${GR:-flight/grade_clean.py} -- --src $D --out ${D}_png --frames $r --part $1/2 --skip > flight/work/pv8_grade_${n}_$1.log 2>&1; }
{ G 0; python tools/ws.py cpu --max 200 --mem 3 -- blender -b --factory-startup --python flight/exr_dist.py -- src=$D frames=$r 2>&1 | grep "DIST\|NO FILE\|Error"; } & G 1 & wait
echo "graded: $(ls ${D}_png/film_*.* 2>/dev/null | wc -l) pictures in all"; python tools/ws.py cpu --max 300 --mem 4 -- $PY -X utf8 flight/flicker.py src=${D}_png frames=$r dist=$D/dist name=$n 2>&1 | tail -25 | cut -c1-400
