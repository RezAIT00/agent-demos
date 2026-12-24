#!/bin/bash
# editor's round: owners' cameras -> core/cams, WIP film, cut sheet
PY=venv/Scripts/python.exe; $PY work/CAM/shots.py | head -1; $PY work/CAM/smooth.py S04 S05 S06 S07 | grep "^S\|jerk/speed [1-9]"
$PY post/edit.py sources | cut -c1-90; $PY tools/q.py run --timeout 600 -- $PY post/edit.py wip 2>&1 | grep "OK\|CHECK\|SOUND\|Err\|Q:"; $PY post/edit.py cuts
$PY - <<'P'
import cv2,numpy as np
I=[cv2.resize(cv2.imread(f'render/cuts/cut{i}.jpg'),(800,450),interpolation=cv2.INTER_AREA) for i in range(1,10)]
cv2.imwrite('render/cuts/all.jpg',np.vstack([np.hstack(I[j:j+3]) for j in (0,3,6)]),[1,88])
P
date +%H:%M; $PY tools/msg.py read CAM
