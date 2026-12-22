# exec'd by build.py: everything loose, plus the dining set
G = R.gauss; U = R.uniform
STEELC = steel("cutlery", (.66, .65, .63), .12, .3, (1, 1, 1)); PLYEL = plain("sponge_green", (.05, .16, .07), .95, bump=.6, bsc=900)
def crumbs(mb, cx, cy, z, sx, sy, n, mat, r0=.0007, r1=.0022, keep=lambda x, y: True):
    for _ in range(n):
        x, y = G(cx, sx), G(cy, sy)
        if not keep(x, y): continue
        r = U(r0, r1); a = [Vector((G(0, 1), G(0, 1), G(0, 1))).normalized() * r * U(.7, 1.3) for _ in range(4)]; m = min(p.z for p in a); v = [(x + p.x, y + p.y, z + p.z - m) for p in a]
        mb.add(v, [(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)], None, mat, None, False)
CRUMB = plain("crumb", (.42, .24, .10), .9, var=.5, nsc=300); cr = MB("crumbs")
def bottle(mb, M, prof, mat, **k): mb.lathe(prof, mat, M, **k)
def labelband(mb, M, r, z0, z1, mat, a0=-70, a1=70, sx=1, sy=1, n=16):
    """curved label. faces local -Y"""
    f = lambda u, v: (r * sin(rad(a0 + (a1 - a0) * u)) * sx, -r * cos(rad(a0 + (a1 - a0) * u)) * sy, z0 + (z1 - z0) * v); mb.grid(n, 1, f, mat, M, 1)
def boxart(mb, M, w, d, h, front, side, b=.0012):
    """printed carton: front art on -Y and +Y, plain colour elsewhere. origin base centre"""
    mb.box((-w / 2, -d / 2, 0), (w / 2, d / 2, h), side, M, b, 1)
    for a in (0, 180): mb.grid(1, 1, lambda u, v: ((u - .5) * (w - .003), -d / 2 - .0004, .0015 + v * (h - .003)), front, M @ RZ(a), 1)
def fork(mb, M, kind="fork", L=.19):
    P = smooth([(0, 0, 0), (0, .002, L * .3), (0, -.001, L * .55), (0, .003, L * .72)], 5); n = len(P); mb.tube(P, [.0055 - .0025 * min(1, i / (n * .6)) for i in range(n)], STEELC, M, 8, flat=.35)
    if kind == "fork":
        mb.box((-.011, .0015, L * .70), (.011, .0040, L * .80), STEELC, M, .001, 1)
        for q in (-.0088, -.003, .003, .0088): mb.tube([(q, .003, L * .79), (q, .000, L * .9), (q, .003, L)], [.0016, .0014, .0008], STEELC, M, 5)
    elif kind == "spoon": mb.grid(8, 10, lambda u, v: ((u - .5) * .036 * sin(pi * min(.999, max(.001, v * .93 + .07))) ** .55, .003 + .010 * (1 - (2 * u - 1) ** 2) * sin(pi * v) , L * (.70 + .30 * v)), STEELC, M)
    else: mb.box((-.0085, .0022, L * .55), (.0085, .0034, L * 1.12), STEELC, M, .0010, 1)
