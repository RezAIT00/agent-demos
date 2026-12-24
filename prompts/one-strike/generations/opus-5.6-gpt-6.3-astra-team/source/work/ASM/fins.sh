# shot:frames:variants...   one after the other
while [ $# -gt 0 ]; do IFS='|' read s f v <<< "$1"; shift; venv/Scripts/python.exe tools/q.py gpu --prio --timeout 500 -- --python work/ASM/fin.py -- $s $f $v > work/ASM/fin_$s.log 2>&1; { date +%X; grep -hE "^FIN|^[A-Za-z]*Error|exit" work/ASM/fin_$s.log; } >> work/ASM/fins.log; done
