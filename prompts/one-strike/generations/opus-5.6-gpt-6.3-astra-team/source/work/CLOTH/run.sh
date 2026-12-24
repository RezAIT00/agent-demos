#!/bin/bash
# run.sh H "A CLASH" "B CLASH" ... : sims, two at a time by caller
h=$1; shift; for a in "$@"; do venv/Scripts/python.exe work/CLOTH/sim.py $a $h 2>&1 | grep -v -i warp | tail -5; done
