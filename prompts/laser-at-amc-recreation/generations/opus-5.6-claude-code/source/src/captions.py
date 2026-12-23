"""Titles and captions: Red Hat Display (OFL), set by skia as outlines, fitted to measured boxes, drawn into the HDR image so bloom, glass and light act on them.
Boxes are in 1280-px reference units: (text, x0, x1, cap top, cap bottom)."""
from engine import *
import skia, cv2
TF = skia.Typeface.MakeFromFile(ROOT + '/assets/fonts/RedHat.ttf')
CAP = dict(
 LIGHT=([('LIGHT', 0, 615, 0, 121)], .085),
 BRILL=([('BRILLIANT', 32, 360, 17, 47), ('BRIGHTNESS', 178, 582, 71, 101)], -.040),
 COLOR=([('UNBELIEVABLE', 17, 480, 16, 46), ('COLOR', 47, 253, 62, 92)], -.040),
 STUN=([('STUNNING', 734, 1060, 422, 453), ('CONTRAST', 912, 1262, 466, 497)], -.040),
 ECO=([('ECO-MINDED', 17, 415, 31, 62), ('TECHNOLOGY', 135, 550, 80, 111)], -.040))
def outline(t):
    f = skia.Font(TF, 200); g = f.textToGlyphs(t); w = f.getWidths(g); p = skia.Path(); x = 0
    for a, b in zip(g, w):
        q = f.getPath(a)
        if q: q.offset(x, 0); p.addPath(q)
        x += b + 7.
    return p, skia.Font(TF, 200).getPath(skia.Font(TF, 200).textToGlyphs('H')[0]).getBounds()
