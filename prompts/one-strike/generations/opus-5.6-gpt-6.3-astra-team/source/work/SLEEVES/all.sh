# rebuild both suits, publish, count (run from the project root)
Q="venv/Scripts/python.exe tools/q.py cpu --timeout 60 -- --python"
for x in A B; do $Q work/SLEEVES/build.py -- $x > tmp/sl$x.log 2>&1 & done; wait
if grep -qE "Error|Traceback" tmp/slA.log tmp/slB.log; then grep -hE "Error|line " tmp/slA.log tmp/slB.log; exit 1; fi
$Q work/SLEEVES/pub.py 2>&1 | grep -E "Error|PUBL|^Q:"; $Q work/SLEEVES/cnt.py 2>&1 | grep -E "total|Error"
date
