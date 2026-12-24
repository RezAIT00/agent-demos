#!/bin/bash
# 10. One shot, everything at once: assemble, then motion check and contact sheets side by side.
#   bash assets/10/tools/check10.sh SH010 "180-291:6" "292-388:5"          sheets through the film camera; more look10 calls: LOOK="--who CRD_12 --frames 270-300:4"
s=$1; shift
M=${M:-camera,hero,ensemble}
python -c "import ast,sys; [ast.parse(open(p,encoding='utf8').read(),p) for p in sys.argv[1:]]" shots/$s/ensemble.py lib/ensemble.py lib/stage.py || exit 1
python tools/assemble.py $s --modules $M 2>&1 | grep -v "note: source newer\|^\[bl\]" | tail -12
python tools/validate.py --anim $s --mine 10 --modules $M > build/10_val_$s.txt 2>&1 &
i=0
for r in "$@"; do i=$((i+1)); python assets/10/tools/look10.py $s --cam --noasm --modules $M --frames $r --width ${W:-560} --cols ${COLS:-4} --out ${s}_cam$i & done
python assets/10/tools/see10.py $s > build/10_see_$s.txt
wait
grep -v "note:\|^\[bl\]\|assembling\|^$" build/10_val_$s.txt | tail -${N:-45}