class Captions:
    def __init__(s, e):
        s.e = e; s.k = e.w / 1280.; s.tex = {}; s.draw_ = e.fs("""uniform sampler2D t,b;uniform vec2 off,ctr,sweep;uniform float sc,op,gl,sw,fr,l2,ly,wx;uniform vec3 col,gcol,scol;uniform vec2 box;
void main(){vec2 p=vec2(uv.x,1.-uv.y)*vec2(1280.,1280.*res.y/res.x);vec2 q=(p-off-ctr)/sc+ctr;vec2 u=q/box;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){o=vec4(0);return;}u.y=1.-u.y;float a=texture(t,u).r;vec2 d=vec2(fr/box.x,0.);float ar=texture(t,u-d).r,ab=texture(t,u+d).r;vec4 bl=texture(b,u);
 float op_=op*(q.y>ly?l2:1.)*smoothstep(-45.,45.,q.x-wx-(q.y<60.?70.:0.));float s1=exp(-pow((q.x-sweep.x)/sweep.y,2.))*sw;vec3 c=col*vec3(ar,a,ab)*(1.+s1*.6)+scol*s1*(a*.5+bl.g*1.0)+gcol*gl*(bl.r*.55+bl.g*.6);float al=max(a,max(ar,ab));o=vec4(c*op_,al*op_*.94);}""")
        for k, (L, w) in CAP.items(): s.make(k, L, w)
    def make(s, key, L, wt):
        e = s.e; k = s.k; W = int(1280 * k); H = int(max(l[4] for l in L) * k + 60 * k); W2 = int((max(l[2] for l in L) + 90) * k); pad = 60 * k if key == 'LIGHT' else 0.; sf = skia.Surface(W2, int(H + pad)); c = sf.getCanvas(); c.clear(0)
        for t, x0, x1, y0, y1 in L:
            p, H_ = outline(t); B = p.computeTightBounds(); sw = (y1 - y0) * wt * k; sy = ((y1 - y0) * k - sw) / (H_.bottom() - H_.top()); sx = ((x1 - x0) * k - sw) / (B.right() - B.left()); m = skia.Matrix(); m.setScale(sx, sy); m.postTranslate(x0 * k + sw / 2 - B.left() * sx + pad, y1 * k - sw / 2 + pad); p.transform(m); c.drawPath(p, skia.Paint(Color=0xFFFFFFFF, AntiAlias=True)); c.drawPath(p, skia.Paint(Color=0xFFFFFFFF, AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=abs(sw), StrokeJoin=skia.Paint.kMiter_Join, BlendMode=skia.BlendMode.kSrcOver if sw > 0 else skia.BlendMode.kClear))   # negative weight thins the strokes
        a = sf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)[..., 3].astype('f4') / 255; b = np.dstack([cv2.GaussianBlur(a, (0, 0), 3.5 * k), cv2.GaussianBlur(a, (0, 0), 11. * k), a]); s.tex[key] = (s.up(a[..., None]), s.up(b), np.array([a.shape[1] / k, a.shape[0] / k]), pad / k)
    def up(s, a): t = s.e.tex(a.shape[1], a.shape[0], a.shape[2], 'f2', a[::-1].astype('f2').tobytes()); return t
    def draw(s, dst, key, off=(0, 0), sc=1., op=1., col=(1., .97, .95), glow=0., gcol=(1., .9, .9), sweep=(0, 80), sw=0., scol=(0, 0, 0), fr=0., l2=1., ly=9e3, wx=-9e3):
        if op <= .002: return
        t, b, box, pad = s.tex[key]; s.e.over(); s.draw_(dst, dict(t=t, b=b), off=np.array(off, float) - pad, ctr=np.array([0., 0.]) if key == 'LIGHT' else box / 2, sc=sc, op=op, col=col, gl=glow, gcol=gcol, sweep=np.array(sweep, float), sw=sw, scol=scol, box=box, fr=fr, l2=l2, ly=ly, wx=wx); s.e.opaque()
    def at(s, dst, f):
        """all captions for film frame f (the storm draws its own copy so the glass can cut it)"""
        K = lambda *k: float(keys(f, *k))
        if 61 < f < 139:
            x = K((62, 262), (66, 253), (72, 238), (80, 213), (90, 177), (100, 142), (110, 107), (118, 84), (124, 68), (127, 61), (130, 55), (138, 40)); y = K((62, 222), (66, 217), (72, 207), (80, 185), (90, 168), (100, 140), (110, 123), (118, 111), (124, 108), (127, 120), (130, 208), (134, 460), (138, 900)); w = K((58, 0.), (100, 1.)); A = np.array
            s.draw(dst, 'LIGHT', (x, y), K((62, .985), (127, 1.02)), op=K((61, 0.), (64, 1.), (126, 1.), (134, .9)), col=tuple(A([1.28, 1.06, .98]) * (1 - w) + A([1.30, .98, .60]) * w), glow=K((61, 1.2), (66, .8), (76, .34), (124, .30), (128, .5)), gcol=(1., .62, .52), fr=K((62, 5.), (70, 1.2), (124, .8)))
        if 505 < f < 570:
            o = K((505, .45), (512, .8), (518, 1.), (556, 1.), (567, 0.)); s.draw(dst, 'BRILL', (K((506, -10), (560, 6)), 0), K((506, .985), (566, 1.012)), op=o, col=(1.05, .98, 1.), glow=K((507, 1.), (518, .15), (550, .2), (566, 1.3)), gcol=(1., .35, .75), fr=K((507, 5.), (516, .4), (552, .5), (567, 7.)), sweep=(K((507, -100), (540, 760)), 90), sw=.5, scol=(.9, .3, .8), wx=K((506, 610), (508, 430), (510, 270), (512, 110), (515, -200)))
        if 573 < f < 635.5: s.draw(dst, 'COLOR', (K((573, -6), (635, 5)), 0), K((573, .99), (635, 1.012)), op=K((573, 0.), (580, 1.)), l2=K((575, 0.), (583, 1.)), ly=54., col=(1.06, 1., 1.02), glow=K((574, .9), (582, .22), (604, .25), (634, 1.0)), gcol=(.35, .35, 1.) if f < 600 else (1., .22, .45), fr=K((574, 4.), (582, .6), (604, .8), (634, 2.4)), sweep=(K((573, 0), (620, 560)), 110), sw=.6, scol=(.25, .30, 1.))
        if 635.5 <= f < 683: s.stun(dst, f)
        if 725 < f < 800:
            o = K((726, 0.), (735, .9), (792, 1.), (799, 0.)); s.draw(dst, 'ECO', (K((724, -8), (756, 0), (790, 5), (796, -22), (799, -40)), K((790, 0), (799, 6))), K((724, .992), (790, 1.006), (799, 1.03)), op=o, col=(1.02, .97, .92), glow=K((726, .6), (740, .16), (790, .2), (799, 1.)), gcol=(.6, 1., .55), sweep=(K((728, -80), (790, 620)), 70), sw=.95, scol=(.10, .85, .28), fr=K((724, 2.), (734, .3), (790, .4), (799, 5.)))
    def stun(s, dst, f):
        K = lambda *k: float(keys(f, *k)); s.draw(dst, 'STUN', (K((636, -5), (680, 3), (716, 12)), 0), K((636, .992), (720, 1.02)), op=K((634, 0.), (636, .30), (641, .80), (647, .94), (706, .92), (722, .0)), l2=K((636, 0.), (640, .16), (647, 1.)), ly=460., col=(.96, .86, .92), glow=K((636, .4), (644, .06), (690, .10), (706, .5)), gcol=(1., .55, .85), fr=K((636, 3.), (642, .4), (700, .8), (716, 3.)), sweep=(K((640, 640), (690, 1330)), 80), sw=.55, scol=(.9, .25, .6))
