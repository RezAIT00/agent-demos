# go.sh A 0.8
for w in ${1//,/ }; do venv/Scripts/python.exe work/MASK/sculpt.py $w $2 & done; wait
venv/Scripts/python.exe tools/q.py gpu -- --python work/MASK/view.py -- $1 2>&1 | grep -E "Error:|Q:|line"
for w in ${1//,/ }; do venv/Scripts/python.exe work/MASK/sheet.py stills/MASK/f_$w.png stills/MASK/f_${w}0.png stills/MASK/f_${w}1.png; done
