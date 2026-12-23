"""Follow only our private, once-per-62s CRC manifest, never poll frame directories."""
from qa_d_fine import *
from qa_d_boards import eyes,grid,track,spots
def main():
    low_priority()
    last=open_set().get("stamps")
    while clock()<'15:39:40':
        t=manifest()
        if t['stamps']==last:
            time.sleep(6)
            continue
        data=scan()
        old={int(z) for z in last.get('beauty',{})}
        last=data['stamps']
        added=sorted(set(int(z) for z in last['beauty'])-old)
        ft=fine()
        log('Updated',t['updated'], len(last['beauty']),len(last['wire']))
        if added:
            a,b=added[0],added[-1]
            log('beauty',a,b)
            describe(ft,a,b)
            outside=sorted([(data['static'][str(f)]['worst']['score'], f, data['static'][str(f)]['worst']) for f in added],reverse=True)[:2]
            log("external peaks",outside)
            log("spark",[(p['f'],p['x'],p['y'],p['peak']) for f in range(a-1,b+1) for p in data['spark'].get(str(f),[])])
        if len(last['wire'])==70 and len(last['beauty'])==182:break
    log('End')
if __name__=='__main__':main()
