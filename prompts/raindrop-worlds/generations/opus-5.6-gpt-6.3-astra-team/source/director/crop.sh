#!/bin/bash
# sharpness check: full-size frames at final samples without --final:  bash director/crop.sh <world> <frames,comma> [outdir]
R="{{FOLDER}}"; node "$R/shared/r.mjs" $1 --frames $2 --res-pct 100 --spp 128 --threshold 0.01 --outdir "${3:-$R/renders/full}" 2>&1 | grep -E "FRAME|SUMMARY|rror|exit [1-9]"
