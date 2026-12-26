#!/bin/bash
# re-renders the exit part (X-60..X-1) of the given worlds with the real plates into renders/$OUT (default r0x), 25 %, step 2
declare -A X=([window]=136 [insideout]=421 [seawall]=691 [dewstring]=961 [frozenrain]=1261 [kaleido]=1471 [eye]=1801); R="{{FOLDER}}"
for w in "$@"; do x=${X[$w]}; node "$R/shared/r.mjs" $w --range $((x-60))-$((x-1)) --step ${STEP:-2} --res-pct ${PCT:-25} --spp ${SPP:-8} --outdir "$R/renders/${OUT:-r0x}" 2>&1 | grep -E "SUMMARY|rror|exit [1-9]"; done; echo EXITS DONE "$@"