# ---------------- drying rack, left of the sink ----------------
rk = MB("dish_rack"); WIRE = plain("rack_wire", (.72, .71, .68), .32, var=.15, nsc=60, spec=.55); TRAY = plain("rack_tray", (.16, .17, .18), .35, var=.2, nsc=20); RKM = T(2.385, -.475, CT) @ RZ(2.2); w, d = .40, .33
rk.loft([[(x, y, z) for x, y in rrect(w + .045 - 2 * e, d + .045 - 2 * e, .03, 5)] for e, z in ((0, .0), (-.004, .016), (.001, .016), (.006, .006), (.02, .004))], TRAY, RKM, True, False, True)
for z, e, r in ((.030, .012, .0024), (.125, 0, .0032), (.080, .004, .0022)): rk.tube([(x, y, z) for x, y in rrect(w - 2 * e, d - 2 * e, .035, 6)], r, WIRE, RKM, 8, closed=True)
for i in range(13): y = -d / 2 + .014 + i * (d - .028) / 12; rk.tube([(-w / 2 + .002, y, .124), (-w / 2 + .012, y, .031), (0, y, .028), (w / 2 - .012, y, .031), (w / 2 - .002, y, .124)], .0016, WIRE, RKM, 6)
for i in range(9): x = -w / 2 + .03 + i * (w - .06) / 8; rk.tube([(x, -d / 2 + .002, .124), (x, -d / 2 + .012, .031), (x, d / 2 - .012, .031), (x, d / 2 - .002, .124)], .0016, WIRE, RKM, 6)
SL = [-.165 + .030 * i for i in range(8)]
for x in SL: rk.tube(smooth([(x, .055, .03), (x, .055, .085), (x, .065, .098), (x, .075, .085), (x, .075, .03)], 4), .0017, WIRE, RKM, 6); rk.tube(smooth([(x, -.045, .03), (x, -.045, .085), (x, -.035, .098), (x, -.025, .085), (x, -.025, .03)], 4), .0017, WIRE, RKM, 6)
for x, y in ((-.17, -.13), (.17, -.13), (-.17, .13), (.17, .13)): rk.lathe([(.006, 0), (.006, .03)], TRAY, RKM @ T(x, y, .003), 8)
def standplate(nm, i, dia, lean=11, tag=""): put(nm, RKM @ T(SL[i] + .012, .012, .031 + dia / 2 * cos(rad(lean))) @ RX(U(-20, 20)) @ RY(-90 + lean) @ T(0, 0, -.004), tag=tag)
standplate("plate_red", 0, .274, 12, "a"); standplate("plate_red", 1, .274, 13, "b"); standplate("plate_sq", 3, .272, 11); standplate("plate_turq", 4, .222, 15, "a"); standplate("plate_turq", 5, .222, 14, "b")
put("bowl_akita", RKM @ T(.115, .075, .031 + .074) @ RZ(40) @ RX(180 + 11)); put("mug_yel", RKM @ T(.12, -.095, .033 + .104) @ RZ(150) @ RX(180 - 5)); put("bowl_turq", RKM @ T(.03, -.10, .114) @ RZ(80) @ RX(180 + 9) , sc_=.95)
cup = RKM @ T(w / 2 + .052, -.075, .0); rk.lathe([(.036, .0), (.042, .004), (.047, .125), (.0485, .128), (.0465, .128), (.041, .008), (0, .006)], WHITEP, cup, 20)
for i in range(9): fork(rk, cup @ T(G(0, .012), G(0, .012), .010) @ RZ(U(0, 360)) @ RX(U(5, 15)), R.choice(("fork", "spoon", "knife", "spoon", "fork")), U(.17, .205))
for x, y in ((-.02, -.13), (-.10, -.125)): rk.lathe([(.0335, 0), (.0340, .002), (.0300, .095), (.0290, .1225), (.0, .1235)], GL, RKM @ T(x, y, .0335) @ RX(U(-3, 3)), 28)
rk.obj()
# ---------------- round the sink ----------------
sm = MB("sink_things"); SOAPL = plain("soap_liquid", (.10, .42, .10), .12, var=.1, spec=.5, coat=.3); CAPB = plain("soap_cap", (.70, .72, .70), .35)
B = T(3.335, -.272, CT + .0045) @ RZ(-24); sm.lathe([(.030, 0), (.033, .004), (.0335, .05), (.031, .10), (.0325, .15), (.028, .172), (.013, .186), (.012, .195)], SOAPL, B, 28, sy=.58); sm.lathe([(.0145, .193), (.0145, .212), (.008, .216), (.0055, .232), (0, .233)], CAPB, B, 20); labelband(sm, B, .0338, .035, .145, imgm("soap", .3), -62, 62, 1, .585); labelband(sm, B @ RZ(180), .0338, .035, .145, imgm("tea", .3), -62, 62, 1, .585)
put("sponge", T(2.745, -.278, CT + .0045) @ RZ(17)); sm.box((-.032, -.058, .0185), (.032, .058, .0265), PLYEL, T(2.745, -.278, CT + .0045) @ RZ(17), .002)
# hand-soap pump on the window stool, small glass with a cutting, succulent
ZS = 1.1025; P = T(3.42, -.158, ZS) @ RZ(35); sm.lathe([(.026, 0), (.028, .003), (.028, .085), (.024, .1), (.012, .108), (.012, .118)], AMBER, P, 24); sm.lathe([(.0245, .004), (.0245, .048), (0, .048)], plain("handsoap", (.62, .40, .18), .2), P, 20); sm.lathe([(.013, .114), (.013, .128), (.005, .130), (.005, .152), (.009, .153), (.009, .160), (0, .161)], BLACK, P, 16); sm.tube([(0, 0, .157), (0, -.022, .157), (0, -.034, .151)], .0045, BLACK, P, 8)
put("succulent", T(2.575, -.157, ZS) @ RZ(70), sc_=.43)
g = T(2.76, -.158, ZS); sm.lathe([(.0, .003), (.021, .003), (.0225, .02), (.026, .085), (.0275, .0855), (.0265, .02), (.0240, 0), (0, 0)], GL, g, 26); sm.lathe([(0, .004), (.0212, .004), (.0245, .055), (0, .055)], WATER, g, 24)
LEAF = NT("leaf"); u_ = LEAF.xyz(LEAF.uv()); LEAF.p(col=LEAF.mix(LEAF.ramp(LEAF.noise(18), .3, .7), (.05, .15, .035), (.11, .25, .06)), rough=.38, trans=0); tr = LEAF.n("ShaderNodeBsdfTranslucent"); tr.inputs[0].default_value = (.22, .42, .08, 1); mx = LEAF.n("ShaderNodeMixShader"); mx.inputs[0].default_value = .35; LEAF.l(LEAF.b.outputs[0], mx.inputs[1]); LEAF.l(tr.outputs[0], mx.inputs[2]); LEAF.l(mx.outputs[0], LEAF.out.inputs[0]); LEAF = LEAF.mat; STEM = plain("stem", (.12, .20, .06), .6)
def leaf(mb, M, L_, W_, cup=.25, droop=.5): mb.grid(4, 7, lambda u, v: ((u - .5) * W_ * (sin(pi * min(1, v * .96 + .02)) ** .75) * (1.15 - .5 * v), L_ * v, -droop * L_ * v * v + cup * W_ * (2 * u - 1) ** 2 + .003 * sin(v * 13 + u * 5)), LEAF, M)
for i, (a, t, h) in enumerate(((10, 13, .19), (-62, 17, .16), (75, 12, .215))):
    d_ = RZ(a) @ RX(t); p = smooth([(0, 0, .008), (0, .002, h * .5), (0, -.006, h)], 6); sm.tube(p, .0014, STEM, g @ d_, 6)
    for k in range(5): z = h * (.45 + .14 * k); leaf(sm, g @ d_ @ T(0, 0, min(z, h)) @ RZ((180, 95, -95, 150, -140)[k] - a + U(-15, 15)) @ RX(U(15, 50)), U(.032, .048), U(.020, .029), droop=.35)
