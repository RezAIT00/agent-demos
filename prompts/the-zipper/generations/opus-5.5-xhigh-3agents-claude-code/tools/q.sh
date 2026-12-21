#!/bin/sh
# tools/q.sh <log> <command...> : one turn in the shared queue. Retries only when the queue client itself fails while it is still waiting
# (a transient rename error on Windows); a job that has started is never repeated here. The log always ends with a line "DONE <code>".
log="$1"; shift; n=0
while :; do
  node D:/demos/_gpu/turn.mjs --name the-zipper -- "$@" > "$log" 2>&1; c=$?
  if [ $c -ne 0 ] && grep -q "syscall: 'rename'" "$log" && ! grep -qE "^ready |^sheet |^chunk" "$log" && [ $n -lt 8 ]; then n=$((n+1)); sleep 3; continue; fi
  break
done
echo "DONE $c" >> "$log"; exit $c
