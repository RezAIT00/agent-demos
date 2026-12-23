"""Writes audio/mix_slow.py from audio/mix.py: every change for the slow film in one list, the fast mix stays untouched. python audio/make_slow.py"""
import os; H = os.path.dirname(os.path.abspath(__file__)); s = open(os.path.join(H, "mix.py"), encoding="utf-8").read()
def sub(a, b, n=1):
    global s; assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)
sub('"""The full mix. python audio/mix.py [flight.json] -> audio/out/mix.wav', '"""SLOW FILM (112.6 s). Made by audio/make_slow.py out of audio/mix.py: change it there. python audio/mix_slow.py [flight.json] -> audio/out_slow/mix.wav')
sub('os.path.join(R, "flight", "flight.json"); OUT = os.path.join(H, "out")', 'os.path.join(R, "slow", "flight_slow.json"); OUT = os.path.join(H, "out_slow")')
sub('F = Film(FL); m = Mix(F);', '''class Slow(Mix):
    def spot(s, name, i, cc, p, f0, f1, level, ref=30., roll=1., fade=(.5, .9), lo=60, hi=None, rate=1., near=False, at=None, steady=False, **k):
        """a recording that would end inside its (now longer) window starts earlier"""
        if at is None and not near and not steady: n = int((s.f.T(f1) - s.f.T(f0) + sum(fade) / 2) * SR); x = s.clip(i, lo, hi, rate); e = signal.fftconvolve((x ** 2).sum(1), np.ones(SR // 5) / (SR // 5), "same"); at = min(max(0, int(e.argmax()) - .35 * n), max(0, len(x) - n)) / SR
        Mix.spot(s, name, i, cc, p, f0, f1, level, ref, roll, fade=fade, lo=lo, hi=hi, rate=rate, near=near, at=at, steady=steady, **k)
    def air(s, name, i, level, lo, hi, gain, seed):
        """wind all round the ring: pieces of 6-10 s from changing places, some backwards, long cross-fades, so that a 13 s recording has no period in 112 s"""
        x = s.clip(i, lo, hi); g = np.random.default_rng(seed); c = 2 * SR; u = np.sin(np.linspace(0, np.pi / 2, c))[:, None]; L = s.f.L; out = np.zeros((0, 2)); ref = np.sqrt((x ** 2).mean())
        while len(out) < L + c:
            n = int(min(g.uniform(6, 10), len(x) / SR - .1) * SR); a = int(g.integers(0, len(x) - n)); y = x[a:a + n][::g.choice((1, -1))]; y = y * ref / np.sqrt((y ** 2).mean()); out = np.concatenate([out[:-c], out[-c:] * u[::-1] + y[:c] * u, y[c:]]) if len(out) else y
        out = out[:L + c]; y = out[:L].copy(); y[:c] = out[:c] * u + out[L:] * u[::-1]; t = np.arange(0, L, 480) / SR; s.put("air", 0., y * db(level + 23 + np.interp(np.arange(L) / SR, t, gain(t)))[:, None]); s.note(i, name, 0., until=round(s.f.sec, 2), level=level)
F = Film(FL); m = Slow(F);''')
# wind: softer, less hiss
sub('''(("air, low body", "376535", -31, 30, 500, .9), ("air, rush", "376535", -34, 300, 5000, 1.25), ("air, hiss of speed", "454092", -38, 1500, 14000, 1.7)): bed(name, i, 1, 1800, lvl, (0, 0), "air", lo, hi, gain=lambda t, k=lawn: np.clip(20 * k * np.log10(lv(t) / 130), -26, 7) + under(t))''',
    '''(("air, low body", "376535", -32, 30, 500, .9), ("air, rush", "376535", -36, 300, 4000, 1.25), ("air, hiss of speed", "454092", -42, 1500, 9000, 1.7)): m.air(name, i, lvl, lo, hi, lambda t, k=lawn: np.clip(20 * k * np.log10(lv(t) / 130), -26, 6) + under(t), len(name))''')
