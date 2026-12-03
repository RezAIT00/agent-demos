"""Measure flashes per second on an encoded video (WCAG 2.x definitions).

general flash : a pair of opposing relative-luminance changes of >= 0.10 where the darker state is < 0.80
red flash     : a pair of opposing changes involving saturated red (R/(R+G+B) >= 0.8, d((R-G-B)*320) > 20)
area          : the strict test asks for >= 25 % of ANY 10-degree window (341x256 on a 1024x768 screen,
                i.e. 640x480 of a 1920x1080 frame shown 1024 wide); the loose one for >= 25 % of the whole frame.
This is my own implementation, not a certified Harding / PEAT analyser.

Three readings, strictest first: per pixel with no simultaneity (counts moving detail, so an upper bound),
net area swinging together, and the average of an area.

    python flashcheck.py out/film.mp4 [v]
"""
import subprocess
import sys

import numpy as np

W, H, FPS = 480, 270, 24


def frames(path):
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=%d:%d:flags=area:in_color_matrix=bt709:in_range=tv,format=rgb24' % (W, H),
           '-f', 'rawvideo', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    n = W * H * 3
    while True:
        buf = p.stdout.read(n)
        if len(buf) < n:
            break
        yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)


def linear(img):
    x = img.astype(np.float32) / 255.0
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def transitions(series, thresh, gate):
    """per-pixel zig-zag detector: +1 / -1 at the frame where the swing from the last extremum passes thresh."""
    T = len(series)
    out = np.zeros((T, H, W), np.int8)
    lo = series[0].copy()
    hi = series[0].copy()
    lo_i = np.zeros((H, W), np.int32)
    hi_i = np.zeros((H, W), np.int32)
    state = np.zeros((H, W), np.int8)
    for t in range(1, T):
        v = series[t]
        m = v < lo
        lo = np.where(m, v, lo)
        lo_i = np.where(m, t, lo_i)
        m = v > hi
        hi = np.where(m, v, hi)
        hi_i = np.where(m, t, hi_i)
        up = (v - lo >= thresh) & (state != 1) & gate(lo_i, t)
        dn = (hi - v >= thresh) & (state != -1) & gate(hi_i, t)
        out[t][up] = 1
        out[t][dn] = -1
        state[up] = 1
        state[dn] = -1
        # after a transition (or while continuing in its direction) restart the opposite extremum here
        r = up | ((state == 1) & (v >= hi))
        hi = np.where(r, v, hi)
        hi_i = np.where(r, t, hi_i)
        lo = np.where(r, v, lo)
        lo_i = np.where(r, t, lo_i)
        r = dn | ((state == -1) & (v <= lo))
        lo = np.where(r, v, lo)
        lo_i = np.where(r, t, lo_i)
        hi = np.where(r, v, hi)
        hi_i = np.where(r, t, hi_i)
    return out


def window_fracs(mask, win, stride):
    """fraction of True pixels in every window of a frame."""
    wh, ww = win
    I = np.zeros((H + 1, W + 1), np.int32)
    I[1:, 1:] = mask.cumsum(0, dtype=np.int32).cumsum(1, dtype=np.int32)
    ys = np.arange(0, H - wh + 1, stride[0])
    xs = np.arange(0, W - ww + 1, stride[1])
    s = I[np.ix_(ys + wh, xs + ww)] - I[np.ix_(ys, xs + ww)] - I[np.ix_(ys + wh, xs)] + I[np.ix_(ys, xs)]
    return (s / float(wh * ww)).ravel()


