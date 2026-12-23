# sh world/slowmo/sheet.sh out.jpg cols width pos...      frames of the film and positions in between side by side
o=$1; c=$2; w=$3; shift 3; T="$TEMP/sl_$$"; mkdir -p "$T"; i=0
for p in "$@"; do case $p in *.*) f=slow/real/film_$(printf %07.2f $p).png;; *) f=renders/frames_png/film_$(printf %04d $p).png;; esac; ffmpeg -v error -y -i $f -vf "scale=$w:-1" "$T/$i.png" & i=$((i+1)); done; wait
ffmpeg -v error -y -i "$T/%d.png" -vf "tile=${c}x$(( (i+c-1)/c )):padding=4" -frames:v 1 -q:v 3 "$o"
