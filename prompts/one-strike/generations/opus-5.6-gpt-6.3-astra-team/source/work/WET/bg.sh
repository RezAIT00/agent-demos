#!/bin/bash
# bg.sh NAME args... : one queued GPU render, log in tmp/wet/NAME.log
n=$1; shift; venv/Scripts/python.exe tools/q.py gpu --timeout 150 -- "$@" > tmp/wet/$n.log 2>&1; echo "$n exit $?"; grep -hE "^WET|RENDER|WARN |Error|STATS|Q:" tmp/wet/$n.log