# scrub brush lying behind the tap, in-sink dishes
sm.tube(smooth([(2.93, -.245, CT + .012), (2.88, -.243, CT + .018), (2.82, -.240, CT + .013)], 6), [.007] * 13, WHITEP, None, 10)
zb = CT - .1785; put("bowl_yel", T(2.80, -.50, zb + .001) @ RZ(20) @ RX(4), sc_=1.25); put("mug_red", T(2.90, -.63, zb + .046) @ RZ(120) @ RX(86)); put("fpan", T(3.245, -.53, zb + .004) @ RZ(118) @ RX(-5) @ RY(3), sc_=.72); fork(sm, T(3.27, -.55, zb + .04) @ RZ(-70) @ RX(52), "knife", .20); fork(sm, T(2.80, -.52, zb + .02) @ RZ(50) @ RX(58), "spoon", .19)
sm.obj()
# ---------------- paper towel, tins behind PROPS' patch ----------------
ct = MB("counter_left"); Q = T(1.865, -.232, CT); PT = plain("paper_towel", (.80, .785, .75), .95, var=.05, nsc=40, bump=.4, bsc=260); ct.lathe([(.075, 0), (.075, .010), (.070, .013), (0, .013)], OAKH, Q, 32); ct.lathe([(.007, .013), (.007, .30), (.013, .305), (.013, .318), (0, .322)], OAKH, Q, 14)
ct.lathe([(.020, .016), (.050, .015), (.0535, .017), (.0538, .13), (.0530, .243), (.050, .245), (.020, .245)], PT, Q, 40, cap=False); ct.grid(10, 12, lambda u, v: (-.0538 * cos(1.1 * v) - .012 * v ** 3 + .004 * sin(u * 7) * v, -.0538 * sin(1.1 * v) - .045 * v * v, .017 + .226 * u + .003 * sin(v * 9)), PT, Q @ RZ(-15))
Q = T(2.005, -.222, CT) @ RZ(8); boxart(ct, Q, .118, .062, .135, imgm("tea", .5), plain("tea_side", (.42, .08, .05), .5)); boxart(ct, T(2.205, -.215, CT) @ RZ(-14), .07, .05, .115, imgm("jam", .5), PAPERM)
ct.obj()
# ---------------- corner: toaster + crumbs, coffee maker ----------------
put("toaster", T(4.02, -.47, CT) @ RZ(38 + 90)); crumbs(cr, 3.97, -.55, CT, .10, .07, 90, CRUMB, keep=lambda x, y: y > -.79 or x > 3.77)
put("coffee", T(4.165, -1.055, CT) @ RZ(-90 + 9)); cb = MB("cables"); BLK = BLACK
cb.tube(smooth([(4.12, -.40, CT + .02), (4.2, -.30, CT + .006), (4.12, -.21, CT + .006), (4.06, -.185, CT + .05), (4.05, -.185, 1.13)], 8), .0032, BLK, None, 7); cb.box((4.032, -.20, 1.118), (4.068, -.174, 1.15), BLK, None, .004)
cb.tube(smooth([(4.29, -1.06, CT + .02), (4.33, -1.14, CT + .006), (4.35, -1.22, CT + .006), (4.372, -1.27, CT + .06), (4.372, -1.32, 1.02), (4.375, -1.50, 1.12), (4.375, -1.72, 1.15)], 8), .003, BLK, None, 7); cb.box((4.36, -1.768, 1.132), (4.386, -1.732, 1.168), BLK, None, .004)
# ---------------- on the range ----------------
KET = tex("kettle", A + "ob_Image_0_001.jpg", .3, metalmask=(.18, .4, .17), sat=.9)
put("kettle", T(4.4 - .215, -.16 - 1.1655 - .19, .9265) @ RZ(205), KET); put("pan8", T(4.4 - .475 + .002, -.16 - 1.1655 - .56 - .058, .9265) @ RZ(-62), sc_=1.12)
Q = T(4.4 - .455, -.16 - 1.1655 - .19, .9265) @ RZ(35); pt = MB("saucepan"); POT = steel("pot", (.64, .63, .61), .16, .34, (1, 1, 30))
pt.lathe([(0, 0), (.092, 0), (.097, .004), (.0985, .02), (.0985, .108), (.1015, .111), (.1000, .1125), (.0965, .110), (.0965, .012), (.090, .006), (0, .006)], POT, Q, 40); pt.tube(smooth([(0, -.0985, .092), (0, -.13, .098), (0, -.20, .106), (0, -.275, .108)], 6), [.007] * 7 + [.0095] * 12, BLACK, Q, 12, flat=1.5)
LQ = Q @ T(.012, .004, .1125) @ RX(-3.2); pt.lathe([(.102, 0), (.1035, .002), (.099, .005), (.055, .021), (.018, .027), (0, .028)], POT, LQ, 40); pt.lathe([(.009, .026), (.008, .036), (.0165, .042), (.0165, .052), (0, .055)], BLACK, LQ, 20)
SAUCE = plain("sauce", (.30, .05, .02), .35, var=.3); 
for i in range(9): x, y = 4.4 - U(.35, .62), -.16 - 1.1655 - U(.04, .5); r = U(.002, .006); pt.lathe([(r, 0), (r * .7, .0005), (0, .0007)], SAUCE, T(x, y, .9157), 8, sx=U(.7, 1.4))
pt.obj()
# ---------------- worktop right of the range ----------------
wr = MB("counter_right"); wy = lambda l: L.ROOM["y1"] - l
put("knives", T(4.215, -2.235, CT) @ RZ(-68 - 180)); put("crock", T(4.235, -2.435, CT) @ RZ(10)); Q = T(4.235, -2.435, CT + .012)
put("spoon", Q @ RZ(30) @ T(0, .02, .02) @ RX(80) @ T(0, .14, 0), tag="a", sc_=1.1); put("spoon", Q @ RZ(200) @ T(0, .012, .02) @ RX(76) @ T(0, .14, 0), tag="b", sc_=1.0)
RUBR = plain("spatula_red", (.42, .035, .03), .5)
for a, t, k in ((95, 12, "sp"), (290, 15, "la"), (150, 9, "wh"), (245, 7, "tu")):
    N_ = Q @ RZ(a) @ RX(-t); wr.tube([(0, 0, .0), (0, 0, .13), (0, 0, .25)], [.0055, .0045, .004], STEELC if k in ("wh", "tu") else BLACK, N_, 8)
    if k == "sp": wr.box((-.030, -.0035, .235), (.030, .0035, .325), RUBR, N_, .003)
    elif k == "la": wr.lathe([(0, -.032), (.02, -.027), (.034, -.012), (.038, 0), (.036, 0), (.018, -.024), (0, -.029)], BLACK, N_ @ T(0, .034, .262) @ RX(75), 18)
    elif k == "wh":
        for j in range(5): wr.tube(smooth([(0, 0, .22), (.022, 0, .27), (.026, 0, .305), (0, 0, .345), (-.026, 0, .305), (-.022, 0, .27), (0, 0, .22)], 5), .0009, STEELC, N_ @ RZ(36 * j), 4)
    else:
        for s1 in (-1, 1): wr.tube([(s1 * .004, 0, .2), (s1 * .014, 0, .29), (s1 * .010, 0, .33)], .004, STEELC, N_, 6, flat=2.2)
