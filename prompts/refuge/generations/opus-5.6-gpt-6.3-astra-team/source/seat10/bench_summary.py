"""Collect measured wall, GPU and queue data and make a visual comparison."""
from pathlib import Path
import statistics as st, json, sys, re, math
from PIL import Image, ImageDraw
here=Path(__file__).resolve().parent
dest=here/'tests'
rows=[]
for tag in sys.argv[1:]:
    d=json.loads((dest/(tag+'.json')).read_text())
    f=d['frames']
    if not f: continue
    print(tag,'wall %.2fs | extra %.2fs | dedicated %.0f shared %.0f used %.0f minfree %.0f MiB'%(d['wall'],d['wall']-sum(i['total'] for i in f),d['peak_dedicated'],d['peak_shared'],d['peak_total'],d['min_free']))
    print(' '.join('%d %.3fs (frame set %.3f, %s MiB)'%(i['frame'],i['total'],i['update'],i.get('peak_dedicated')) for i in f))
    print('warm wide %.3f all warm %.3f'%(st.mean([i['total'] for i in f[1:] if i['frame']<400 and i['frame']>300] or [0]),st.mean(i['total'] for i in f[1:]) if len(f)>1 else 0))
    rows.append([dest/('%s_%04d.png'%(tag,i['frame'])) for i in f])
if rows:
    w=420
    h=236
    dst=Image.new('RGB',(w*max(map(len,rows)),(h+18)*len(rows)),(12,16,20))
    draw=ImageDraw.Draw(dst)
    for y,row in enumerate(rows):
        for x,path in enumerate(row):
            im=Image.open(path).convert('RGB')
            assert im.size==(1920,1080)
            dst.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x*w,y*(h+18)))
            draw.text((x*w+4,y*(h+18)+h+2),path.stem,fill='white')
    dst.save(dest/'comparison.jpg',quality=92)
log=(Path.home()/'.gpu-turns'/'turns.log').read_text(encoding='utf-8',errors='replace').splitlines()
from datetime import datetime
queued={}
lines=[]
def timestamp(line):
    return datetime.fromisoformat(line.split(' ')[0].replace('Z','+00:00'))
for entry in log:
    ident=re.search(r"pid=(\d+)",entry)
    if not ident: continue
    pid=ident[1]
    if ' queued ' in entry:
        queued[pid]=timestamp(entry)
    if ' start ' in entry and pid in queued and 'waited=' in entry:
        seconds=(timestamp(entry)-queued.pop(pid)).total_seconds()
        lines.append(entry.split('waited=')[0]+f'waited={round(seconds)}s')
for who in ['', 'refuge-', 'refuge-seat10 ']:
    subset=[a for a in lines if who in a][-20:]
    if subset:
        waits=sorted(int(re.search(r'waited=(\d+)s',a)[1]) for a in subset)
        print(who or 'all','last',len(waits),'starts median',st.median(waits),'p90',waits[math.ceil(len(waits)*.90)-1],'max',waits[-1],'from',subset[0][:24],'to',subset[-1][:24])
