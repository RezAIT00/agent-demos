#!/bin/bash
# run.sh script args...  : own python sims through the queue
exec venv/Scripts/python.exe tools/q.py run --timeout 200 -- "$(pwd -W)/venv/Scripts/python.exe" "$@"
