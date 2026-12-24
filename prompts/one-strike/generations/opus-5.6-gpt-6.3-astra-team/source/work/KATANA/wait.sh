# wait.sh LOG [secs]: returns when the queued run has printed its Q: line
for i in $(seq 1 ${2:-100}); do grep -q "^Q: waited" $1 && break; sleep 1; done; grep -h "^Q: \|STATS\|WARN\|Error\|S07 " $1 | cut -c1-220; date