def analyse(ev, win, stride, area=0.25):
    """Count flashes pixel by pixel inside every 1 s span, then ask how many flashes per second at least
    `area` of some window experienced.  A swing up and the swing back down is one flash.  Pixels need not
    flash in the same frame, so this errs on the high side."""
    T = len(ev)
    c = np.zeros((T + 1, H, W), np.int16)
    np.cumsum(ev != 0, axis=0, out=c[1:], dtype=np.int16)
    per_sec = np.zeros(T, int)
    for t in range(T):
        n = c[min(t + FPS, T)] - c[t]
        k = 0
        while (n >= k + 1).mean() >= area * (win[0] * win[1]) / (H * W) and window_fracs(n >= k + 1, win, stride).max() >= area:
            k += 1
        per_sec[t] = k
    worst = int(per_sec.argmax())
    return int(per_sec.max()), worst, per_sec


def concurrent(ev, win, stride, area=0.25):
    """WCAG's wording: the area must swing together.  A swing is registered for a window when the NET area
    (share of pixels crossing the threshold upwards minus share crossing downwards, within a 2-frame step)
    reaches `area`; opposite swings must alternate.  Netting stops moving detail, where as many pixels
    brighten as darken, from counting as a flash."""
    T = len(ev)
    reg = None
    for t in range(T):
        a = max(t - 1, 0)
        u = window_fracs((ev[a:t + 1] == 1).any(0), win, stride)
        d = window_fracs((ev[a:t + 1] == -1).any(0), win, stride)
        if reg is None:
            reg = np.zeros((T, len(u)), bool)
            last = np.zeros(len(u), int)
        hit_u = (u - d >= area) & (last != 1)
        hit_d = (d - u >= area) & (last != -1)
        reg[t] = hit_u | hit_d
        last = np.where(hit_u, 1, np.where(hit_d, -1, last))
    c = np.cumsum(np.vstack([np.zeros((1, reg.shape[1]), int), reg.astype(int)]), axis=0)
    per_sec = np.array([(c[min(t + FPS, T)] - c[t]).max() for t in range(T)])
    return int(per_sec.max()), int(per_sec.argmax()), per_sec


def window_means(stack, win=(120, 160), stride=(15, 20)):
    """(T, nwindows) mean value of every 10-degree window."""
    out = []
    wh, ww = win
    ys = np.arange(0, H - wh + 1, stride[0])
    xs = np.arange(0, W - ww + 1, stride[1])
    for f_ in stack:
        I = np.zeros((H + 1, W + 1))
        I[1:, 1:] = f_.cumsum(0, dtype=np.float64).cumsum(1)
        s = I[np.ix_(ys + wh, xs + ww)] - I[np.ix_(ys, xs + ww)] - I[np.ix_(ys + wh, xs)] + I[np.ix_(ys, xs)]
        out.append((s / (wh * ww)).ravel())
    return np.array(out)


def spans(starts):
    """second-long windows over the limit, merged into time ranges."""
    out = []
    for i in sorted(set(int(v) for v in starts)):
        if out and i <= out[-1][1]:
            out[-1][1] = max(out[-1][1], i + FPS)
        else:
            out.append([i, i + FPS])
    return ', '.join('%.1f-%.1f s' % (a / FPS, b / FPS) for a, b in out)


def frame_mean_flashes(series, thresh=0.10):
    """the blunt measure: flashes of the whole-frame average."""
    ref, state, ev = series[0], 0, []
    for t, v in enumerate(series):
        if state >= 0 and v > ref and state == 1:
            ref = v
        if state <= 0 and v < ref and state == -1:
            ref = v
        if v - ref >= thresh and state != 1:
            state, ref = 1, v
            ev.append(t)
        elif ref - v >= thresh and state != -1:
            state, ref = -1, v
            ev.append(t)
        elif state == 0:
            ref = min(ref, v)
    best = max([sum(1 for e in ev if a <= e < a + FPS) for a in range(len(series))] or [0])
    return best // 2, ev