# oil bottle (a third left), vinegar, salt + pepper, spice jars at random, labels turned any way
Q = T(4.27, -2.125, CT) @ RZ(-100 + 18); wr.lathe([(.030, 0), (.033, .003), (.033, .165), (.029, .185), (.0135, .215), (.0125, .255), (.0145, .257), (.0145, .266)], GREEN, Q, 26); wr.lathe([(0, .004), (.0305, .004), (.0305, .062), (0, .062)], plain("oil", (.30, .24, .02), .1), Q, 24); labelband(wr, Q, .0336, .045, .135, imgm("oil", .6), -80, 80); wr.lathe([(.0155, .262), (.0155, .285), (0, .286)], BLACK, Q, 16)
Q = T(4.165, -2.108, CT); wr.lathe([(.023, 0), (.0245, .004), (.0245, .105), (.011, .130), (.0105, .15), (0, .15)], AMBER, Q, 22); wr.lathe([(.0125, .148), (.0125, .170), (0, .171)], RUBR, Q, 14)
SPC = [plain(f"spice_{i}", c, .9, var=.3, nsc=500) for i, c in enumerate(((.32, .07, .025), (.26, .16, .07), (.10, .13, .05), (.34, .05, .03), (.45, .25, .03), (.08, .12, .04), (.20, .09, .04)))]
SP = [(4.30, -2.565), (4.255, -2.59), (4.31, -2.625), (4.24, -2.648), (4.29, -2.685), (4.335, -2.72), (4.20, -2.60)]
for i, (x, y) in enumerate(SP):
    Q = T(x, y, CT) @ RZ(-90 + U(-75, 75)); f_ = U(.02, .07); wr.lathe([(.0205, 0), (.0215, .002), (.0215, .074), (.018, .081), (.018, .085)], GL, Q, 20); wr.lathe([(0, .002), (.0198, .002), (.0198, f_), (0, f_ + .002)], SPC[i], Q, 18); wr.lathe([(.0205, .082), (.0205, .100), (.0195, .1015), (0, .1015)], BLACK if i % 3 else RUBR, Q, 20); labelband(wr, Q, .0218, .016, .058, imgm(f"spice{i}", .5), -85, 85, n=12)
for x, y, m in ((4.09, -2.17, WHITEP), (4.075, -2.225, BLACK)): wr.lathe([(.019, 0), (.021, .003), (.017, .045), (.0145, .062), (.016, .066), (.012, .076), (0, .079)], m, T(x, y, CT), 20)
# bread board with the half loaf, knife, crumbs, butter
LOAF = tex("loaf", A + "ob_Image_0.jpg", .8, dirt=.05); BRD = T(3.985, -2.735, CT) @ RZ(97); put("board", BRD, sc_=.86); zt = CT + .0355; put("loaf", BRD @ T(.055, .015, .0355) @ RZ(-14), LOAF, 1.12)
KNF = T(3.90, -2.66, zt) @ RZ(28); wr.box((-.0008, -.21, 0), (.0008, 0, .030), STEELC, KNF @ RY(84), .0005, 1); wr.box((-.010, 0, -.002), (.008, .115, .026), BLACK, KNF @ RY(84), .006, 3)
sl = MB("slices"); CRUMBM = tex("slice", A + "ob_Image_0.jpg", .9); BREADM = plain("bread_crumb", (.50, .33, .17), .95, var=.25, nsc=160, bump=1., bsc=260); CRST = plain("bread_crust", (.30, .14, .05), .75, var=.3, nsc=60)
prof_ = lambda k: [(x * k, y * k) for x, y in [(-.048, 0), (.048, 0), (.050, .008), (.049, .055), (.058, .070), (.057, .086), (.040, .100), (0, .107), (-.040, .100), (-.057, .086), (-.058, .070), (-.049, .055), (-.050, .008)]]
for x, y, a, tl_ in ((-.105, .01, 12, 0), (-.112, .012, 31, .0125)):
    Q = BRD @ T(x, y - .04, .0355 + tl_) @ RZ(a); N_ = 24; ring = [Vector((p.x, p.y, 0)) for p in smooth([(a_, b_, 0) for a_, b_ in prof_(.98)], 3, True)]
    sl.loft([[(p.x * k, .05 + (p.y - .05) * k, z) for p in ring] for k, z in ((.97, 0), (1, .002), (1, .0095), (.97, .0115))], CRST, Q, True); 
    for z, fl in ((0, True), (.0115, False)): v = [(p.x * .972, .05 + (p.y - .05) * .972, z) for p in ring]; q = list(range(len(v))); sl.add(v, [q[::-1] if fl else q], None, BREADM, Q)
