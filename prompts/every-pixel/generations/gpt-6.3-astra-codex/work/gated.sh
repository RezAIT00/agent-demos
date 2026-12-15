#!/bin/bash
# Run a capture step only once the final HTML is locked.
cd "C:/Users/sukhl/demos/every-pixel/2026-12-13-astra-6.3-xhigh"
if [ ! -f work/LOCKED ]; then echo "NOT LOCKED, skipping $*"; exit 3; fi
export WIDTH=1080 SS=2
exec node shoot.cjs "$@"
