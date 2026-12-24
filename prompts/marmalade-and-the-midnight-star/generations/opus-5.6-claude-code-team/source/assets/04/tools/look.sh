#!/bin/sh
# turnaround, faces and five stress poses of one character at once: sh assets/04/tools/look.sh CHR_pip [quality]
q=${2:-mid}
python tools/build.py $1 --quality $q | grep -v "^\[bl\]"
(python tools/still.py --asset $1 --quality $q --views front,34,side,34back,face,back,low,top --samples 20 | grep "FAIL\|Error\|->" & python tools/still.py --asset $1 --quality $q --faces --samples 14 | grep "FAIL\|Error\|->" & sh assets/04/tools/poses.sh $1 & wait)
