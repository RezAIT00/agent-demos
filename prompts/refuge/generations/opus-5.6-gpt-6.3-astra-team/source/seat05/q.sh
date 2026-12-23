#!/bin/bash
# q.sh script args...  -> queued headless blender run, prints only the useful lines
B="{{BLENDER}}"
S="$1"; shift
node {{RENDER_QUEUE}} --name refuge-seat05 -- "$B" -b --factory-startup -noaudio -P "$S" -- "$@" 2>&1 | grep -E "REFUGE|S5|Error|error|Traceback|File|line |ahead|turn" | tail -40
