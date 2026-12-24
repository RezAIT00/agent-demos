#!/bin/bash
# 10. A changed shared file is tried in one assembly BEFORE it stands in lib/ (order of 00, 22 Dec, 21:06).
#   cp lib/ensemble.py build/10/next/ ; edit it there ; bash assets/10/tools/trylib.sh SH120 ; only if it says TRIAL OK: cp build/10/next/ensemble.py lib/ ; rm build/10/next/ensemble.py
cd "$(dirname "$0")/../../.." || exit 1
s=${1:-SH120}; m=${2:-camera,light,hero,ensemble,fx}; o=build/10/next/$s.blend; l=build/10/next/$s.txt
ls build/10/next/*.py >/dev/null 2>&1 || { echo "nothing to try: put the new file into build/10/next/ first"; exit 1; }
python tools/bl.py --label 10-trylib-$s assets/10/tools/_trylib_bl.py -- $s $o $m > $l 2>&1; r=$?
grep -av "HIPEW" $l > $l.clean; mv $l.clean $l                                   # Blender always warns that there is no AMD driver ("Error opening HIP"): not our error
grep -a "trial:\|camera \|built assets\|BROKEN\|INCOMPLETE\|Error" $l | cut -c1-240
if [ $r = 0 ] && grep -aq "trial:" $l && ! grep -aq "BROKEN\|INCOMPLETE\|Error\|Traceback" $l; then echo "TRIAL OK $s"; else echo "TRIAL FAILED $s, see $l"; r=1; fi
rm -f $o $o.json; exit $r
