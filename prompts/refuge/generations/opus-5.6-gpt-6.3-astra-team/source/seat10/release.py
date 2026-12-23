"""Per-release production order from the 14:17 director release.
Each phase runs as one or more queue turns. Drop only exact duplicates and fully covered beauty.
"""
def phases(section,wipe):
    emitted=set()
    groups=[]
    def batch(ranges):
        jobs=[]
        for kind,start,end in ranges:
            for f in range(start,end+1):
                if kind=='beauty' and wipe[f-1]>=.999999:continue
                if (kind,f) in emitted:continue
                emitted.add((kind,f))
                jobs.append((kind,f))
        groups.append(jobs)
    if section=='A':
        batch([('beauty',1,108),('wire',56,108)])
    elif section=='B':
        # The test repeat is stored under the private lock, never in frames/.
        batch([('seam_beauty',108,108),('beauty',109,260),('seam_wire',108,108),('wire',109,109)])
        batch([('beauty',366,509)])
        batch([('beauty',260,367),('wire',260,367)])
    elif section=='C':
        batch([('wire',486,555)])
        batch([('beauty',539,693)])
        batch([('beauty',694,720)])
    else:raise ValueError(section)
    return groups

def verify(wipe):
    from collections import Counter
    keys=[]
    for section in 'ABC':
        groups=phases(section,wipe)
        for part,group in enumerate(groups,1):
            flags=[k.endswith('wire') for k,f in group]
            assert flags==sorted(flags)
            print(section,part,len(group),dict(Counter(k for k,f in group)))
            keys.extend((kind,f) for kind,f in group if not kind.startswith('seam_'))
    expected={('beauty',f) for f in range(1,721) if wipe[f-1]<.999999}
    expected|={('wire',f) for a,b in [(56,109),(260,367),(486,555)] for f in range(a,b+1)}
    assert len(set(keys))==len(keys) and set(keys)==expected,(set(keys)-expected,expected-set(keys))
    print('Expected final passes',len(keys),dict(Counter(k for k,f in keys)))

if __name__=='__main__':
    import json,sys
    from pathlib import Path
    d=Path(__file__).resolve().parent/'out'/(sys.argv[1] if len(sys.argv)>1 else 'macroA2')
    verify(json.loads((d/'scene.json').read_text())['wipe'])
