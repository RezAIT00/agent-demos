#!/bin/bash
cd "{{FOLDER}}/seat02"; node {{RENDER_QUEUE}} --name refuge-seat02 -- bash run.sh shot.py --enable-autoexec -- "$@" 2>&1 | grep -E "S2 |Error|error|Trace|File" ; date
