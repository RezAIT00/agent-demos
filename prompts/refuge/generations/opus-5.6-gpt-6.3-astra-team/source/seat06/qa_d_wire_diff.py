"""Check old/new ink for consistent contours outside the birds. Suppress per-pixel coverage grain."""
from qa_d_deltas import *
low_priority()
rows={}
r=manifest()
for j in r["frames"]["wire"]:
    f=int(j)
    mask=1-expand(regions(f)['bird'],11)
    a,b=[np.asarray(read(k,f)) for k in ("wire","birds2/wire")]
    x,y=[cv2.resize(im,(480,270),interpolation=cv2.INTER_AREA) for im in (a,b)]
    q=np.abs(cv2.blur(x.astype(np.float32)-y,(6,6))).max(axis=2)
    rows[f]=dict(exterior_mean=val(cv2.mean(q,mask=mask)[0]),ext_peak=peak(q,mask,4),rim=val(cv2.mean(q,mask=regions(f)['straw'])[0]))
print('Count',len(rows))
print('Mean and max',np.mean([v['exterior_mean'] for v in rows.values()]),max(v['exterior_mean'] for v in rows.values()))
print('Top external changes',sorted(rows.items(),key=lambda z:z[1]['ext_peak']['score'],reverse=True)[:3])
atomic_json(out/'wire_diff.json',rows)
print(clock())
