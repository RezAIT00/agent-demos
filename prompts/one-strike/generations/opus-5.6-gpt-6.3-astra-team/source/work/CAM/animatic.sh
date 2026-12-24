#!/bin/bash
# full rebuild: cameras -> previz (parallel) -> mp4 + sheets
PY=venv/Scripts/python.exe; $PY work/CAM/shots.py | head -1 || exit 1
D=tmp/cam/full; mkdir -p $D $D/log; rm -f $D/log/*
Q="$PY tools/q.py cpu --timeout 170 -- --python work/CAM/previz.py --"
for q in A_STANCE B_STANCE A_CLASH B_CLASH A_AFTER B_AFTER SAYA DRAWN HALF BLADE MASKB; do $Q cache:$q > $D/log/$q.txt 2>&1 & done; wait
S="${*:-S01 S02 S03 S04 S05,S06,S07 S08 S09 S10}"
for g in $S; do case $g in S01|S09) $Q $g --range 1-60 --out $D >$D/log/$g.a.txt 2>&1 & $Q $g --range 61-156 --out $D >$D/log/$g.b.txt 2>&1 & ;; *) $Q $g --out $D > $D/log/$g.txt 2>&1 & ;; esac; done; wait
grep -h "^PREVIZ\|^CACHED\|Error\|^Q:" $D/log/*.txt
$PY - <<'E'
import json,os
s=json.load(open('core/shots.json')); L=[]; miss=0
for k in sorted(s):
    for n in range(s[k]['used'][0],s[k]['used'][1]+1):
        f=f"tmp/cam/full/{k}_{n:04d}.jpg"
        if os.path.exists(f): L.append(f"file '{os.path.basename(f)}'\nduration {1/24:.6f}\n")
        else: miss+=1
open('tmp/cam/full/list.txt','w').writelines(L); print(len(L),'frames,',miss,'missing')
pk={'S01':(1,78,108),'S02':(1,36,72),'S03':(1,34,66),'S04':(1,24,56),'S05':(4,20,54),'S06':(1,34,108),'S07':(11,45,84),'S08':(6,16,64),'S09':(1,78,156),'S10':(1,60,96)}
open('tmp/cam/full/pick.txt','w').write(' '.join(f"tmp/cam/full/{k}_{n:04d}.jpg" for k in sorted(pk) for n in pk[k]))
E
ffmpeg -y -loglevel error -f concat -safe 0 -i $D/list.txt -vf "fps=24,format=yuv420p" -c:v libx264 -crf 19 -movflags +faststart stills/CAM/_a.mp4 && mv -f stills/CAM/_a.mp4 stills/CAM/animatic.mp4
$PY work/CAM/sheet.py stills/CAM/sheet.jpg 3 640 $(cat $D/pick.txt)
for k in S01 S02 S03 S04 S05 S06 S07 S08 S09 S10; do $PY work/CAM/sheet.py stills/CAM/$k.jpg 4 480 $(ls $D/${k}_*.jpg | awk -v n=$(ls $D/${k}_*.jpg | wc -l) 'BEGIN{j=0} NR>=1+j*(n-1)/11-0.001 {print; j++}'); done
ffprobe -v error -show_entries stream=nb_frames,duration,width,height -of csv=p=0 stills/CAM/animatic.mp4; date
