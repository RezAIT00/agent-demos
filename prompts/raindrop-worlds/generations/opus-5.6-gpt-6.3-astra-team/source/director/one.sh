#!/bin/bash
# Pack and check several worlds in ONE queue turn:  node {{GPU_QUEUE}} --name rain-a -- "C:/Program Files/Git/bin/bash.exe" "{{FOLDER}}/director/one.sh" <world>:<pack|check>:<frames|none>:<plates|noplates>[:spp] ...
# pack = freeze.py worlds/<w>/<w>.blend -> final/<w>.blend first; check = only pictures from final/<w>.blend. Pictures go to director/work/verify/<w>. Does NOT touch ready.txt.
R="{{FOLDER}}"; cd "$R" || exit 1; B="{{BLENDER}}"
declare -A E=([window]=1756 [insideout]=91 [seawall]=376 [dewstring]=646 [frozenrain]=916 [kaleido]=1216 [eye]=1426)
for j in "$@"; do IFS=: read -r W M F P S <<< "$j"; V="$R/director/work/verify/$W"; mkdir -p "$V"
  if [ "$M" = pack ]; then "$B" -b --factory-startup --threads 8 --python director/freeze.py -- $W > director/work/freeze_$W.log 2>&1; c=$?
    grep -E "FREEZE|PROBLEM|WARN|rror" director/work/freeze_$W.log; [ $c -ne 0 ] && { echo "FREEZE FAILED $W exit $c"; continue; }; fi
  r() { "$B" -b --factory-startup --threads 8 --python-exit-code 1 --python shared/run.py -- --world $W --blend "$R/final/$W.blend" --res-pct 100 --outdir "$V" "$@" 2>&1 | tee -a director/work/one_$W.log | grep -E "^FRAME|SUMMARY|rror|FAILED"; }
  [ "$F" = none ] || r --frames $F --spp ${S:-128} --threshold 0.01
  e=${E[$W]}; [ "$P" = plates ] && r --plates --frames $e,$((e+22)),$((e+44)) --spp 128
  echo "CHECK DONE $W"; done
