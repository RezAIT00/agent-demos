"""anim.py - key-pose tracks with hand-animator timing (holds, anticipation, overshoot, twos/threes)."""
import math
import numpy as np
from core import *
import otter as O

ANG = {'nk', 'sp1', 'sp2', 'hd', 'yaw', 'pitch', 'roll', 't1', 't2', 't3', 'fn_u', 'fn_l', 'ff_u', 'ff_l',
       'hn_t', 'hn_s', 'hn_f', 'hf_t', 'hf_s', 'hf_f', 'ear_n', 'ear_f'}


def ease(name, t):
    t = float(np.clip(t, 0, 1))
    if name == 'lin':
        return t
    if name == 'io':
        return float(ease_io(t, 2.2))
    if name == 'io3':
        return float(ease_io(t, 3.2))
    if name == 'in':
        return t ** 2.2
    if name == 'out':
        return 1 - (1 - t) ** 2.4
    if name == 'snap':
        return 1 - (1 - t) ** 4.0
    if name == 'back':
        return float(back_out(t, 1.9))
    if name == 'hold':
        return 0.0 if t < 1.0 else 1.0
    if name == 'late':
        return t ** 4.0
    return t


def lerp_ang(a, b, t):
    d = ((b - a + 180.0) % 360.0) - 180.0
    return a + d * t


class Track:
    """keys: list of (time_s, dict_of_changes, ease_into_this_key)."""

    def __init__(self, base, keys):
        self.t = []
        self.p = []
        self.e = []
        cur = dict(base)
        for (t, ch, e) in keys:
            cur = dict(cur)
            cur.update(ch)
            self.t.append(t)
            self.p.append(cur)
            self.e.append(e)

    def at(self, t):
        if t <= self.t[0]:
            return dict(self.p[0])
        if t >= self.t[-1]:
            return dict(self.p[-1])
        i = int(np.searchsorted(self.t, t, side='right') - 1)
        a, b = self.p[i], self.p[i + 1]
        u = (t - self.t[i]) / (self.t[i + 1] - self.t[i])
        w = ease(self.e[i + 1], u)
        out = dict(a)
        for k, va in a.items():
            vb = b[k]
            if isinstance(va, (int, float, np.floating)) and isinstance(vb, (int, float, np.floating)) and not isinstance(va, bool):
                if k in ANG:
                    out[k] = lerp_ang(va, vb, w)
                else:
                    out[k] = va + (vb - va) * w
            elif isinstance(va, tuple) and isinstance(vb, tuple) and len(va) == len(vb) and all(isinstance(x, (int, float)) for x in va):
                out[k] = tuple(x + (y - x) * w for x, y in zip(va, vb))
            else:
                out[k] = va if w < 1.0 else vb
        return out


def blink_curve(t, t0, dur=0.22, hold=0.08):
    """real anime blink: fast close, hold on the closed frame, slower open."""
    x = t - t0
    if x < 0 or x > dur + hold:
        return 1.0
    c = dur * 0.35
    if x < c:
        return 1 - ease('snap', x / c) * 0.86
    if x < c + hold:
        return 0.0
    y = (x - c - hold) / max(1e-6, dur - c)
    return 0.0 + ease('out', y) if y < 1 else 1.0


def ear_flick(t, t0, amp=18.0, dur=0.28):
    x = t - t0
    if x < 0 or x > dur:
        return 0.0
    u = x / dur
    return amp * math.sin(u * math.pi) * (1 - 0.3 * u) * (1 if u < 0.6 else -0.35 * math.sin((u - 0.6) / 0.4 * math.pi))
