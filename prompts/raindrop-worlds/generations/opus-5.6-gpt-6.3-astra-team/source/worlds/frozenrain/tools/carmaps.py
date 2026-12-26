"""paints the maps of the four car bodies (glass, trim, panel gaps, wheel arches, lamps) from fr_carshape: tex/car_<kind>_a.png (R glass G trim B gap A solid) and _b.png (R head lens G tail lens B glow)"""
import sys, numpy as np, cv2
sys.path.insert(0, "."); import fr_carshape as C
from fr_carshape import S, UW, UH, Y0
Q = 2          # painted at double size
def paint(k):
    c = C.K[k]; L2, W, R, z0 = c["L"]/2, c["W"], c["R"], c["z0"]; s = S*Q; img = {n: np.zeros((UH*Q, UW*Q), np.uint8) for n in ("glass", "trim", "gap", "hole", "head", "tail", "glow")}
    sd = lambda y, z: (np.asarray(y)+Y0, np.asarray(z)); tp = lambda x, y: (np.asarray(y)+Y0, 2.1+np.abs(np.asarray(x))); fr = lambda x, z: (np.abs(np.asarray(x)), 3.1+np.asarray(z)); re = lambda x, z: (1.05+np.abs(np.asarray(x)), 3.1+np.asarray(z))
    px = lambda P: np.round(np.stack(P, -1)*s).astype(np.int32)
    def poly(n, P, v=255): cv2.fillPoly(img[n], [px(P)], v, cv2.LINE_AA)
    def line(n, P, w, v=255, closed=False): cv2.polylines(img[n], [px(P)], closed, v, max(1, int(round(w*s))), cv2.LINE_AA)
    def rnd(n, reg, r):          # round the corners of what stands in a region (rows of the map, metres)
        a = slice(int(reg[0]*s), int(reg[1]*s)); e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2*r*s)|1,)*2); img[n][a] = cv2.morphologyEx(cv2.copyMakeBorder(img[n][a], 200, 200, 200, 200, cv2.BORDER_CONSTANT), cv2.MORPH_OPEN, e)[200:-200, 200:-200]
    y = np.linspace(-L2, L2, 700); zt, zb = C.curve(c["top"], y), C.curve(c["belt"], y); H = zt-zb
    # --- side: glass between the pillars, black gaskets, doors
    a, b = c["dlo"]; m = (y > a) & (y < b) & (H > .10); up = zb+.835*H; lo = np.maximum(zb+.045, 0); hi = np.maximum(up, lo+.004); G = (np.r_[y[m], y[m][::-1]], np.r_[lo[m], hi[m][::-1]]); poly("glass", sd(*G)); rnd("glass", (0, 2.1), .035); e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(.036*s)|1,)*2); t0 = slice(0, int(2.1*s)); img["trim"][t0] = cv2.dilate(img["glass"][t0], e)
    p1, p2 = c["pil"]; bz = lambda q: float(np.interp(q, y, zb)); tz = lambda q: float(np.interp(q, y, up))
    for q, w in ((p1, .085), (p2, .035)):
        if q is not None: line("glass", sd([q, q-.05], [bz(q)-.05, tz(q)+.10]), w, 0)
    wf, wr = c["wy"]; ar = R+.055; th = np.linspace(0, 2*np.pi, 160); g = .0085
    if k != "van":
        d0 = b-.10; line("gap", sd([d0+.03, d0+.05, d0+.02, d0-.10, d0-.13], [bz(d0)-.005, .75, z0+.30, z0+.17, z0+.155]), g); line("gap", sd([p1+.0, p1+.005, p1+.0, p1], [bz(p1)+.0, .7, z0+.3, z0+.155]), g); line("gap", sd([d0-.13, p2+.35], [z0+.155]*2), g)
        aa = np.linspace(.12*np.pi, .62*np.pi, 30); line("gap", sd(np.r_[p2+.02, p2+.00, wr+(ar+.075)*np.cos(aa[::-1])[-22:]], np.r_[bz(p2), bz(p2)-.10, R+(ar+.075)*np.sin(aa[::-1])[-22:]]), g); line("gap", sd([p2+.35, wr+(ar+.075)*np.cos(aa[0])], [z0+.155, R+(ar+.075)*np.sin(aa[0])]), g)
        line("gap", sd(wr-.32+.075*np.cos(th), .80+.075*np.sin(th)), .006, 220, True)
    else:
        line("gap", sd([1.62, 1.66, 1.60, 1.52], [bz(1.6), .8, .55, z0+.12]), g); line("gap", sd([.46, .46], [z0+.12, 1.86]), g); line("gap", sd([.46, 1.52], [z0+.12]*2), g); line("gap", sd([-.62, -.62], [z0+.12, 1.86]), g); line("gap", sd([-2.2, .46], [1.05, 1.05]), .012); line("gap", sd([-.62, .46], [z0+.12]*2), g)
    line("gap", sd([-L2+.30, wr-ar-.04], [z0+.36, z0+.36]), .007, 200); line("gap", sd([wf+ar+.05, L2-.28], [z0+.40, z0+.42]), .007, 200)          # bumper joints
    poly("trim", sd([-L2, L2, L2, -L2], [0, 0, z0+.075, z0+.075]))
    for q in (wf, wr):
        if k in ("suv", "van"): cv2.circle(img["trim"], tuple(px(sd(q, R))), int((ar+.035)*s), 255, -1, cv2.LINE_AA)
        cv2.circle(img["hole"], tuple(px(sd(q, R))), int(ar*s), 255, -1, cv2.LINE_AA); poly("hole", sd([q-ar, q+ar, q+ar, q-ar], [0, 0, R, R]))
    # --- top: windscreen, rear window, roof glass, bonnet and boot lines
    c0, c1 = c["cowl"]
    def pane(y0, y1, x0, x1, n="glass", bulge=.05):          # y0 lower edge, y1 upper edge
        u = np.linspace(0, 1, 31); sg = np.sign(y0-y1); P = (np.r_[u*x0, u[::-1]*x1], np.r_[y0-sg*bulge*u**2, y1-sg*bulge*.6*u[::-1]**2]); return P
    F = [(pane(c0, c1, W*.80, W*(.66 if k != "van" else .78)), .035)]
    if c["back"]: F.append((pane(c["back"][0], c["back"][1], W*.74, W*.62, bulge=.07), .035))
    for P, r in F: poly("trim", tp(*P)); ym = P[1].mean(); poly("glass", tp(P[0]*.955, ym+(P[1]-ym)*.90))
    line("trim", tp(np.linspace(0, W*.80, 9), np.full(9, c0+.035)), .075)          # cowl under the wipers
    if c["roof"]: y1, y2 = c["roof"]; P = (np.array([0, W*.50, W*.50, 0]), np.array([y1, y1, y2, y2])); poly("trim", tp(*P)); poly("glass", tp(np.array([0, W*.485, W*.485, 0]), np.array([y1-.015, y1-.015, y2+.015, y2+.015])))
    hb = np.linspace(c0+.06, L2-.30, 20); line("gap", tp(np.interp(hb, [c0, L2-.3], [W*.83, W*.70]), hb), g); line("gap", tp(np.linspace(0, W*.70, 12), L2-.30+.10*(1-np.linspace(0, 1, 12)**2.2)), g)
    for x_ in (.40, ): line("gap", tp(np.linspace(W*.46, W*.36, 9), np.linspace(c0+.10, L2-.36, 9)), .030, 40)          # a soft crease in the bonnet
    if c["back"]: q = c["back"][0]-.09; line("gap", tp(np.linspace(0, W*.74, 9), np.full(9, q)), g); line("gap", tp([W*.74, W*.72], [q, -L2+.20]), g)
    elif k != "van": line("gap", tp(np.linspace(0, W*.66, 9), np.full(9, -L2+.42)), g)
    # --- front: lamps that wrap round the corner, grille, bumper intake; the same heights in the side map
    zh = float(np.interp(L2-.35, y, zb))-(.055 if k != "van" else .075); X = np.linspace(.36, 1., 60)*W; top = zh+.035*(X/W-.6); dep = .075+.055*np.clip((X/W-.40)/.3, 0, 1); bot = top-dep; poly("head", fr(np.r_[X, X[::-1]], np.r_[top, bot[::-1]])); ys = np.linspace(L2-.62, L2+.1, 40); poly("head", sd(np.r_[ys, ys[::-1]], np.r_[np.interp(ys, [L2-.62, L2-.2], [zh+.045, zh+.018]), np.interp(ys, [L2-.62, L2-.30], [zh+.030, zh-.115])[::-1]]))
    for x_ in (.60, .735, .865): cv2.ellipse(img["glow"], tuple(px(fr(x_*W, zh-.052))), (int(.036*s), int(.030*s)), 0, 0, 360, 255, -1, cv2.LINE_AA)
    line("glow", fr(X[4:], top[4:]-.012), .011, 170); line("glow", sd(ys[6:], np.interp(ys, [L2-.62, L2-.2], [zh+.045, zh+.018])[6:]-.014), .010, 170)
    poly("trim", fr([0, .40*W, .36*W, 0], [zh-.02, zh-.02, zh-.115, zh-.115])); poly("trim", fr([0, .62*W, .74*W, .70*W, 0], [zh-.20, zh-.20, z0+.17, z0+.08, z0+.08])); poly("trim", fr([.80*W, .95*W, .93*W, .80*W], [zh-.22, zh-.20, z0+.16, z0+.13]))
    for z_ in np.arange(zh-.235, z0+.10, -.038): line("gap", fr([0, .64*W], [z_, z_]), .010)
    # --- rear: lamps, light band, plate recess, tailgate
    zr = float(np.interp(-L2+.3, y, zb))-(.055 if k != "van" else -.02); h_ = .115 if k != "van" else .34; X = np.linspace(.42 if k != "van" else .80, 1., 40)*W; poly("tail", re(np.r_[X, X[::-1]], np.r_[np.full(40, zr), np.linspace(zr-h_*.62, zr-h_, 40)[::-1]])); ys = np.linspace(-L2-.1, -L2+(.42 if k != "van" else .13), 30); poly("tail", sd(np.r_[ys, ys[::-1]], np.r_[np.full(30, zr+.004), np.interp(ys, [-L2+.1, -L2+.42], [zr-h_, zr-.045 if k != "van" else zr-h_])[::-1]]))
    line("glow", re(X[1:-1], np.full(38, zr-.022)), .018); line("glow", re([X[2], X[-1]], [zr-h_*.62, zr-h_*.86]), .014, 200); line("glow", sd(ys, np.full(30, zr-.020)), .018)
    if k in ("suv", "sedan"): line("tail", re([0, .45*W], [zr-.030]*2), .030); line("glow", re([0, .45*W], [zr-.030]*2), .011)
    poly("trim", re([0, .78*W, .84*W, 0], [z0+.20, z0+.20, 0, 0])); poly("trim", re([0, .30, .28, 0], [zr-.13, zr-.13, zr-.29, zr-.29])); line("gap", re([0, .80*W, .80*W, .74*W], [z0+.30, z0+.32, zr-.16, zr-.12]), g)
    if not c["back"]:
        zm = float(np.interp(-L2+.12, y, zt)); z1 = float(np.interp(-L2+.15, y, zb))+.07; z2 = min(zm-.03, 1.72); P = ([0, .72*W, .64*W, 0], [z1, z1, z2, z2]); poly("trim", re(*P)); poly("glass", re([0, .70*W, .62*W, 0], [z1+.02, z1+.02, z2-.02, z2-.02])); y1 = -L2+.42; P = pane(-L2+.02, -L2+.40, W*.72, W*.62, bulge=.03)
        if k != "van": poly("trim", tp(*P)); ym = P[1].mean(); poly("glass", tp(P[0]*.955, ym+(P[1]-ym)*.88))
    img["glass"] = np.minimum(img["glass"], 255-np.minimum(255, img["head"].astype(int)+img["tail"]).astype(np.uint8)); r = lambda n: cv2.resize(img[n], (UW, UH), interpolation=cv2.INTER_AREA)
    gap = np.maximum(r("gap"), 0); A = np.dstack([gap, r("trim"), r("glass"), 255-r("hole")]); B = np.dstack([r("glow"), r("tail"), r("head")])
    cv2.imwrite("tex/car_%s_a.png" % k, A); cv2.imwrite("tex/car_%s_b.png" % k, B); print(k, "maps", A.shape)
    v = A[:, :, :3].copy(); v[A[:, :, 3] < 128] = 90; v = np.maximum(v, B[:, :, [0, 1, 2]]); return cv2.resize(v, (1024, 1056), interpolation=cv2.INTER_AREA)
V = [paint(k) for k in C.K]; cv2.imwrite("tests/carmaps.png", np.vstack([np.hstack(V[:2]), np.hstack(V[2:])]))
# silhouettes of the sections as a quick look at the bodies
W = np.full((900, 2100, 3), 20, np.uint8)
for i, k in enumerate(C.K):
    ox, oy = 40+(i % 2)*1050, 60+(i//2)*430; st = C.stations(k); P = np.array([C.section(k, y) for y in st]); s = 190.
    for j in range(0, len(st), 5): cv2.polylines(W, [np.round(np.stack([ox+(P[j][:, 0]*.55+st[j]*1.+2.6)*s, oy+390-(P[j][:, 1]-P[j][:, 0]*.18)*s], -1)).astype(np.int32)], False, (150, 190, 120), 1, cv2.LINE_AA)
    for j in range(0, 52, 3): cv2.polylines(W, [np.round(np.stack([ox+(P[:, j, 0]*.55+st+2.6)*s, oy+390-(P[:, j, 1]-P[:, j, 0]*.18)*s], -1)).astype(np.int32)], False, (120, 140, 230), 1, cv2.LINE_AA)
cv2.imwrite("tests/carwire.png", W)
