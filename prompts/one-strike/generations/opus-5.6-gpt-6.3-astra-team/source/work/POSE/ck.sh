venv/Scripts/python.exe tools/q.py cpu -- --python work/POSE/check.py -- $1 > work/POSE/v/ck_$1.log 2>&1; venv/Scripts/python.exe work/POSE/sheet.py work/POSE/v/ck_$1.png 3 work/POSE/v/ck_$1_?.png