# whooshes: longer, softer, darker
sub('hit("dive into the first gap", J[0], 118, -16, .7, dur=5, pre=2, fade=(1.4, 2), lo=28, bus="whoosh")', 'hit("dive into the first gap", J[0], 118, -18.5, .7, dur=6.4, pre=2.6, fade=(1.9, 2.8), lo=28, hi=4500, bus="whoosh")')
sub('-19 - 2 * (f == 603), (.72, .8, .66)[k % 3], pan=(-.35, .35)[k % 2], dur=4.2, pre=1.5, fade=(1.1, 1.8), lo=28, bus="whoosh")', '-21.5 - 2 * (f == 603), (.72, .8, .66)[k % 3], pan=(-.35, .35)[k % 2], dur=6, pre=2.3, fade=(1.8, 2.7), lo=28, hi=4000, bus="whoosh")')
# events on the picture
sub('spot("geyser bursts", "222642", "is", (-28, 800, 66), 534, 580, -17, 50, near=True, lo=40)', 'spot("geyser bursts", "222642", "is", (-28, 800, 66), 534, 580, -17, 50, at=.72 - (T(536) - T(534) + .125), fade=(.25, .9), lo=40)')
sub('spot("horse", "475483", "is", (94, 618, 2), 560, 590, -25, 60)', 'spot("horse", "475483", "is", (94, 618, 2), 560, 590, -25, 60, near=True, fade=(.1, .3))')
sub('spot("balloon burner", "652482", "ke", (113, 739, 28), 1304, 1340, -15, 30)', 'spot("balloon burner", "652482", "ke", (113, 739, 28), 1304, 1340, -16.5, 30, hi=7000)')
sub('hop = np.arange(T(1062), T(1106), .47)', 'hop = [T(f) for f in np.arange(1062, 1106, 14.7)]        # one stride of the animals is 14.7 scene frames')
sub('sec=s_, fade=(.005, .15), pre=.03)', 'sec=s_, fade=(.005, .15), pre=.03); hit("kangaroo lands", "504626", None, -27, 1.05 - .04 * (j % 2), pan=(.5, -.4, .2)[j % 3], dur=.35, lo=40, hi=2000, sec=T(1067.6 + 14.7 * j), fade=(.005, .15), pre=.03)')
sub('bed("past the cut harbour", "634225", 1184, 1202, -22, (.25, .4), hi=2200)', 'bed("past the cut harbour", "634225", 1184, 1202, -22, (.25, .4), hi=2200); hit("into the harbour water", "442773", 1184, -25, dur=2., pre=.1, fade=(.03, .8), hi=1600)')
# music hangs on the slam
sub('ECL = 59.13 if abs(T(1523.7) - 59.13) < .4 else T(1523.7)', 'ECL = T(1752) - 13.27')
sub('ride = np.clip(-.45 * (e_ - np.median(e_)), -4, 5); mus *= db(np.interp(tt, (np.arange(len(e_)) + .5) * .5, ride))[:, None]',
    '''te = (np.arange(len(e_)) + .5) * .5; ride = np.clip(-.45 * (e_ - np.median(e_[(te > T(1752) - 72.4) | (te < 4.6)])), -4, 5); mus *= db(np.interp(tt, te, ride))[:, None]      # middle level of the part the fast film uses
lands = [(0, 0), (T(118), -1), (T(200), -3.5), (T(575), -3.5), (T(640), .5), (T(753), 1), (T(800), 2.5), (T(890), 2.5), (T(950), 0), (F.sec, 0)]; mus *= db(np.interp(tt, *zip(*lands)))[:, None]                             # the 38 s that are new come from a broad, loud part: held back, so the film still grows; the quiet part over the canyon comes up''')
sub('hit=-2.5, whoosh=-2.5,', 'hit=-2.5, whoosh=-3.5,')
# quieter backgrounds come up where the slower flight leaves room; land exits stay filled
for a, b in (('"524526", 165, 300, -35)', '"524526", 165, 300, -30.5)'), ('255, 303, -27, 25, steady=True, lo=150)', '255, 303, -25, 25, steady=True, lo=150)'), ('"517683", 340, 440, -39)', '"517683", 340, 456, -33.5)'), ('330, 452, -29, 170', '330, 454, -27, 170'), ('350, 404, -21, 20, steady=True)', '350, 430, -20.5, 20, steady=True, fade=(.5, 1.8))'), ('"852882", 545, 603, -34)', '"852882", 545, 603, -29.5)'), ('"658098", 690, 752, -37)', '"658098", 690, 756, -32)'),
             ('"852882", 751, 903, -33)', '"852882", 751, 906, -30)'), ('776, 872, -20, 55, steady=True, lo=40, fade=(1.5, 1.8))', '776, 884, -20, 55, steady=True, lo=40, fade=(1.5, 2.4))'), ('"415019", 960, 1012, -37)', '"415019", 960, 1056, -31.5)'), ('1008, 1053, -29, 200', '1008, 1056, -27, 200'), ('"270993", 1053, 1112, -31)', '"270993", 1050, 1114, -29)'), ('"266339", 1106, 1190, -29)', '"266339", 1106, 1190, -26.5)'), ('"818986", 1234, 1356, -31', '"818986", 1230, 1358, -29'), ('"524526", 1354, 1412, -36)', '"524526", 1354, 1412, -32)')): sub(a, b)
# nothing sharp: these stood out between 2.5 and 12 kHz
for a, b in (('914, 950, -19, 20, near=True)', '914, 950, -23, 20, near=True, hi=4500)'), ('910, 954, -20, 22, steady=True, hi=5000)', '910, 954, -21, 22, steady=True, hi=4000)'), ('640, 676, -17, 22, steady=True)', '640, 676, -18, 22, steady=True, hi=7500)'), ('"442773", 640, -15, dur=2.5, pre=.12)', '"442773", 640, -16, dur=2.5, pre=.12, hi=7000)'), ('1206, 1236, -20, 12)', '1206, 1236, -23, 12, hi=7000)'), ('944, 1016, -23, 45)', '944, 1016, -25, 45, hi=7500)'), ('308, 342, -20, 18, steady=True, lo=200)', '308, 342, -22, 18, steady=True, lo=200, hi=7500)'), ('128116", "is", (-226, 800, 18), 456, 512, -26, 60, steady=True)', '128116", "is", (-226, 800, 18), 456, 512, -27, 60, steady=True, hi=7000)')): sub(a, b)
sub("MUSIC = -17.", "MUSIC = -17.7")
for a, b in (('fade=(.25, .9), lo=40)', 'fade=(.25, .9), lo=40, hi=7500)'), ('520, 585, -25, 60, steady=True)', '520, 585, -26, 60, steady=True, hi=7000)'), ('474, 562, -15, 34, steady=True, lo=40, fade=(1.2, 1.5))', '474, 562, -15.5, 34, steady=True, lo=40, hi=8500, fade=(1.2, 1.5))'), ('800, 852, -23, 30, steady=True)', '800, 852, -24, 30, steady=True, hi=7500)'), ('804, 850, -20, 28)', '804, 850, -21, 28, hi=7000)'), ('steady=True, lo=40, fade=(1.5, 2.4))', 'steady=True, lo=40, hi=8500, fade=(1.5, 2.4))'), ('238, 300, -30, 50, steady=True)', '238, 302, -27, 50, steady=True)')): sub(a, b)
open(os.path.join(H, "mix_slow.py"), "w", encoding="utf-8").write(s); print("mix_slow.py written", len(s))
