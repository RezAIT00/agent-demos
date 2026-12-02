"""Final soundtrack: Lumina SFX (CC0 field recordings / designed cues) for all effects, wind and environment,
synced to picture, over the code-synthesised score, with synthesised sub-bass reinforcing the two big hits.
-> ../out/audio_final.wav   and ../out/lumina_cue_sheet.txt
"""
import os
import json
import math
import numpy as np
import scipy.signal as sg
import soundfile as sf
import audio as A
from audio import SR, N, DUR, T, F, tt, env_lin, pan, reverb, IR_HALL, IR_ROOM, lp, hp, Bus

SFX_DIR = '../sfx'
CATALOG = {}   # out-name -> lumina catalog id (from lumina_render.sh)
for line in open('lumina_render.sh'):
    p = line.split()
    if len(p) >= 3 and p[0] == 'r':
        CATALOG[p[1]] = p[2]
CATALOG['wind-bed'] = 'howling-wind-loop (spec sfx_specs/wind-bed.json)'

_cache = {}
CUES = []


def load(name):
    if name in _cache:
        return _cache[name]
    x, sr = sf.read(os.path.join(SFX_DIR, name + '.wav'))
    if x.ndim > 1:
        x = x.mean(1)
    if sr != SR:
        g = math.gcd(SR, sr)
        x = sg.resample_poly(x, SR // g, sr // g)
    w = int(0.4 * SR)
    c = np.concatenate([[0], np.cumsum(x ** 2)])
    r = np.sqrt(((c[w:] - c[:-w]) / w).max()) if len(x) > w else np.sqrt((x ** 2).mean())
    x = x * (10 ** (-18 / 20) / max(r, 1e-6))          # loudest 400 ms -> -18 dBFS RMS
    env = np.abs(x)
    k = int(0.003 * SR)
    env = np.convolve(env, np.ones(k) / k, 'same')
    on = int(np.argmax(env > env.max() * 0.12))
    _cache[name] = (x, on / SR)
    return _cache[name]


sfx = Bus()
wind = Bus()
quiet_extra = Bus()


def L(name, t, db=0.0, p=0.0, dur=None, align=True, width=0.0, bus=None, where=''):
    x, on = load(name)
    x = x.copy()
    if dur is not None:
        n = int(dur * SR)
        x = x[:n]
        f = min(len(x), int(0.12 * SR))
        x[-f:] *= np.linspace(1, 0, f)
    start = t - (on if align else 0.0)
    st = pan(x, p)
    if width > 0:  # Haas-style decorrelation for big sources
        d = int(width * 0.012 * SR)
        st[:, 1] = np.concatenate([np.zeros(d), st[:-d, 1]]) if d > 0 else st[:, 1]
    (bus or sfx).add(start, st, 10 ** (db / 20))
    CUES.append((t, name, CATALOG.get(name, '?'), db, where))


def build():
    times = A.build_music_amb()          # fills A.mus, A.amb (synth wind), A.quiet
    ti, t2, ta, tl, tr0 = times['ti'], times['t2'], times['ta'], times['tl'], times['tr0']

    # ---------------- wind / environment
    wx, _ = load('wind-bed')
    reps = int(math.ceil(N / len(wx))) + 1
    wl = np.tile(wx, reps)[:N]
    wenv = env_lin(N, [(0, 0), (1.0, 0.9), (T('s05_power'), 0.8), (T('s06_launch'), 1.0), (T('s08_windup'), 1.0),
                       (T('s08_windup', 0.3), 0.0), (T('s17_pillar', 1.0), 0.0), (T('s18_blown'), 0.35), (T('s19_stand'), 0.9),
                       (T('s20_crane', 2.0), 1.0), (DUR, 0.0)])
    wr = np.roll(wl, int(0.37 * SR))
    wind.add(0, np.stack([wl * wenv, wr * wenv], -1), 10 ** (-3 / 20))
    CUES.append((0.0, 'wind-bed', CATALOG['wind-bed'], -3, 'high-altitude wind bed under the whole film (ducked for the windup/pillar)'))
    L('gust-rock', T('s02_ots') - 0.4, -4, p=-0.3, where='S02 over-the-shoulder gust')
    L('flag-ripple', T('s02_ots') + 0.1, -3, p=-0.4, dur=2.0, where="S02 Ren's scarf flapping")

    # ---------------- S03 Vael: eye opens, lightning crawls
    L('arc-loop', T('s03_vael'), -12, p=-0.5, dur=1.5, align=False, where='S03 lightning crawling on the gauntlet')
    L('arc-snap', F(146), -2, p=-0.4, where="S03 Vael's eye opens (cyan glint)")
    L('arc-conduit', F(146) + 0.25, -8, p=-0.6, where='S03 arc after the glint')

    # ---------------- S04 eye ignites
    L('blade-ignite', F(178), -1, p=0.1, where="S04 Ren's iris ignites")
    L('campfire', F(178), -14, dur=1.0, align=False, where='S04 flame flicker in the eye')

    # ---------------- S05 power up
    L('charge-low', F(218) - 2.05, -6, align=False, where='S04-S05 charge building into the aura burst')
    L('spool-low', T('s05_power') + 0.1, -6, where='S05 stance spool')
    L('cairn-shift', T('s05_power') + 0.6, -7, p=0.2, where='S05 pebbles lifting')
    L('petrol-flare', F(218), -1, width=1.0, where='S05 aura erupts')
    L('rock-pile', F(218), -2, p=-0.2, where='S05 deck cracks under the burst')
    L('campfire', F(218) + 0.15, -7, dur=T('s06_launch') - F(218) + 0.2, align=False, width=0.8, where='S05 aura fire crackle')
    sfx.add(F(218), A.boom(0.6, 1.8, seed=26, sub_from=80, sub_to=38), 10 ** (-9 / 20))

    # ---------------- S06 launch
    tl6 = F(249)
    L('rock-pile', tl6, -1, p=-0.5, where='S06 Ren launch - deck explodes')
    L('rock-pile', tl6 + 0.03, -3, p=0.55, where='S06 Vael launch - deck explodes')
    L('cairn-give', tl6 + 0.05, -2, p=-0.2, where='S06 stone breaking at launch')
    L('supersonic-depart', tl6, -6, width=0.8, where='S06 both fighters blast off')
    L('fragments', tl6 + 0.35, -9, p=0.3, where='S06 stones landing')

    # ---------------- S07 dash
    L('supersonic-pass', T('s07a_dash') - 0.25, -5, p=-0.2, width=0.6, where='S07a Ren dash tracking pass')
    L('campfire', T('s07a_dash'), -12, dur=1.0, align=False, where='S07a flame trail')
    L('rocket-pass', T('s07b_vael') - 0.15, -6, p=0.25, where='S07b Vael charging at camera')
    L('arc-snap', T('s07b_vael') + 0.05, -5, p=0.4, where='S07b lightning')
    L('arc-snap', T('s07b_vael') + 0.42, -7, p=-0.3, where='S07b lightning')
    L('arc-loop', T('s07b_vael'), -11, dur=0.8, align=False, where='S07b crackle bed')

    # ---------------- S09 contact (plays through the silence gate)
    L('steel-parry', F(338), -3, bus=quiet_extra, where='S09 fists touch - the moment before the hit')

    # ---------------- IMPACT 1
    L('quarry', ti, 6, width=1.0, where='S10 IMPACT 1 main hit')
    L('concussion', ti, 3, where='S10 IMPACT 1 pressure crack')
    L('c4-front', ti + 0.02, 0, width=1.0, where='S10-S11 IMPACT 1 pressure front / blast tail')
    sfx.add(ti, A.boom(1.6, 6.0, seed=50), 10 ** (-4 / 20))
    for k in range(8):
        sfx.add(ti + k * 2 / 24, A.lp(A.noise(int(0.06 * SR), 60 + k), 1500) * np.exp(-tt(int(0.06 * SR)) / 0.02) * (0.9 - k * 0.08), 0.5,
                p=(-0.5 if k % 2 else 0.5))

    # ---------------- S11 shockwave over the cloud sea
    tw = T('s11_wave')
    L('sonic-boom', tw + 0.1, -3, width=1.0, where='S11 shock ring tears across the cloud sea')
    L('thunder-roll', tw + 0.3, -3, width=0.8, where='S11 rolling rumble of the shockwave')
    L('tower-debris', tw + 0.45, -4, p=0.25, where='S11 causeway debris thrown out')
    L('cairn-collapse', tw + 1.3, -8, p=-0.3, where='S11 rubble raining')
    L('gust-rock', tw + 0.2, -5, where='S11 blast wind')

    # ---------------- S12 fists grinding
    L('arc-loop', tl, -6, dur=T('s13_orbit') - tl + 0.1, align=False, width=0.5, where='S12 arcs between the fists')
    L('spark-shower', tl + 0.08, -3, p=-0.2, where='S12 spark spray')
    L('spark-shower', tl + 0.85, -6, p=0.3, where='S12 spark spray')
    L('hum-low', tl, -3, dur=T('s13_orbit') - tl + 0.2, align=False, where='S12 energy pressure hum')
    L('heavy-crunch', tl + 0.55, -6, p=0.4, where='S12 gauntlet plates cracking')

    # ---------------- S13 orbit lock-up
    d13 = T('s15_break') - tr0
    L('hum-low', tr0, -4, dur=d13, align=False, width=0.6, where='S13 energy sphere roar (pitched -12 st)')
    L('arc-loop', tr0, -9, dur=min(d13, 3.3), align=False, where='S13 lightning crackle bed')
    L('forked-lightning', tr0 + 0.25, -7, p=0.4, where='S13 lightning strike off the orb')
    L('cairn-collapse', tr0 + 1.0, -7, p=-0.4, where='S13 arena tiles lifting')
    L('gust-rock', tr0, -3, width=0.8, where='S13 shock wind tearing at hair and cloth')
    L('flag-ripple', tr0 + 0.5, -6, p=-0.5, dur=2.2, where='S13 scarf/coat whipping')
    L('spark-shower', tr0 + 2.1, -8, p=0.2, where='S13 sparks')
    L('arc-snap', T('s14_faces') + 0.1, -6, where='S14 split-screen crack line')

    # ---------------- S15 break-through
    tb = T('s15_break')
    L('rock-pile', tb + 0.2, 2, p=-0.3, where="S15 Ren's stomp")
    L('heavy-crunch', tb + 0.2, 0, p=-0.3, where='S15 deck crushed under the stomp')
    L('glass-wall', tb + 0.42, 0, p=0.3, width=0.6, where='S15 gauntlet shatters')
    L('glass-window', tb + 0.45, -3, p=0.5, where='S15 shards')
    L('concussion', tb + 0.42, 2, where='S15 punch breaks through')
    sfx.add(tb + 0.42, A.boom(1.0, 3.0, seed=83), 10 ** (-7 / 20))

    # ---------------- IMPACT 2
    quiet_extra.add(t2 - 0.5, A.reverse_swell(0.5, 84, 8000), 0.8)
    L('alley-blast', t2, 6, width=1.0, where='S16 IMPACT 2 main blast')
    L('quarry-low', t2, 3, width=1.0, where='S16 IMPACT 2 low body (pitched -5 st)')
    L('sonic-boom', t2 + 0.08, 0, width=1.0, where='S16-S17 IMPACT 2 doublet boom')
    L('c4-front', t2 + 0.05, -1, width=1.0, where='S16-S17 IMPACT 2 pressure front')
    sfx.add(t2, A.boom(2.0, 7.0, seed=85, sub_from=110, sub_to=28), 10 ** (-3 / 20))
    for k in range(5):
        sfx.add(t2 + k * 2 / 24, A.lp(A.noise(int(0.06 * SR), 90 + k), 2000) * np.exp(-tt(int(0.06 * SR)) / 0.02) * 0.9, 0.5,
                p=(-0.5 if k % 2 else 0.5))

    # ---------------- S17 pillar of light
    tp = T('s17_pillar')
    L('jet-rumble', tp, -1, dur=T('s18_blown') - tp + 0.6, align=False, width=0.8, where='S17 roar of the light pillar (pitched -4 st)')
    L('thunder-roll', tp + 0.7, -5, width=0.8, where='S17 ring rolling out to the horizon')
    L('forked-lightning', tp + 1.6, -12, p=-0.4, where='S17 distant crackle')

    # ---------------- S18 blown away (slow motion)
    tb18 = T('s18_blown')
    L('glass-shower', tb18, -5, width=0.8, where='S18 gauntlet shards glittering (slowed 0.6x)')
    sfx.add(tb18, A.heartbeat(1.0))
    sfx.add(tb18 + 0.9, A.heartbeat(0.8))

    # ---------------- S19-S20 aftermath
    t19 = T('s19_stand')
    L('campfire', t19, -14, dur=DUR - t19, align=False, where='S19-S20 embers crackling')
    L('flag-ripple', t19 + 0.2, -9, p=-0.3, dur=2.0, where="S19 torn scarf fluttering")
    L('fragments', t19 + 0.3, -9, p=0.4, where='S19 rubble settling')
    L('distant-debris', t19 + 1.1, -8, p=-0.4, where='S19 distant debris falling')
    L('gust-rock', T('s20_crane') + 0.2, -5, width=0.8, where='S20 crane rises into the wind')
    L('blast-roll', DUR - 0.75, -3, width=1.0, where='S20 final low boom as the bars close')
    sfx.add(DUR - 0.62, A.boom(0.8, 2.0, seed=300, sub_from=70, sub_to=32), 10 ** (-8 / 20))

    # ---------------- mix
    music = reverb(A.mus.buf, IR_HALL, 0.32)
    fxs = reverb(sfx.buf, IR_ROOM, 0.1)
    amb = wind.buf + A.amb.buf * 0.25
    mix = music * 0.5 + fxs * 1.0 + amb * 0.5
    gate = env_lin(N, [(0, 1), (T('s08_windup'), 1), (T('s08_windup', 0.22), 0.03), (T('s10_frames') - 0.01, 0.03), (T('s10_frames'), 1), (DUR + 1, 1)])
    mix = mix * gate[:, None]
    mix += reverb(A.quiet.buf + quiet_extra.buf, IR_HALL, 0.25) * 0.9
    return mix


if __name__ == '__main__':
    mix = build()[: int(DUR * SR)]
    m, Lu = A.master(mix)
    print('LUFS', Lu, 'peak', 20 * np.log10(np.abs(m).max()))
    sf.write('../out/audio_final.wav', m.astype(np.float32), SR, subtype='FLOAT')
    with open('../out/lumina_cue_sheet.txt', 'w') as fh:
        fh.write('time_s  frame  file                 lumina_id                                                     gain_dB  use\n')
        for t, name, cid, db, where in sorted(CUES):
            fh.write(f'{t:6.2f}  {int(round(t * 24)):5d}  {name:20s} {cid:62s} {db:+5.1f}  {where}\n')
    print('cues', len(CUES))
