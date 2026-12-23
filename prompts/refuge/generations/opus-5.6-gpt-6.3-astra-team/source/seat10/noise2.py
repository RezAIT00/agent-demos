"""Read-only native crop comparison across each pair of production beauty sources."""
from film2 import *
from shimmer import analyze,sheet
from statistics import mean
def measure(start,end,regions):
    frames=range(start,end+1)
    report={}
    for tag,folder in [('original',ROOT/'frames/beauty'), ('birds2',birds2.FILES/'beauty')]:
        imgs=[load_frame(folder/f'{n:04}.png') for n in frames]
        report[tag]={}
        for name,box in regions.items():
            scores=analyze(frames,imgs,box)
            data=scores['frames']
            scores['averages']={k:round(mean(d[k] for d in data),4) for k in ('coverage','flash_p99','flashes_over24_pct','isolated_over24_pct','smoothed_rms')}
            print(start,tag,name,scores['averages'],flush=True)
            report[tag][name]=scores
    (D/f'stability_{start}.json').write_text(json.dumps(report,indent=1))
if __name__=='__main__':
    cv2.setNumThreads(1)
    tests={580:(589,{'wall':(935,75,1260,312),'wing':(475,555,717,689),'straw':(806,744,1104,873)}),
           617:(625,{'wall':(935,75,1260,312),'wing':(478,555,718,688),'straw':(819,765,1110,890)}),
           703:(715,{'wall':(920,75,1238,282),'wing':(397,626,553,746),'straw':(835,785,1090,924)})}
    for n,(end,boxes) in tests.items():
        if (D/f'stability_{n}.json').exists():continue
        if all(valid(birds2.output('beauty',i),(1920,1080)) for i in range(n,end+1)):measure(n,end,boxes)
