#!/usr/bin/env bash
# Join the captured chunks, lay the soundtrack under them, make the X copy, contact sheet and thumbnail.
#   node C:/demos/_gpu/turn.mjs --name drawn-swords -- bash tools/deliver.sh
set -euo pipefail
cd "$(dirname "$0")/.."

: > .tmp/chunks/list.txt
for c in 0 1 2 3 4 5; do echo "file 'c$c.mp4'" >> .tmp/chunks/list.txt; done

ffmpeg -v error -y -f concat -safe 0 -i .tmp/chunks/list.txt -i soundtrack.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 -ac 2 -t 60 -movflags +faststart drawn-swords.mp4

ffmpeg -v error -y -threads 8 -i drawn-swords.mp4 -map 0:v:0 -map 0:a:0 \
  -c:v libx264 -profile:v high -preset slow -b:v 8M -maxrate 11M -bufsize 16M -pix_fmt yuv420p -threads 8 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a copy -movflags +faststart drawn-swords_x.mp4

# one frame every two seconds
ffmpeg -v error -y -threads 8 -i drawn-swords.mp4 \
  -vf "select='not(mod(n\,48))',scale=480:270:flags=lanczos,tile=5x6:padding=6:margin=6:color=0x121016" -frames:v 1 contact_sheet.png

# the hook: frame 0, full size
ffmpeg -v error -y -threads 8 -i drawn-swords.mp4 -frames:v 1 thumbnail.png

ls -l drawn-swords.mp4 drawn-swords_x.mp4 contact_sheet.png thumbnail.png
