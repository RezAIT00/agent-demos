#!/bin/bash
# Wait (up to 8 min) until the final HTML is chosen and locked, then run one capture step.
cd "C:/Users/sukhl/demos/every-pixel/2026-12-13-astra-6.3-xhigh"
for n in $(seq 1 96); do [ -f work/CHOSEN ] && break; sleep 5; done
if [ ! -f work/CHOSEN ]; then echo "NOT CHOSEN, skipping $*"; exit 3; fi
export WIDTH=1080 SS=2
exec node shoot.cjs "$@"
