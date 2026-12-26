"""scores: python director/scores.py N  reads director/work/scores_rN.txt lines "sec score text", writes renders/scores_rN.md sorted table + per world averages"""
import sys; sys.path.insert(0,"{{FOLDER}}/director"); import tiles, collections
n=sys.argv[1]; L=[l.split(None,2) for l in open(f"{tiles.ROOT}/director/work/scores_r{n}.txt",encoding="utf8") if l.strip()]
W=collections.defaultdict(list); out=[f"# Round {n}: would this stop my thumb? (1-10, under 8 = must-fix)\n","| s | frame | world | score | why |","|---|---|---|---|---|"]
for s,v,t in L: f=int(s)*30+16; w=tiles.world(f); W[w].append((int(v),int(s),t.strip())); out.append(f"| {s} | {f} | {w} | {'**'+v+'**' if int(v)<8 else v} | {t.strip()} |")
a=[v for x in W.values() for v,*_ in x]; out[1:1]=[f"Film average {sum(a)/len(a):.1f}, tiles under 8: {sum(v<8 for v in a)} of {len(a)}\n","| world | average | lowest |","|---|---|---|"]+[f"| {w} | {sum(v for v,*_ in x)/len(x):.1f} | {min(x)[1]} s ({min(x)[0]}) |" for w,x in W.items()]+[""]
open(f"{tiles.ROOT}/renders/scores_r{n}.md","w",encoding="utf8").write("\n".join(out)+"\n"); print("\n".join(out[:12]))
