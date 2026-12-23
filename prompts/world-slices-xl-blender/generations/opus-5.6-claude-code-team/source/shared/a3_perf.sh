# budget numbers for is|br: bash shared/a3_perf.sh is 512   -> countries/<cc>/perf.json (then run a3_handoff.py)
cd "$(dirname "$0")/.."; cc=$1; f=$2
python -X utf8 -c "
import json,sys; h=json.load(open('countries/$cc/handoff.json',encoding='utf-8')); json.dump(h['camera'],open('countries/$cc/cache/cam.json','w')); print(h['sun']['az'],h['sun']['el'])" > countries/$cc/cache/sun.txt
python tools/ws.py gpu -- blender -b countries/$cc/$cc.blend --python shared/a4perf.py -- countries/$cc/cache/cam.json $f $(cat countries/$cc/cache/sun.txt) > countries/$cc/cache/perf.log 2>&1
grep -E "PERF|rror|ws\]" countries/$cc/cache/perf.log | cut -c1-600
python -X utf8 -c "
import json,re; t=open('countries/$cc/cache/perf.log',encoding='utf-8',errors='replace').read(); d=json.JSONDecoder().raw_decode(t[t.index('PERF')+5:])[0]; d['frame']=$f; json.dump(d,open('countries/$cc/perf.json','w'),indent=1)"
python -X utf8 shared/a3_handoff.py $cc
