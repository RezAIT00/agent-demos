# light motion checks, one after another (one fighter + camera, no render)
for j in "S08 1-72 who=B" "S08 1-72 who=A" "S10 1-96 who=A" "S02 1-72 who=B"; do
 echo "== $j $(date +%H:%M:%S)"; venv/Scripts/python.exe tools/q.py scene --timeout 400 -- --python work/SLEEVES/geomqa.py -- $j 2>&1 | grep -E "^QA|Error|Traceback|line |^Q:"
done; date
