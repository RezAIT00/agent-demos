# bash tools/sheets.sh "0 1 2" [frames]   beats + contact sheet per shot, in parallel
for i in $1; do ( timeout 80 node tools/beats.mjs $i ${2:-8} > shots/lead/b$i.txt 2>&1; ffmpeg -v error -y -i shots/beats/s${i}_%02d.jpg -vf "scale=720:-1,tile=2x4" -frames:v 1 shots/lead/sheet$i.jpg ) & done; wait; for i in $1; do grep -v 404 shots/lead/b$i.txt; done; date
