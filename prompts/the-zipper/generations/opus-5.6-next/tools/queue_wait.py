"""Time spent waiting in the shared GPU queue:  python tools/queue_wait.py   (sums waited= for every job named the-zipper*)"""
import re, collections
tot = collections.Counter(); n = collections.Counter()
for l in open('D:/demos/_gpu/turns.log', encoding='utf8', errors='ignore'):
    m = re.search(r' start (the-zipper\S*) .*?waited=((?:\d+h)?(?:\d+m)?(?:\d+(?:\.\d+)?s)?)', l)
    if not m: continue
    s = sum(float(v) * {'h': 3600, 'm': 60, 's': 1}[u] for v, u in re.findall(r'([\d.]+)([hms])', m[2])); tot[m[1]] += s; n[m[1]] += 1
f = lambda s: f'{int(s // 3600)} h {int(s % 3600 // 60):02d} min {int(s % 60):02d} s'
for k in sorted(tot): print(f'{k:20} {n[k]:4d} turns  waited {f(tot[k])}')
print(f'{"all":20} {sum(n.values()):4d} turns  waited {f(sum(tot.values()))}   (jobs of the three agents wait side by side, so this is more than wall-clock time)')
