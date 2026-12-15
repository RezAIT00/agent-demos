#!/bin/bash
cd "C:/Users/sukhl/demos/every-pixel/2026-12-13-astra-6.3-xhigh"
until [ -f work/passM/ok ]; do sleep 5; done
sleep 3
if [ "$(cat work/passM/ok)" = "0" ]; then python assemble.py --lock && node --check work/syntax.mjs && grep -q 'pigmentBook=\[\[' every-pixel.html && sha256sum every-pixel.html > work/LOCKED && echo LOCKED; else echo "HUE FAIL $(cat work/passM/ok)"; fi
