#!/bin/sh
# contact sheet: sheet.sh out.png a.png b.png c.png d.png  (2x2 at 960x540 per cell)
out="$1"; shift
ffmpeg -y -loglevel error -i "$1" -i "$2" -i "$3" -i "$4" -filter_complex "[0]scale=960:540[a];[1]scale=960:540[b];[2]scale=960:540[c];[3]scale=960:540[d];[a][b][c][d]xstack=inputs=4:layout=0_0|960_0|0_540|960_540" -frames:v 1 "$out"
