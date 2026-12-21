#!/bin/sh
# tools/render.sh <tag> <film.mjs options...> : renders a whole film, one queue turn after another, until every segment exists.
# Resumable: finished segments are kept, and the page is frozen per tag on the first run, so a film never mixes two versions of the code.
# film.mjs exit codes: 0 = complete, 3 = this turn's time is used up, more to do. 124/125 = stopped by the queue or its watchdog: wait, then go on.
tag="$1"; shift; log=".work/$tag.log"; all=".work/$tag.all.log"; bad=0
while :; do
  sh tools/q.sh "$log" node tools/film.mjs --tag "$tag" "$@"; c=$?; cat "$log" >> "$all"
  case $c in
    0) echo "COMPLETE $tag" >> "$all"; exit 0 ;;
    3) bad=0 ;;
    124|125) sleep 60 ;;
    *) bad=$((bad+1)); [ $bad -ge 3 ] && { echo "GAVE UP $tag code $c" >> "$all"; exit $c; }; sleep 20 ;;
  esac
done
