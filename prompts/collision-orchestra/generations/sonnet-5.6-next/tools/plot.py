"""Score against the collisions that actually happened (QA tool only; nothing here feeds the film)."""
import json, os, re
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
log = json.load(open(os.path.join(ROOT, 'qa', 'collision_log.json')))
lp = json.load(open(os.path.join(ROOT, 'qa', 'onsets_lpc.json')))

NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
def midi(freq):
    return 69 + 12 * np.log2(freq / 440.0)

INST = {'mar': ('marimba', '#d9822b', 'o'), 'bell': ('tubular bells', '#2e8b57', 'D'), 'stair': ('glockenspiel stair', '#c23ac2', '^'),
        'zith': ('zither strings', '#0e9aa7', 's'), 'tongue': ('tongue drum', '#7b5cd6', 'P'), 'tom': ('tuned toms (bass)', '#2f6fd0', 'v')}
PERC = ['gong', 'crash1', 'crash2', 'hat', 'snare', 'kick']
freq_of = {h['key']: h['freq'] for h in log['hits']}

def kind(key):
    return key.split(':')[0]

def ypos(key):
    if key in PERC:
        return 21 + (len(PERC) - 1 - PERC.index(key)) * 3.0
    return float(midi(freq_of[key]))

fig = plt.figure(figsize=(24, 13), dpi=110)
ax = fig.add_axes([0.055, 0.30, 0.935, 0.65])
for t0, t1, label in [(0, 5, 'intro'), (5, 15, 'theme'), (15, 30, 'groove'), (30, 40, 'build + climax (gong 37.5 s)'), (40, 45, 'resolution')]:
    ax.axvspan(t0, t1, color='#000000', alpha=0.035 if int(t0 / 5) % 2 else 0.0, lw=0)
    ax.text((t0 + t1) / 2, 103.2, label, ha='center', va='center', fontsize=12, color='#333333')
for t in np.arange(0, 45.01, 2.5):
    ax.axvline(t, color='#999999', lw=0.5, alpha=0.5)

seen = set()
for n in log['score']:
    ax.plot(n['t'], ypos(n['key']), marker='s', ms=9.5, mfc='none', mec='#222222', mew=0.9, ls='none',
            label='score (what was written)' if 'score' not in seen else None)
    seen.add('score')
for h in log['hits']:
    k = kind(h['key'])
    name, color, marker = INST.get(k, ('drum kit, cymbals, gong', '#c0392b', 'o'))
    ax.plot(h['t'], ypos(h['key']), marker=marker, ms=3.0 + 0.55 * h['vn'], color=color, ls='none', alpha=0.9,
            label=('collision: ' + name) if name not in seen else None)
    seen.add(name)

stair = sorted([h for h in log['hits'] if h['key'].startswith('stair')], key=lambda h: h['t'])
ax.plot([h['t'] for h in stair], [ypos(h['key']) for h in stair], color='#c23ac2', lw=0.9, alpha=0.5)

pitch_ticks = list(range(41, 100, 1))
major = [m for m in pitch_ticks if NAMES[m % 12] in ('D', 'F', 'A')]
ax.set_yticks([21 + i * 3.0 for i in range(len(PERC))] + major)
ax.set_yticklabels([p for p in reversed(PERC)] + [f"{NAMES[m % 12]}{m // 12 - 1}" for m in major], fontsize=8)
ax.set_ylim(19.5, 105)
ax.set_xlim(-0.3, 45.3)
ax.set_title(f"Score vs. detected collisions: {sum(1 for r in log['rows'] if r['hit'] is not None)}/{len(log['score'])} notes struck, "
             f"{log['extra']} unscored instrument hits (marker size = impact speed)", fontsize=15)
ax.legend(loc='upper left', bbox_to_anchor=(0.0, 0.955), fontsize=9.5, ncol=4, framealpha=0.92)

ax2 = fig.add_axes([0.055, 0.06, 0.935, 0.18])
errs = [(r['t'], r['err'] * 1000) for r in log['rows'] if r['err'] is not None]
ax2.axhline(0, color='#888888', lw=0.7)
found = [r for r in lp if r['ms'] is not None]
ax2.plot([r['t'] for r in found], [r['ms'] for r in found], '.', ms=6, color='#888888', label='audio onset in orchestra.wav minus collision time (linear-prediction detector)')
ax2.plot([e[0] for e in errs], [e[1] for e in errs], '.', ms=7, color='#c0392b', label='collision time minus score time (simulation)')
worst = max(abs(e[1]) for e in errs)
worst_audio = max(abs(r['ms']) for r in found)
ax2.set_xlim(-0.3, 45.3)
ax2.set_ylim(-1.3, 1.3)
ax2.set_xlabel('time (s)')
ax2.set_ylabel('offset (ms)')
ax2.set_title(f"worst collision timing error {worst:.3f} ms     |     worst audio-onset offset {worst_audio:.3f} ms ({len(found)} of {len(lp)} strike instants detectable in the mix)", fontsize=12)
ax2.legend(loc='lower left', fontsize=9, ncol=2)
out = os.path.join(ROOT, 'score_vs_collisions.png')
fig.savefig(out)
print(out, 'worst sim', worst, 'worst audio', worst_audio)
