# fin.sh SHOT FRAMES : waits until the farm has all frames, grades the whole shot once with the current settings, checks it
s=$1; n=$2; PY=venv/Scripts/python.exe
until [ "$(ls render/frames/$s 2>/dev/null | grep -cE '^[0-9]{4}\.exr$')" -ge "$n" ]; do sleep 10; done; sleep 5
$PY post/grade.py --shot $s --in-dir render/frames/$s --out-dir render/graded/$s --jobs 3 2>&1 | tail -2; $PY work/LOOK/seqcheck.py $s; date
