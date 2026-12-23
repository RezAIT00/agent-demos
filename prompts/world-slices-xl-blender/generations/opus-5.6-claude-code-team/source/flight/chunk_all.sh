# everything to look at for a finished chunk, side by side: bash flight/chunk_all.sh 1734-1756 [every n-th picture] [preview pairs]
cd "{{FOLDER}}"; PY="{{PYTHON}}"; a=${1%-*}; b=${1#*-}; tail -1 status/render.txt
"$PY" -X utf8 flight/prev_pairs.py $1 max=${3:-8} 2>&1 | grep -v "^flight" &
"$PY" -X utf8 flight/look_chunk.py $1 2>&1 | grep -v WARN &
"$PY" -X utf8 flight/chunk_pics.py $1 n=${2:-4} 2>&1 | grep -v "^flight" &
"$PY" tools/ws.py cpu --mem 5 --max 110 -- "$PY" -X utf8 flight/flicker.py src=renders/frames_png frames=$((a-9))-$b name=c$a 2>&1 | grep -E "^FLASHES|^CRAWL|exit|^   [0-9]+:" &
wait; ls flight/work/final/{prev,look,every}_$a* flight/work/sheets/final_border_$a.jpg 2>/dev/null
