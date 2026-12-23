"""Title outlines, drawn from scratch in reference pixels at film frame 1012 -> assets/gen/glyphs.json (closed polylines; holes included)."""
import skia, json, numpy as np, math, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def stroke(p, w, cap=skia.Paint.kButt_Cap, join=skia.Paint.kRound_Join):
    pt = skia.Paint(Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=cap, StrokeJoin=join, StrokeMiter=8); o = skia.Path(); pt.getFillPath(p, o, None, 40.); return skia.Simplify(o)
def P(d): return skia.Path() if d is None else skia.ParsePath.FromSVGString(d) if hasattr(skia, 'ParsePath') else svg(d)
def svg(d):
    t = d.replace(',', ' ').split(); p = skia.Path(); i = 0
    while i < len(t):
        c = t[i]; i += 1; n = dict(M=2, L=2, Q=4, C=6, Z=0)[c]; v = [float(x) for x in t[i:i + n]]; i += n; getattr(p, dict(M='moveTo', L='lineTo', Q='quadTo', C='cubicTo', Z='close')[c])(*v)
    return p
U_ = lambda a, b: skia.Op(a, b, skia.kUnion_PathOp); D_ = lambda a, b: skia.Op(a, b, skia.kDifference_PathOp); RND = skia.Paint.kRound_Cap
def rr(x0, y0, x1, y1, r): p = skia.Path(); p.addRRect(skia.RRect.MakeRectXY(skia.Rect(x0, y0, x1, y1), r, r)); return p
G = {}
G['L'] = svg("M 239 279 L 240.5 171 Q 240.5 158.5 252.5 158.5 Q 265 158.5 264.5 171 L 262.5 259.5 L 345 259.5 L 330 279 Z")
# S: outer minus the two counters, so the corners stay round and the terminals are cut
G['S'] = svg("M 680 159 L 576 159 C 554 159 545.5 168 545.5 187 L 545.5 194 C 545.5 214 554 223.5 576 223.5 L 656 223.5 Q 668 223.5 668 235 L 668 247 Q 668 260 656 260 L 563.5 260 L 577 279 L 660 279 C 682 279 690 269 690 250 L 690 234 C 690 214 681 205.5 660 205.5 L 579 205.5 Q 565 205.5 565 193 L 565 189 Q 565 177.5 579 177.5 L 680 177.5 Q 686 177.5 686 168 Q 686 159 680 159 Z")
G['E'] = svg("M 815 159 L 716 159 Q 698 159 698 176 L 698 262 Q 698 279 716 279 L 819 279 Q 826 279 826 270 Q 826 260.5 819 260.5 L 721 260.5 L 721 223.5 L 787 223.5 Q 794 223.5 794 215 Q 794 206 787 206 L 721 206 L 721 177 L 815 177 Q 822 177 822 168 Q 822 159 815 159 Z")
G['R'] = D_(svg("M 835 278 L 835 172 Q 835 159 849 159 L 946 159 C 972 159 982 168 982 190 C 982 212 973 221.5 950 223 L 936 223.5 L 978 278 L 951 278 L 907 223.5 L 862.5 223.5 L 862.5 278 Z"), svg("M 863 175.5 L 940 175.5 Q 958 175.5 958 191 Q 958 206 940 206 L 863 206 Z"))
G['bar'] = svg("M 439 205.5 L 494 205.5 L 502 223 L 434.5 223 Z")
G['a'] = D_(svg("M 683 391.5 Q 672 391.5 674 381 C 678 356 700 331 728 318 C 742 311.5 752 311 762 311 Q 771 311 771 321 L 771 381 Q 771 391.5 760.5 391.5 Z"), svg("M 750 332 L 744 332 C 730 333 706 350 699.5 368.5 L 735 368.5 C 742 368.5 746 373 746 380 C 746 387 742 391.5 735 391.5 L 735 398 L 757 398 L 757 391.5 Q 750 390 750 381 Z"))
G['m'] = U_(stroke(svg("M 783.5 380.5 L 783.5 344 C 783.5 329 794 322 806 322 C 822 322 835 330 835 346 L 835 380.5"), 22., RND), stroke(svg("M 835 380.5 L 835 346 C 835 330 846 322 860 322 C 876 322 887.5 330 887.5 346 L 887.5 380.5"), 22., RND))
c = skia.Path(); c.addArc(skia.Rect(942 - 30.5, 353 - 31, 942 + 30.5, 353 + 31), 28, 302); G['c'] = stroke(c, 22.5, RND)
G['A1'] = D_(svg("M 604 390 L 616 360 L 621.5 360 L 633 390 L 627 390 L 624.5 383 L 612.5 383 L 610 390 Z"), svg("M 614.2 378 L 618.7 365.5 L 623 378 Z")); G['T1'] = svg("M 630 360 L 655 360 L 655 365.6 L 645.4 365.6 L 645.4 390 L 639.6 390 L 639.6 365.6 L 630 365.6 Z")
def poly(p):
    out = []; m = skia.PathMeasure(skia.Simplify(p), False, 8.)
    while True:
        L = m.getLength()
        if L > 1:
            n = max(int(L / 1.1), 12); q = np.array([(lambda r: (r[0].x(), r[0].y()))(m.getPosTan(L * i / n)) for i in range(n)]); d1 = np.roll(q, -1, 0) - q; d0 = q - np.roll(q, 1, 0); a = np.abs(np.arctan2(d0[:, 0] * d1[:, 1] - d0[:, 1] * d1[:, 0], (d0 * d1).sum(1)))
            keep = [0]; acc = 0.
            for i in range(1, n):
                acc += a[i]
                if acc > .06 or a[i] > .05 or np.hypot(*(q[i] - q[keep[-1]])) > 14: keep.append(i); acc = 0.
            out.append(q[keep].round(3).tolist())
        if not m.nextContour(): break
    return out
if __name__ == '__main__':
    J = {k: poly(v) for k, v in G.items()}; json.dump(J, open(ROOT + '/assets/gen/glyphs.json', 'w')); print({k: [len(c) for c in v] for k, v in J.items()})
    s = skia.Surface(1700, 700); cv = s.getCanvas(); cv.clear(0xFF101010); cv.scale(2, 2); cv.translate(-200, -110)
    for v in G.values(): cv.drawPath(v, skia.Paint(Color=0xFFDDEEFF, AntiAlias=True))
    os.makedirs(ROOT + '/work/v', exist_ok=True)
    s.makeImageSnapshot().save(ROOT + '/work/v/glyphs.png')