sl.obj(); crumbs(cr, 3.93, -2.72, zt, .045, .11, 160, CRUMB, keep=lambda x, y: 3.885 < x < 4.08 and -2.91 < y < -2.56); crumbs(cr, 3.88, -2.72, CT, .05, .16, 130, CRUMB, keep=lambda x, y: 3.77 < x < 3.875); put("butter", T(4.235, -2.90, CT) @ RZ(24)); put("towel_blue", T(3.875, -2.36, CT) @ RZ(76), sc_=1.05)
# microwave with things on top
MIC = tex("micro", A + "ob_Image_0_002.jpg", .35, val=.95); put("micro", T(4.145, -3.40, CT) @ RZ(-90 + 2), MIC, .0098, tag=""); put("bowl_plast", T(4.20, -3.31, CT + .336) @ RZ(33), sc_=.9); boxart(wr, T(4.17, -3.55, CT + .336) @ RZ(-80), .20, .055, .145, imgm("cereal2", .45), PAPERM)
wr.obj()
# ---------------- open shelves ----------------
sh = MB("shelf_things"); y0 = L.ROOM["y1"] - 3.54 + .018; z1, z2 = U0 + .018, 1.833; y = y0 + .012
BK_ = [((.35, .06, .05), .24, .20, .024), ((.09, .16, .25), .25, .19, .031), ((.62, .56, .42), .215, .17, .018), ((.10, .22, .13), .235, .20, .036), ((.66, .40, .08), .20, .15, .015), ((.05, .05, .055), .26, .21, .027), ((.55, .52, .50), .22, .16, .022), ((.40, .12, .20), .23, .18, .020)]
for i, (c, h, dp, th) in enumerate(BK_):
    m = plain(f"book{i}", c, .5, var=.15); Q = T(4.392 - U(0, .02), y, z1) @ RX(0 if i < 6 else -9) @ T(0, .012 * max(0, i - 5), 0); sh.box((-dp, 0, 0), (0, th, h), m, Q, .002); sh.box((-dp + .004, .003, .004), (.0005, th - .003, h + .0008), PAPERM, Q, 0); sh.box((-dp - .0006, .004, h * .62), (-dp + .001, th - .004, h * .80), PAPERM if i % 2 else KNOB, Q, 0); y += th + U(.0008, .003)
put("mug_green", T(4.20, -3.40, z1) @ RZ(200)); put("teapot", T(4.23, -3.11, z1) @ RZ(140)); put("mug_white", T(4.17, -3.255, z1) @ RZ(-60))
put("cans0", T(4.25, -3.63, z2) @ RZ(120)); put("cans3", T(4.20, -3.52, z2) @ RZ(40)); put("bowl_bead", T(4.24, -3.33, z2), tag="a"); put("bowl_bead", T(4.241, -3.331, z2 + .024) @ RZ(70), tag="b"); put("bowl_big", T(4.24, -3.12, z2) @ RZ(20))
JARC = [plain("rice", (.70, .64, .50), .8, nsc=400), plain("lentil", (.42, .16, .05), .8, nsc=400)]
for x, y, h, r, i in ((4.10, -3.62, .17, .043, 0), (4.115, -3.225, .15, .040, 1)): Q = T(x, y, z2); f_ = h * (.35 + .4 * i); sh.lathe([(r - .003, 0), (r, .003), (r, h * .86), (r * .82, h * .93)], GL, Q, 24); sh.lathe([(0, .003), (r - .0025, .003), (r - .0025, f_), (0, f_ + .004)], JARC[i], Q, 22); sh.lathe([(r * .88, h * .92), (r * .88, h), (0, h + .002)], KNOB if i else OAKH, Q, 22)
sh.obj()
# ---------------- on top of the wall cabinets and the fridge ----------------
ZT = U1 + .001; put("jug", T(4.23, -1.30, ZT) @ RZ(215)); put("casserole", T(4.22, -.80, ZT) @ RZ(83)); put("bundt", T(4.22, -2.32, ZT) @ RZ(0)); put("bowl_clay", T(4.215, -2.68, ZT), sc_=1.); put("bowl_yel", T(4.215, -2.68, ZT + .013), tag="t", sc_=1.6); put("pot_red", T(1.93, -.32, ZT) @ RZ(40), sc_=1.2)
tb = MB("top_things"); CARD = plain("cardboard", (.40, .28, .17), .85, var=.1); tb.box((4.13, -3.32, ZT), (4.385, -2.93, ZT + .20), CARD, None, .002); tb.box((4.12, -3.13, ZT + .1995), (4.39, -3.115, ZT + .2005), plain("tape", (.52, .40, .22), .3), None, 0)
FT = 1.7165; boxart(tb, T(3.86, -3.93, FT) @ RZ(-90 + 12), .19, .062, .285, imgm("cereal1", .4), plain("cer1", (.72, .40, .05), .45)); boxart(tb, T(3.90, -4.015, FT) @ RZ(-90 - 5), .195, .055, .29, imgm("cereal2", .4), plain("cer2", (.62, .64, .66), .45)); put("towel_green", T(3.86, -4.40, FT) @ RZ(64), sc_=1.25); tb.obj()
# ---------------- cloths from the sims ----------------
def simcloth(which, name, mat, M=None, thick=.0012, sub=1):
    p = ROOT + f"/work/KITCHEN/cloth_{which}.blend"
    if not os.path.exists(p): print("!! no", p); return
    with bpy.data.libraries.load(p, link=False) as (s, d): d.objects = [n for n in s.objects if n == name]
    if not d.objects: print("!! no", name); return
    o = d.objects[0]; top.objects.link(o); o.name = "KITCHEN_" + name
    if M: o.matrix_world = M
    if mat: o.data.materials.clear(); o.data.materials.append(mat)
    for p_ in o.data.polygons: p_.use_smooth = True
    if thick: m = o.modifiers.new("th", "SOLIDIFY"); m.thickness = thick
    if sub: m = o.modifiers.new("ss", "SUBSURF"); m.levels = m.render_levels = sub
    return o
