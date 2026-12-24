# duo.sh POSE out : both fighters from the S09 sweep
Q="venv/Scripts/python.exe tools/q.py"; $Q cpu -- --python work/POSE/view.py -- duo_$1 A_$1,B_$1 ${AZ:--60,-30,0,30,60,75} ${D:-4.2} ${Z:-1.1} 0 ${EL:-.03} ${WH:-720,560} 2>&1 | grep -iE "error|line|Q:"; venv/Scripts/python.exe work/POSE/sheet.py work/POSE/v/duo_$1.png 2 work/POSE/v/duo_$1_?.png
