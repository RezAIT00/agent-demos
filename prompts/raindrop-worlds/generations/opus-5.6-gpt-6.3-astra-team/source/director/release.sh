#!/bin/bash
# freeze + verify one world:  bash director/release.sh <world> <frames,comma> [plates|noplates] [source.blend]
# 1) packs worlds/<w>/<w>.blend (or source) to final/<w>.blend, 2) renders the frames (and first/middle/last plate) from the packed file at final quality into director/work/verify/<w>. Lane rain-b (between two final blocks), other: LANE=rain-a bash ... It does NOT touch ready.txt.
R="{{FOLDER}}"; cd "$R"; Q=${LANE:-rain-b}; W=$1; F=$2; P=${3:-plates}; SRC=$4; B="{{BLENDER}}"
[ -z "$NOFREEZE" ] && rm -f director/work/verify/$W/*.png director/work/verify/$W/*.exr 2>/dev/null; mkdir -p director/work/verify/$W
if [ -z "$NOFREEZE" ]; then node {{GPU_QUEUE}} --name $Q -- "$B" -b --factory-startup --threads 8 --python director/freeze.py -- $W ${SRC:+"$SRC"} > director/work/freeze_$W.log 2>&1; c=$?
grep -E "FREEZE|PROBLEM|WARN|rror" director/work/freeze_$W.log; [ $c -ne 0 ] && { echo "FREEZE FAILED exit $c"; exit 1; }; fi   # NOFREEZE=1: only the check frames, final/<w>.blend stays
[ "$F" = none ] || node shared/r.mjs $W --queue $Q --blend "$R/final/$W.blend" --frames $F --res-pct 100 --spp ${SPP:-128} --threshold 0.01 --outdir "$R/director/work/verify/$W" 2>&1 | grep -E "FRAME|SUMMARY|rror|exit [1-9]"
if [ $P = plates ]; then declare -A E=([window]=1756 [insideout]=91 [seawall]=376 [dewstring]=646 [frozenrain]=916 [kaleido]=1216 [eye]=1426); e=${E[$W]}
node shared/r.mjs $W --queue $Q --blend "$R/final/$W.blend" --plates --frames $e,$((e+22)),$((e+44)) --res-pct 100 --spp 128 --outdir "$R/director/work/verify/$W" 2>&1 | grep -E "FRAME|SUMMARY|rror|exit [1-9]"; fi
echo RELEASE CHECK DONE $W