def main(path):
    lum, red, sat = [], [], []
    for img in frames(path):
        x = linear(img)
        lum.append((0.2126 * x[:, :, 0] + 0.7152 * x[:, :, 1] + 0.0722 * x[:, :, 2]).astype(np.float32))
        s = x.sum(2)
        sat.append((x[:, :, 0] / np.maximum(s, 1e-5) >= 0.8) & (s > 0.02))
        red.append((np.maximum(x[:, :, 0] - x[:, :, 1] - x[:, :, 2], 0) * 320).astype(np.float32))
    lum = np.array(lum)
    red = np.array(red)
    sat = np.array(sat)
    T = len(lum)
    print('%d frames analysed (%.2f s)' % (T, T / FPS))
    yy, xx = np.mgrid[0:H, 0:W]

    def gate_lum(i0, t):
        return np.minimum(lum[i0, yy, xx], lum[t]) < 0.8

    def gate_red(i0, t):
        return sat[i0, yy, xx] | sat[t]

    ev = transitions(lum, 0.10, gate_lum)
    evr = transitions(red, 20.0, gate_red)
    results = {}
    print('-- pixel by pixel, no simultaneity required (stricter) --')
    for label, e in (('general', ev), ('red', evr)):
        for aname, win, stride in (('whole frame (>=25%)', (H, W), (1, 1)), ('any 10-degree window', (120, 160), (15, 20))):
            n, worst, per_sec = analyse(e, win, stride)
            results[(label, aname)] = (n // 2, worst)
            print('%-7s %-22s peak %d flashes in a second (%d luminance swings, second starting %.2f s)' % (label, aname, n // 2, n, worst / FPS))
            if len(sys.argv) > 2:
                bad = np.flatnonzero(per_sec // 2 > 3)
                if len(bad):
                    print('    over 3/s within:', spans(bad))
    print('-- net area swinging together (WCAG "concurrent") --')
    for label, e in (('general', ev), ('red', evr)):
        for aname, win, stride in (('whole frame (>=25%)', (H, W), (1, 1)), ('any 10-degree window', (120, 160), (15, 20))):
            n, worst, per_sec = concurrent(e, win, stride)
            results[(label, aname, 'concurrent')] = (n // 2, worst)
            print('%-7s %-22s peak %d flashes in a second (%d swings, second starting %.2f s)' % (label, aname, n // 2, n, worst / FPS))
            if len(sys.argv) > 2:
                bad = np.flatnonzero(per_sec // 2 > 3)
                if len(bad):
                    print('    over 3/s within:', spans(bad))
    print('-- average of each 10-degree window (area flash, motion averages out) --')
    wm = window_means(lum)
    best, at, over = 0, 0.0, []
    for j in range(wm.shape[1]):
        n_, ev_ = frame_mean_flashes(wm[:, j])
        if n_ > best:
            best = n_
            at = next(a for a in range(T) if sum(1 for e in ev_ if a <= e < a + FPS) // 2 == n_) / FPS
        for a in range(T):
            if sum(1 for e in ev_ if a <= e < a + FPS) // 2 > 3:
                over.append(a)
    results['window_mean'] = (best, at)
    print('general any window mean      peak %d flashes in a second (second starting %.2f s)' % (best, at))
    if len(sys.argv) > 2 and over:
        print('    over 3/s within:', spans(over))
    rm = window_means(red * sat)
    best = 0
    for j in range(rm.shape[1]):
        best = max(best, frame_mean_flashes(rm[:, j], 20.0)[0])
    results['window_mean_red'] = (best, 0)
    print('red     any window mean      peak %d flashes in a second' % best)
    mean = lum.reshape(T, -1).mean(1)
    n, ev_ = frame_mean_flashes(mean)
    print('whole-frame average luminance: peak %d flashes in a second; swings at %s' % (n, ', '.join('%.2f' % (i / FPS) for i in ev_)))
    print('largest single-frame jump in average luminance %.3f at %.2f s' % (np.abs(np.diff(mean)).max(), (np.abs(np.diff(mean)).argmax() + 1) / FPS))
    return results


if __name__ == '__main__':
    main(sys.argv[1])
