# dry1.sh SID f1,f2,f3 : three frames of the newest save with the farm's own settings, second in line right after the farm
cp render/scenes/$1.blend render/dry/$1.blend
Q_FIRST=1.5 venv/Scripts/python.exe tools/q.py gpu --prio --timeout 300 -- --log cycles --log-level info render/dry/$1.blend --python work/ASM/dry1.py -- $1 $2 > work/ASM/dry_$1.txt 2>&1
{ date +%X; grep -hE "^DRY|^[A-Za-z]*Error|^Q:" work/ASM/dry_$1.txt; } >> work/ASM/dry.log
