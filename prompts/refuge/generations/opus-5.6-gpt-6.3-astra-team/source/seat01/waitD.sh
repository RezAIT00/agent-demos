#!/bin/bash
# waits for seat 3's FINAL birds2.blend, then builds and checks master_D at once
cd "{{FOLDER}}/seat01"; for i in $(seq 1 1500); do
 if grep -q "^FINAL\|FINAL  " ../seat03/READY_D.txt 2>/dev/null && ! grep -q "^TEST" ../seat03/READY_D.txt; then W=$(grep -o "sha256 starts [0-9a-f]*" ../seat03/READY_D.txt | head -1 | cut -d' ' -f3); H=$(sha256sum ../seat03/out/birds2.blend | cut -c1-16); [ -n "$W" ] && [ "${H#$W}" != "$H" -o "$H" = "$W" ] && break; fi; sleep 1; done
date +%T; cat ../seat03/READY_D.txt; ls -la --time-style=+%T ../seat04/out/ ../seat04/*D* 2>/dev/null; bash buildD.sh