E1 = (.60, .57, .50); RD = (.38, .07, .06)
simcloth("towels", "TOWEL_OVEN", cloth("towel_oven", PHD + "waffle_pique_cotton/waffle_pique_cotton_Diffuse_1k.jpg", (2.2, 3.6, 1), (.92, .88, .80), .12, 1.9, stripes=[(.045, .060, RD), (.070, .074, RD), (.94, .955, RD), (.926, .930, RD)]), sub=0)
simcloth("towels", "DISHCLOTH", cloth("dishcloth", PHD + "terry_cloth/terry_cloth_Diffuse_1k.jpg", (1.2, 1.2, 1), (.85, .95, 1.0), .35, 1.7, stripes=[(.10, .13, (.10, .25, .33)), (.87, .90, (.10, .25, .33))]), sub=0)
# ================= DINING =================
dn = MB("dining_table"); DM = T(L.DINING["x"], L.DINING["y"], 0) @ RZ(2.6); W, D_, H = 1.20, .78, .742; y = -D_ / 2
for i, pw in enumerate((.135, .118, .142, .121, .137, .127)):   # glued boards
    dn.box((-W / 2, y, H - .026), (W / 2, y + pw - .0004, H + U(-.0002, .0002)), TABLEM, DM, .0012 if 0 < i < 5 else .0045, 2, "x", tint=U(.2, .8)); y += pw
for a in (-1, 1): dn.box((-W / 2 + .07, a * (D_ / 2 - .075) - .009, H - .108), (W / 2 - .07, a * (D_ / 2 - .075) + .009, H - .026), TABLEM, DM, .0015, 1, "x"); dn.box((a * (W / 2 - .075) - .009, -D_ / 2 + .07, H - .108), (a * (W / 2 - .075) + .009, D_ / 2 - .07, H - .026), TABLEM, DM, .0015, 1, "y")
for a in (-1, 1):
    for b in (-1, 1): dn.loft([[(a * (W / 2 - .072) + x - a * q * .2, b * (D_ / 2 - .072) + yy - b * q * .2, z) for x, yy in rrect(s1, s1, .006, 2)] for s1, z, q in ((.034, 0, 0), (.036, .004, 0), (.058, H - .11, 0), (.060, H - .026, 0))], TABLEM, DM, True, True, True)
dn.obj()
CH = dict(A=(1.10, -3.17, 90 - 19), B=(2.23, -2.74, -9), C=(1.80, -3.96, 168)); print("CHAIRS", CH)
cha = MB("chair_a"); chair(cha, STAINW, None); oa = cha.obj(); oa.matrix_world = T(CH["A"][0], CH["A"][1], 0) @ RZ(CH["A"][2])
ob_ = bpy.data.objects.new("KITCHEN_chair_b", oa.data); ob_.matrix_world = T(CH["B"][0], CH["B"][1], 0) @ RZ(CH["B"][2]); top.objects.link(ob_); m = ob_.modifiers.new("wn", "WEIGHTED_NORMAL"); m.keep_sharp = True
CW = tex("chair_painted", PHD + "painted_wooden_chair_01/textures/painted_wooden_chair_01_diff_1k.jpg", .5, col=(.62, .74, .72), sat=1.2, dirt=.2); put("chair_w", T(CH["C"][0], CH["C"][1], 0) @ RZ(CH["C"][2]), CW)
def canvas(name, col, seams=(), vseams=(), cord=False):
    """washed cotton canvas: weave, faded ridges, stitched seams (uv in metres)"""
    s = NT(name); u = s.uv(); x, y, _ = s.xyz(u); n = s.noise(22, u, 5, .6); c = s.mix(s.ramp(n, .32, .72), tuple(a * .72 for a in col), tuple(a * 1.35 + .012 for a in col)); g = s.noise(5, u, 3, off=4); c = s.mix(s.ramp(g, .5, .75, 0, .4), c, tuple(a * 1.7 + .03 for a in col))
    h = s.noise(1100, u, 1)
    if cord: w = s.n("ShaderNodeTexWave", wave_type="BANDS", bands_direction="X"); s.l(u, w.inputs[0]); w.inputs["Scale"].default_value = 95; h = w.outputs[1]; c = s.mix(s.ramp(h, .1, .5, .55, 0), c, tuple(a * .35 for a in col))
    def line(k, at, sym=None):
        q = s.math("ABSOLUTE", s.math("SUBTRACT", s.math("ABSOLUTE", s.math("SUBTRACT", k, sym)) if sym is not None else k, at)); return s.ramp(q, .0022, .0008), s.math("MULTIPLY", s.ramp(q, .0075, .0062), s.ramp(q, .0050, .0060))
    for k, at, sym in [(y, a, None) for a in seams] + [(x, a, .53) for a in vseams]:
        d, st = line(k, at, sym); c = s.mix(s.math("MULTIPLY", d, .7), c, tuple(a * .3 for a in col)); c = s.mix(s.math("MULTIPLY", st, .35), c, (.36, .30, .20))
    s.p(col=c, rough=.92, spec=.15, sheen=.18, sheenr=.5, nor=s.bump(h, .5 if cord else .2, .0012 if cord else .0005)); return s.mat
CO = (.052, .072, .098); jk = None      # jacket removed for the freeze (CRITIC: looked inflated). was: simcloth("coat", "JACKET", None, oa.matrix_world.copy(), .0022, 1)
if jk:
    JM = dict(BODY=canvas("coat_body", CO, (.118, .572), (.115,)), SLEEVE=canvas("coat_sleeve", tuple(a * 1.12 for a in CO), (.50,)), COLLAR=canvas("coat_collar", (.21, .125, .062), cord=True))
    for i, m in enumerate(jk.data.materials): jk.data.materials[i] = JM[m.name.split(".")[0]]
