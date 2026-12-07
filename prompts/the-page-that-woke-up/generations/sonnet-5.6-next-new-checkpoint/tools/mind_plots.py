"""Plot the mind's record of the film (mind/film_trace.json): wakefulness with thresholds, and the loss curves."""
import json
import math
import os

from PIL import Image, ImageDraw, ImageFont

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = os.path.join(root, 'mind')
d = json.load(open(os.path.join(out, 'film_trace.json')))
try:
    font = ImageFont.truetype('segoeui.ttf', 18)
    small = ImageFont.truetype('segoeui.ttf', 14)
except OSError:
    font = small = ImageFont.load_default()
BG, FG, GRID, DIM = (14, 14, 24), (232, 232, 242), (56, 56, 80), (160, 160, 190)
W, H, L, T = 1500, 420, 90, 44
hz = d['sample_hz']


def chart(title, series, ymin, ymax, log=False, marks=True, thresholds=None):
    im = Image.new('RGB', (W + L + 30, H + T + 60), BG)
    g = ImageDraw.Draw(im)
    g.text((16, 10), title, fill=FG, font=font)

    def Y(v):
        if log:
            v = math.log10(max(v, ymin))
            a, b = math.log10(ymin), math.log10(ymax)
        else:
            a, b = ymin, ymax
        return T + H - (min(max(v, a), b) - a) / (b - a) * H

    ticks = [10 ** k for k in range(int(math.log10(ymin)), int(math.log10(ymax)) + 1)] if log else [ymin + (ymax - ymin) * i / 5 for i in range(6)]
    for v in ticks:
        g.line([(L, Y(v)), (L + W, Y(v))], fill=GRID)
        g.text((18, Y(v) - 9), f'{v:g}' if log else f'{v:.1f}', fill=DIM, font=small)
    for s in range(0, 61, 4):
        x = L + s / 60 * W
        g.text((x - 8, T + H + 8), f'{s}s', fill=DIM, font=small)
    if marks:
        for name, s in zip(d['stage_names'], d['stage_times_s']):
            x = L + s / 60 * W
            g.line([(x, T), (x, T + H)], fill=(110, 90, 160), width=1)
            g.text((x + 4, T + 4), f'{name} {s:.2f}s', fill=(200, 185, 240), font=small)
    if thresholds:
        for i, v in enumerate(thresholds):
            for x in range(L, L + W, 14):
                g.line([(x, Y(v)), (x + 6, Y(v))], fill=(255, 150, 110))
            g.text((L + W - 190, Y(v) - 18), f'threshold {i + 1} = {v}', fill=(255, 170, 130), font=small)
    for k, (label, values, colour, width) in enumerate(series):
        pts = [(L + i / hz / 60 * W, Y(v)) for i, v in enumerate(values)]
        g.line(pts, fill=colour, width=width)
        g.line([(L + 8 + k * 320, T + H + 38), (L + 40 + k * 320, T + H + 38)], fill=colour, width=4)
        g.text((L + 48 + k * 320, T + H + 28), label, fill=FG, font=small)
    return im


chart('Wakefulness during the film: each stage opens when it first crosses its threshold',
      [('wakefulness', d['wake'], (255, 196, 90), 3)], 0.0, 6.0, thresholds=d['thresholds']).save(os.path.join(out, 'wakefulness.png'))
chart('Prediction error while it learns online (mean squared, 0.1 s ahead), log scale',
      [('cursor position', d['loss_cursor'], (120, 170, 255), 2), ('its own layout', d['loss_self'], (110, 230, 190), 2)],
      1e-6, 1e0, log=True).save(os.path.join(out, 'loss_curves.png'))
chart('What drives wakefulness: stimulation, learning progress (x10) and how well it knows its own body',
      [('stimulation', d['stimulation'], (244, 114, 182), 2), ('learning progress x10', [v * 10 for v in d['learning_progress']], (255, 196, 90), 2),
       ('self accuracy', d['self_accuracy'], (110, 230, 190), 2)], 0.0, 1.6).save(os.path.join(out, 'drivers.png'))
print('ok', max(d['wake']), min(d['loss_cursor']), max(d['loss_cursor']), max(d['loss_self']))
