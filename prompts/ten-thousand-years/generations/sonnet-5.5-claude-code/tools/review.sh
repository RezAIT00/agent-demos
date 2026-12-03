#!/bin/sh
# Pull review frames out of the finished MP4 and tile them into 2x2 contact sheets.
# usage: sh tools/review.sh          (writes work/review/*.png)
cd "$(dirname "$0")/.." || exit 1
mkdir -p work/review
rm -f work/review/*.png
FRAMES="0 24 120 240 255 285 360 465 480 510 600 660 705 720 750 840 945 960 1005 1080 1185 1200 1230 1320 1425 1440 1485 1530 1560 1605 1665 1680 1710 1740 1770 1799"
i=0
for f in $FRAMES; do
  i=$((i + 1))
  name=$(printf "%02d_f%04d.png" "$i" "$f")
  ffmpeg -y -loglevel error -ss "$(awk "BEGIN{printf \"%.5f\", $f/30}")" -i ten-thousand-years.mp4 -frames:v 1 "work/review/$name"
done
set -- work/review/*_f*.png
n=0
while [ "$#" -ge 4 ]; do
  n=$((n + 1))
  sh tools/sheet.sh "work/review/sheet_$(printf %02d $n).png" "$1" "$2" "$3" "$4"
  shift 4
done
ls work/review/sheet_*.png
