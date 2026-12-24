#!/bin/bash
L=work/RAIN/$1.log; T=$2; shift; shift
venv/Scripts/python.exe tools/q.py gpu --prio --timeout 420 -- --python work/RAIN/$T -- "$@" > $L 2>&1
grep -hE "Error|Traceback|line [0-9]|Q:|WARN|TIME|STILL|BUILD|STATS" $L | grep -v HIP | cut -c1-200 | sort -u | tail -30; date
