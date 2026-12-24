until grep -q "^Q: waited" tmp/wet/s2mot.log 2>/dev/null; do sleep 1; done
venv/Scripts/python.exe tools/q.py gpu --prio --timeout 300 -- --python work/WET/s3mot.py -- 1,2,3,4,5,6 > tmp/wet/s3mot.log 2>&1; echo "s3mot exit $?"; grep -E "S3MOT|GRADED|Traceback|Error|^Q:" tmp/wet/s3mot.log | grep -v HIPEW | cut -c1-250