# seat pad on B
pad = MB("seat_pad"); PADM = cloth("pad", PHD + "terry_cloth/terry_cloth_Diffuse_1k.jpg", (3, 3, 1), (.75, .70, .55), .15, 1.6); N_ = 28
pad.loft([[(x * k, y_ * k, z) for x, y_ in rrect(.37, .35, .06, 6)] for k, z in ((.2, .452), (.93, .455), (1, .467), (.98, .476), (.86, .485), (.55, .483), (.2, .478), (.02, .476))], PADM, ob_.matrix_world.copy(), True, True, True); pad.obj()
# on the table (DM local, x along the table, west = -x)
tt = MB("table_things"); q = DM @ T(0, 0, H + .0004)
FB = q @ T(.10, .075, 0); put("bowl_clay", FB, tag="fruit", sc_=.92)
put("bananas2", FB @ T(.015, .03, .062) @ RZ(35) @ RX(58) @ RY(8), sc_=.95) if "bananas2" in LIB else None
for n_, x, y_, z, s1, t_ in (("apple", -.065, -.045, .052, .92, "a"), ("apple", .055, -.065, .054, .86, "b"), ("lemon", -.015, -.085, .050, .95, "a"), ("lime", -.085, .035, .062, .95, "a"), ("apple", -.012, -.018, .074, .84, "c")): put(n_, FB @ T(x, y_, z) @ RZ(U(0, 360)) @ RX(U(-35, 35)), tag=t_, sc_=s1)
def paperq(name, x, y_, w, h, a, z=.0002, bend=.0, curl=.0, rough=.8): tt.grid(8, 8, lambda u, v: ((u - .5) * w, (v - .5) * h, z + bend * abs(u - .5) ** 1.5 * 2.2 + curl * max(0, v - .7) ** 2 * 11 * u), imgm(name, rough), q @ T(x, y_, 0) @ RZ(a), 1)
def env(x, y_, a, z, name="envelope", w=.22, h=.105, tk=.0014): tt.box((-w / 2, -h / 2, 0), (w / 2, h / 2, tk), PAPERM, q @ T(x, y_, z) @ RZ(a), .0004, 1); tt.grid(1, 1, lambda u, v: ((u - .5) * (w - .001), (v - .5) * (h - .001), tk + .0002), imgm(name), q @ T(x, y_, z) @ RZ(a), 1)
env(-.36, -.17, 72, 0); env(-.352, -.150, 95, .0018, w=.235, h=.12); env(-.37, -.175, 61, .0036); paperq("letter1", -.20, -.225, .205, .285, 83, .0004, .010, .012); paperq("letter2", -.185, -.20, .205, .285, 101, .0016, .012, .02)
# laptop, lid three-quarters open, off
LP = q @ T(.36, -.13, 0) @ RZ(163); SIL_ = plain("laptop_alu", (.42, .43, .44), .38, .7, .08, 30); tt.box((-.158, -.108, .003), (.158, .108, .0155), SIL_, LP, .003, 3)
for x in (-.14, .14):
    for y_ in (-.09, .09): tt.box((x - .012, y_ - .004, 0), (x + .012, y_ + .004, .0035), BLACK, LP, .001)
tt.grid(1, 1, lambda u, v: ((u - .5) * .272, -.008 + v * .102, .0158), imgm("keys", .5), LP, 1); tt.box((-.05, -.095, .0150), (.05, -.026, .0157), GREYP, LP, .0003, 1)
LD = LP @ T(0, .106, .0155) @ RX(-(108 - 90)); tt.box((-.158, -.003, 0), (.158, .003, .212), SIL_, LD, .0028, 3); tt.box((-.154, -.0036, .008), (.154, -.0028, .208), BLACKG, LD, .0003, 1); cb.tube(smooth([(DM @ Vector((.36 + .15, -.05, H + .008))), (DM @ Vector((.60, .0, H + .004))), (DM @ Vector((.615, .02, H - .05))), (DM @ Vector((.62, .06, .30))), (DM @ Vector((.70, .16, .006))), (DM @ Vector((1.0, .10, .004))), (DM @ Vector((1.45, -.5, .004))), (DM @ Vector((1.62, -.62, .004)))], 10), .0022, BLACK, None, 7)
# glass of water, two thirds full
gw = MB("water_glass"); Q = q @ T(-.27, .13, .0); gw.lathe([(0, .008), (.026, .0085), (.0285, .013), (.0355, .128), (.0365, .1295), (.0375, .128), (.0315, .006), (.030, .0012), (.026, 0), (0, .001)], RG, Q, 48, cap=False); gw.lathe([(0, .0084), (.0261, .0089), (.02865, .0135), (.0335, .092), (.0330, .0915), (0, .0912)], WATER, Q, 48, cap=False); gw.obj(False)
gw2 = MB("counter_glass"); Q = T(3.555, -.36, CT); gw2.lathe([(0, .008), (.025, .0085), (.0275, .013), (.0335, .118), (.0345, .1195), (.0355, .118), (.0305, .006), (.029, .0012), (.025, 0), (0, .001)], RG, Q, 40, cap=False); gw2.lathe([(0, .0084), (.0251, .0089), (.02765, .0135), (.0303, .060), (.0300, .0597), (0, .0594)], WATER, Q, 40, cap=False); gw2.obj(False)
put("mug_white", q @ T(-.05, .26, 0) @ RZ(20), tag="tbl"); tt.lathe([(0, .080), (.036, .080)], plain("coffee_liquid", (.035, .016, .008), .08), q @ T(-.05, .26, 0) @ RZ(20) @ T(-.012, 0, 0), 24, cap=False)
paperq("note_list", -.47, .10, .095, .14, 38, .0003, .004, .006); PEN = plain("pen", (.03, .06, .28), .3); tt.tube([(-.47, .04, .0045), (-.40, .16, .0045)], .0042, PEN, q, 10); tt.obj(); cb.obj(False)
NC0 = len(cr.v); crumbs(cr, -.33, .02, 0, .10, .13, 30, CRUMB, keep=lambda x, y: -.58 < x < -.15 and abs(y) < .36); 
for i in range(NC0, len(cr.v)):   # table crumbs were laid out in table space
    if i >= 0 and cr.v[i][2] < .05: cr.v[i] = tuple(DM @ Vector((cr.v[i][0], cr.v[i][1], cr.v[i][2] + H + .0002)))
