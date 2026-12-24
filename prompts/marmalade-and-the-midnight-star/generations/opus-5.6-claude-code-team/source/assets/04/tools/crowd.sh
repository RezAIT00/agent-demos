#!/bin/sh
# the 24 villagers in three rows: sh assets/04/tools/crowd.sh [quality]
q=${1:-mid}
(python tools/still.py --lineup CRD_01,CRD_02,CRD_03,CRD_04,CRD_05,CRD_06,CRD_07,CRD_08 --quality $q --tag c1 | grep "FAIL\|Error\|->" &
python tools/still.py --lineup CRD_09,CRD_10,CRD_11,CRD_12,CRD_13,CRD_14,CRD_15,CRD_16 --quality $q --tag c2 | grep "FAIL\|Error\|->" &
python tools/still.py --lineup CRD_17,CRD_18,CRD_19,CRD_20,CRD_21,CRD_22,CRD_23,CRD_24 --quality $q --tag c3 | grep "FAIL\|Error\|->" & wait)
