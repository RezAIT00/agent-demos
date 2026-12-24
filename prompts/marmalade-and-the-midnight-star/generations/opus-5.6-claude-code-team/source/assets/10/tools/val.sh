#!/bin/bash
# only assemble and motion check, several shots at once, no GPU: val.sh SH030 SH110
for s in "$@"; do (python tools/assemble.py $s --modules camera,hero,ensemble > build/10/asm_$s.txt 2>&1; python tools/validate.py --anim $s --mine 10 --modules camera,hero,ensemble > build/10_val_$s.txt 2>&1; python assets/10/tools/see10.py $s > build/10_see_$s.txt 2>&1) & done
wait
for s in "$@"; do echo "## $s"; grep -aE "BROKEN|\.py:[0-9]" build/10/asm_$s.txt | cut -c1-220; grep -aE "ERROR|FAILED|CLEAN" build/10_val_$s.txt | cut -c1-240; done