crumbs(cr, 3.62, -2.5, .0004, .10, .5, 40, CRUMB, keep=lambda x, y: x < 3.72); crumbs(cr, 1.4, -3.2, .0004, .25, .25, 30, CRUMB); cr.obj(False)
# ---------------- floor: bin, mat ----------------
put("bin", T(4.17, -4.86, 0) @ RZ(90), sc_=1.45); bn = MB("bin_bag"); BAG = plain("bin_liner", (.70, .70, .68), .35, var=.08, spec=.5); Rx, Ry = .102 * 1.45, .135 * 1.45
bn.loft([[(cos(t) * Rx * k * (1 + .03 * sin(t * 9 + z * 40)), sin(t) * Ry * k * (1 + .03 * sin(t * 9 + z * 40)), z + .006 * sin(t * 7)) for t in [2 * pi * i / 60 for i in range(60)]] for k, z in ((1.02, .36), (1.045, .40), (1.04, .432), (1.01, .440), (.94, .425), (.86, .34), (.5, .31), (.05, .30))], BAG, T(4.17, -4.86, 0) @ RZ(0), True, False, True); bn.obj(False)
MATM = cloth("sink_mat", PHD + "terry_cloth/terry_cloth_Diffuse_1k.jpg", (4, 3, 1), (.62, .52, .42), .3, 1.3, stripes=[(a, a + .035, (.20, .075, .06) if i % 2 else (.10, .13, .17)) for i, a in enumerate((.06, .14, .22, .50, .74, .82, .90))])
mt = MB("sink_mat"); mt.grid(60, 36, lambda u, v: ((u - .5) * .82, (v - .5) * .48, .005 + .0035 * max(0, noise.noise(Vector((u * 5, v * 3, 4)))) + .012 * max(0, 1 - abs(v - .62 - .1 * u) * 14) * max(0, u - .55) * 2 + .010 * max(0, u - .93) * 14 * max(0, v - .8) * 5), MATM, T(3.02, -1.10, 0) @ RZ(-4.5), 1); o = mt.obj(False); m = o.modifiers.new("th", "SOLIDIFY"); m.thickness = .005; m.offset = -1

# ---------------- pendant over the table, off ----------------
pd = MB("pendant"); SHM = NT("shade_fabric"); c_ = SHM.mix(SHM.ramp(SHM.noise(5, det=4), .35, .7), (.60, .53, .41), (.70, .64, .53)); w_ = SHM.math("MULTIPLY", SHM.ramp(SHM.noise(700, SHM.map(SHM.uv(), (1, .05, 1)), 2), .3, .7), .16); c_ = SHM.mix(w_, c_, (.42, .36, .27)); tz = SHM.ramp(SHM.xyz(SHM.obj())[2], 2.03, 2.075, 0, .3); c_ = SHM.mix(tz, c_, (.40, .36, .31))
SHM.p(col=c_, rough=.95, spec=.1); tr = SHM.n("ShaderNodeBsdfTranslucent"); SHM.l(c_, tr.inputs[0]); mx = SHM.n("ShaderNodeMixShader"); mx.inputs[0].default_value = .35; SHM.l(SHM.b.outputs[0], mx.inputs[1]); SHM.l(tr.outputs[0], mx.inputs[2]); SHM.l(mx.outputs[0], SHM.out.inputs[0])
PX, PY = 2.02, -3.28; PQ = T(PX, PY, 1.875) @ RX(2.2) @ RY(-1.4); r0_, r1_ = .195, .165
pd.lathe([(r0_, 0), (r0_ + .001, .004), (r1_ + .001, .196), (r1_, .20), (r1_ - .0015, .198), (r0_ - .0015, .003), (r0_, 0)], SHM.mat, PQ, 64, cap=False)
for r_, z_ in ((r0_ - .001, .003), (r1_ - .001, .197)): pd.tube([(r_ * cos(t), r_ * sin(t), z_) for t in [2 * pi * i / 48 for i in range(48)]], .0022, KNOB, PQ, 6, closed=True)
for a in (0, 120, 240): pd.tube([(.02 * cos(rad(a)), .02 * sin(rad(a)), .16), (r1_ * cos(rad(a)), r1_ * sin(rad(a)), .196)], .0016, KNOB, PQ, 6)
pd.lathe([(.0, .055), (.012, .058), (.026, .078), (.030, .098), (.022, .125), (.0135, .145), (.0135, .160)], plain("bulb_opal", (.78, .77, .73), .25), PQ, 22); pd.lathe([(.0175, .145), (.0195, .15), (.0195, .205), (.012, .222), (.004, .226)], KNOB, PQ, 20)
pd.tube(smooth([(PX - .004, PY - .006, 2.095), (PX + .001, PY - .012, 2.25), (PX - .002, PY - .017, 2.42), (PX - .001, PY - .018, 2.53)], 6), .0033, BLACK, None, 8); pd.lathe([(.055, 0), (.052, -.012), (.02, -.024), (.006, -.026)][::-1], WHITEP, T(PX - .001, PY - .018, 2.5495), 28); pd.obj(angle=50)
