"""Australia layout and height field, wedge-local metres"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
from geo_common import *
fbm, smooth = wd.fbm, wd.smooth
WATER = np.array([(-420, 660), (-276, 667), (-238, 699), (-198, 708), (-172, 690), (-152, 656), (-120, 640), (-93, 648), (-80, 672), (-56, 685), (-33, 673), (-24, 645), (-14, 612), (46, 612), (48.6, 617),
                  (49.6, 706), (66, 728.5), (93, 737.3), (119, 737.3), (146, 728.5), (162.4, 706), (163.4, 600), (186, 584), (226, 588), (262, 607), (420, 620), (700, 900), (700, 1500), (-22, 1500), (-24, 1185), (-42, 1152), (-112, 1140), (-176, 1140),
                  (-184, 1104), (-272, 1103), (-298, 1104), (-312, 1086), (-300, 1062), (-262, 1048), (-228, 1030), (-206, 1000), (-203, 966), (-212, 950), (-400, 948), (-700, 900)], float)
EAST = np.array([(226, 1008), (216, 962), (234, 920), (270, 893), (322, 884), (366, 897), (420, 905), (700, 960), (700, 1140), (452, 1092), (408, 1072), (366, 1062), (322, 1060), (284, 1066), (256, 1058), (234, 1036)], float)      # ocean headland: harbour suburb, cliffs with lighthouse, surf beach towards the rim
FORT, GOAT = np.array([74.0, 930.0, 24.0]), np.array([-214.0, 858.0, 36.0])            # Fort Denison, Goat Island: x, y, radius
CRUISE_Q = np.array([(-392, 950), (-206, 950)], float); BEACH = np.array([(262, 1058), (284, 1065), (322, 1060), (366, 1062), (408, 1072), (446, 1088)], float)
SEAWALL = np.array([(163.4, 603), (186, 584), (206, 586), (226, 588), (240, 595)], float); GARDEN = np.array([(170, 602), (188, 588), (226, 591), (252, 602), (247, 560), (232, 522), (192, 520), (180, 548), (164, 568), (164, 600)], float)
KATA = [(-176, 492, 27, 22, 25, .3), (-194, 520, 20, 17, 21, 1.1), (-160, 524, 17, 14, 16, 2.0), (-184, 462, 16, 13, 14, .8), (-206, 548, 14, 12, 12, 2.4), (-172, 552, 12, 10, 9, .1), (-164, 468, 9, 8, 7, 1.7), (-188, 542, 9, 8, 8, .5)]      # domes: x, y, a, b, height, turn
SALT = np.array([40.0, 221.0, 40.0, 19.0]); OPAL = np.array([26.0, 156.0, 27.0]); VINE = np.array([(58, 338), (128, 322), (146, 372), (152, 414), (64, 416), (48, 392)], float)
CREEK = catmull([(-62, 300), (-52, 270), (-40, 246), (-17, 214), (-9, 180), (-13, 142), (0, 104), (9, 62)], 14)
TRACK = catmull([(-64, 215), (-44, 228), (-22, 243), (10, 249), (52, 252), (88, 256)], 12); OTRACK = catmull([(-34, 150), (-14, 158), (6, 160), (30, 152), (46, 160)], 10)      # Uluru base road; opal field road
VTRACK = catmull([(-124, 390), (-92, 408), (-40, 414), (20, 412), (60, 420), (110, 422)], 12)
ST_NW = [np.array(q, float) for q in ([(-404, 992), (-372, 996), (-318, 994), (-262, 996), (-224, 992)], [(-410, 1030), (-370, 1032), (-322, 1030), (-276, 1034), (-240, 1010), (-224, 992)], [(-425, 1066), (-384, 1070), (-334, 1066), (-322, 1030)], [(-338, 1146), (-300, 1146), (-250, 1152), (-206, 1160), (-160, 1178), (-90, 1177), (-50, 1174)], [(-404, 1106), (-366, 1108), (-338, 1100), (-334, 1066)], [(-338, 1100), (-330, 1124), (-338, 1146)])]
ST_E = [np.array(q, float) for q in ([(236, 958), (262, 922), (312, 910), (356, 920), (378, 926)], [(236, 958), (246, 984), (300, 974), (352, 976), (396, 980)], [(312, 910), (306, 944), (300, 974), (302, 1000), (300, 1024)], [(246, 984), (258, 1012), (276, 1025), (300, 1024), (344, 1022), (392, 1028), (428, 1040)], [(352, 976), (354, 1000), (344, 1022)], [(306, 944), (350, 948), (384, 952)])]
LUNA, WHEEL, LIGHT, SWIM = (-228.0, 1121.0), (-291.0, 1124.0), (237.0, 1003.0), (206.0, 601.0)
BR_S, BR_N = np.array([-56.0, 668.0]), np.array([-146.0, 1163.0])            # bridge bearings, 503 m
BR_D = (BR_N - BR_S) / np.linalg.norm(BR_N - BR_S); BR_W = np.array([BR_D[1], -BR_D[0]])     # along, and to the right (east)
OP_C, OP_ROT = np.array([106.0, 664.0]), math.radians(-3)       # Opera House podium centre, long axis = +Y rotated
OP_BROAD = np.array([(45, 554), (167, 554), (166, 708), (148, 732), (120, 741), (92, 741), (64, 732), (46, 708)], float)      # promenade round the Opera House
ULU = np.array([26.0, 318.0]); QUAY_Z = 2.6
CITY = np.array([(-34, 612), (60, 612), (160, 600), (178, 560), (160, 430), (-60, 425), (-96, 470), (-92, 560), (-60, 640)], float)
ROAD = catmull([(-13, 66), (-25, 104), (-34, 150), (-64, 215), (-92, 300), (-124, 390), (-146, 470), (-148, 540), (-120, 585), (-80, 560)], 20)    # red dirt road, tip to town
STN = (-140.0, 612.0, math.radians(234))      # cattle station: x, y, turn
_U = np.load(P("countries/au/assets/uluru_raw.npy")); _B = np.median(_U)

def uluru(x, y, full=False):
    """the DEM's shape with flutes that run down the flanks, plunge holes along the top edge, caves and slabs at the foot"""
    a = math.radians(-14); k = .56/8.635*8.635    # metres per DEM pixel in the wedge
    dx, dy = x - ULU[0], y - ULU[1]; u = (dx*math.cos(a) + dy*math.sin(a))/k + 684; v = -(-dx*math.sin(a) + dy*math.cos(a))/k + 528
    h = np.clip((bilinear(_U, u, v) - _B - 14)/330, 0, None); m = smooth(150, 118, np.hypot((u-684)*1.0, (v-528)*1.35)*.56/.56*1.0*.62); h = h*58*m
    dx, dy = x-22, y-318; th = np.arctan2(dy*1.45, dx); rr = np.hypot(dx, dy*1.45); w = .10*fbm(x/19, y/19, 4, 111); cx, cy = np.cos(th + w), np.sin(th + w)
    f1 = np.abs(fbm(cx*7 + 5, cy*7, 3, 112)); f2 = np.abs(fbm(cx*22, cy*22 + 9, 3, 113)); wall = smooth(3, 12, h)*smooth(54, 40, h); fl = (1-smooth(0, .22, f1))*2.6 + (1-smooth(0, .25, f2))*.9
    st = np.abs(fbm((x*.80 + y*.60)/2.1, (y*.80 - x*.60)/34, 4, 114)); rib = (1-smooth(0, .2, st))*.35*smooth(24, 40, h)                                                    # upstanding beds on the back of the rock
    cave = smooth(.30, .46, fbm(cx*4.2 + 2, cy*4.2, 2, 115))*np.exp(-((h-5.0)/3.2)**2)*3.0; z = h - fl*wall - rib - cave + (h > .6)*(.45*fbm(x/5, y/5, 5, 116) + .12*fbm(x/1.3, y/1.3, 3, 117))
    z = np.maximum(z, 0)*smooth(0, .8, h); return (z, np.clip(fl*wall/3.0, 0, 1), np.clip(cave/2.2, 0, 1)) if full else z

def kata(x, y):
    """36 bald domes in small: conglomerate with steep gaps between"""
    h = np.zeros_like(x)
    for a, b, p, q, t, w in KATA:
        dx, dy = x-a, y-b; u, v = dx*math.cos(w) + dy*math.sin(w), -dx*math.sin(w) + dy*math.cos(w); e = np.hypot(u/p, v/q) + .05*fbm(x/9, y/9, 4, int(abs(a))); h = np.maximum(h, t*np.clip(1 - np.clip(e, 0, 1)**3.2, 0, None)**.62)
    return h + (h > .5)*(.5*fbm(x/4, y/4, 4, 71) + .9*np.abs(fbm(x/11, y/11, 3, 72)))

_R = None
def clear_city(x, y):
    """metres to the nearest building (rectangles written by city.py)"""
    global _R
    if _R is None: _R = np.load(P("countries/au/assets/city_rects.npy"))
    d = np.full(x.shape, 99.)
    for a, b, w, h, t in _R: dx, dy = x-a, y-b; u, v = np.abs(dx*math.cos(t) + dy*math.sin(t)) - w/2, np.abs(-dx*math.sin(t) + dy*math.cos(t)) - h/2; d = np.minimum(d, np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0))
    return d
def dcity(x, y): return sdf(x, y, CITY)
def coast(x, y):
    n = 2.6*fbm(x/22, y/22, 5, 3) + 5*fbm(x/70, y/70, 3, 8); urban = np.maximum(smooth(-34, -24, x)*smooth(176, 168, x)*smooth(800, 780, y), np.maximum(smooth(-410, -400, x)*smooth(-196, -204, x)*smooth(968, 956, y)*smooth(925, 935, y), smooth(12, 3, seg_dist(x, y, SEAWALL)[0])))
    d = sdf(x, y, WATER) + n*(1-urban); d = np.maximum(d, -sdf(x, y, EAST) + n*.7*smooth(1, 9, seg_dist(x, y, BEACH)[0])); wob = 3*fbm(x/12, y/12, 4, 9)
    return np.maximum(np.maximum(d, FORT[2] - np.hypot(x-FORT[0], (y-FORT[1])*1.35) + .4*wob), GOAT[2] - np.hypot(x-GOAT[0], (y-GOAT[1])*1.25) + 1.6*wob)          # > 0 on land

def near(x, y, k, f, far):
    """f(x, y) where k holds, a constant elsewhere"""
    k = np.broadcast_to(k, x.shape); o = np.full(x.shape, float(far))
    if k.any(): o[k] = f(x[k], y[k])
    return o
# ---- what lies in the entry face, r along the face and z
TUNN = np.array([(600, -5.0), (640, -7.8), (700, -14.), (750, -21.5), (776, -25.8), (806, -31.5)]); SHAFT = (680., -2.1); DIPRO = (714.6, -3.3, 3.6, 1.75); PLES = (651.5, -.75, 5.5, 1.25); BUR = (703.6, .72)
def seam(r): return -1.95 + .55*np.sin(np.asarray(r)/6.5) + .18*np.sin(np.asarray(r)/1.9)
def dig(r, z):
    """pockets in the face: how deep, how smooth"""
    ro = .06*fbm(r/.8, z/.5, 4, 94); zc = np.interp(r, TUNN[:, 0], TUNN[:, 1]); q = np.abs(z - zc); d = 4.7*smooth(5.32, 5.22, q + .3*ro)*smooth(610.5, 612, r)*smooth(793.5, 792, r); k = smooth(5.7, 5.3, q)*(r > 610)*(r < 794)
    a = np.hypot(np.maximum(np.abs(r-680) - 15.5, 0), (z - seam(r))) + ro; m = smooth(.36, .22, a); d = np.maximum(d, .30*m); k = np.maximum(k, m)
    a = np.maximum(np.abs(r-SHAFT[0])/.72, -(z-SHAFT[1]+1.0)/.2) + 1.2*ro; m = smooth(1.05, .92, a)*(z > SHAFT[1]-1.2); a2 = np.hypot((r-SHAFT[0]-1.7)/2.5, np.where(z > SHAFT[1]-.1, (z-SHAFT[1]+.1)/1.05, (z-SHAFT[1]+.1)/.95)) + 1.2*ro; m2 = smooth(1.02, .9, a2)*(z > SHAFT[1]-1.05); d = np.maximum(d, np.maximum(1.15*m, 1.7*m2)); k = np.maximum(k, np.maximum(m, m2))
    for (r0, z0, a0, b0), dd in ((DIPRO, .85), (PLES, .75)): a = np.maximum(np.abs(r-r0)/a0, np.abs(z-z0)/b0) + .03*fbm(r/1.3, z/1.3, 4, 90); m, m2 = smooth(1.0, .95, a), smooth(1.18, 1.13, a); d = np.maximum(d, (.65*m + .35*m2)*dd*(m2 > 0) + .03*fbm(r/.5, z/.4, 4, 91)*m); k = np.maximum(k, m2)
    u = np.hypot((r-BUR[0])/1.30, (z-BUR[1])/.62) + 1.0*ro; tn, _ = seg_dist(r, z, np.array([(BUR[0]-.7, BUR[1]+.05), (701.5, 1.15), (700.2, 1.85), (699.0, 3.2)])); m = np.maximum(1.45*smooth(1.0, .62, u)**.7, .85*smooth(.36, .22, tn + ro)); d = np.maximum(d, m); return d, np.maximum(k, smooth(0, .3, m))
def height(x, y, full=False):
    x, y = np.asarray(x, float), np.asarray(y, float)
    if x.ndim == 0 and y.ndim == 0 and not full: return float(height(x[None], y[None])[0])
    x, y = np.broadcast_arrays(x, y); d = coast(x, y); r = np.hypot(x, y); ed = (wd.HALF - np.abs(np.arctan2(x, y)))*r
    dc = sdf(x, y, CITY); city = smooth(26, -10, dc); op = smooth(8, 0, np.maximum(np.abs(x-106)-60, np.abs(y-664)-96))
    # outback: long red dunes, stony flats and sand sheets
    w = x*.5 + y*.87 + 22*fbm(x/140, y/140, 3, 20); dn = np.abs(np.sin(w/21)); flat_ = np.minimum(np.minimum(np.hypot((x-SALT[0])/SALT[2], (y-SALT[1])/SALT[3])*30-30, np.hypot(x-OPAL[0], y-OPAL[1])-OPAL[2]), sdf(x, y, VINE)); dune = 2.3*(1-dn)**1.7*(.55+.9*fbm(x/90, y/90, 3, 21)+.3)*smooth(0, 22, flat_)
    out = 3.0 + 1.6*fbm(x/80, y/80, 5, 22) + np.clip(dune, 0, None)*smooth(2, 26, ed) + .10*fbm(x/3.1, y/3.1, 4, 23)
    yl = y < 640; cr = near(x, y, yl, lambda a, b: seg_dist(a, b, CREEK)[0], 999); cs_ = near(x, y, yl, lambda a, b: seg_dist(a, b, CREEK)[1], 0); cw = 5.5 + 2.2*np.sin(cs_/23) + 2*fbm(x/17, y/17, 3, 81); out = out + .5*smooth(16, 8, cr) - 2.0*smooth(cw+3.5, cw-1.5, cr); bed_c = smooth(cw+1.5, cw-1.5, cr)
    sl = np.hypot((x-SALT[0])/SALT[2], (y-SALT[1])/SALT[3]) + .13*fbm(x/15, y/15, 4, 82); lake = smooth(1.12, .98, sl); out = out*(1-smooth(1.7, 1.0, sl)) + (1.55 + .7*smooth(1.0, 1.6, sl))*smooth(1.7, 1.0, sl)
    op_ = np.hypot(x-OPAL[0], y-OPAL[1]); opal = smooth(OPAL[2]+7, OPAL[2]-8, op_ + 6*fbm(x/14, y/14, 3, 83)); gx, gy = np.floor(x/6.5), np.floor(y/6.5); hx = np.abs(np.sin(gx*127.1 + gy*311.7)*43758.5) % 1; hy = np.abs(np.sin(gx*269.5 + gy*183.3)*43758.5) % 1; mo = np.hypot(x - (gx + .3 + .4*hx)*6.5, y - (gy + .3 + .4*hy)*6.5); heap = 1.5*(.4 + hx*.6)*np.clip(1 - mo/(1.4 + hy*1.5), 0, 1)**.8*(hy > .28); out = out + opal*heap
    vi = smooth(4, -6, sdf(x, y, VINE)); out = out*(1-vi) + (3.4 + 2.6*fbm(x/75, y/75, 2, 84) + .035*(y-338))*vi
    for L_, wd_ in ((ROAD, 1.), (TRACK, .72), (OTRACK, .7), (VTRACK, .7)): rd = near(x, y, yl, lambda a, b: seg_dist(a, b, L_)[0], 999); rw_ = smooth(9*wd_, 4.2*wd_, rd); fd = 1 - .8*smooth(9, 4, cr); out = out*(1-rw_) + (3.2 + 1.2*fbm(x/90, y/90, 2, 5) - 1.3*smooth(12, 4, cr))*rw_ - .12*rw_ + .05*np.abs(np.sin(rd*2.2))*rw_; rw = rw_ if L_ is ROAD else np.maximum(rw, rw_)
    q = smooth(44, 28, np.hypot(x - STN[0] + 9, y - STN[1] + 12)); out = out*(1-q) + (3.3 + .12*fbm(x/7, y/7, 3, 24))*q; kt = near(x, y, (y > 430) & (y < 590) & (x < -130), kata, 0.); out = out + kt
    town = 3.0 + 15*smooth(610, 470, y)*smooth(400, 470, y) + 10*np.exp(-(((x+52)/38)**2 + ((y-585)/45)**2)); town = np.where(y > 600, QUAY_Z, town); gd = smooth(4, -10, sdf(x, y, GARDEN)); lawn = 2.7 + 5.5*smooth(3, 62, d) + 1.0*fbm(x/22, y/22, 3, 85); town = town*(1-gd) + lawn*gd; cg = np.maximum(city, gd)
    nm = np.maximum(smooth(900, 930, y), smooth(-150, -165, x)*smooth(800, 815, y)); nm = np.where((y > 800) & (y < 1000), 1.0, nm); north = 3.0 + 15*smooth(2, 48, d)*(.70+.5*fbm(x/60, y/60, 4, 31)); beast = smooth(120, 205, x)*smooth(850, 880, y); cl = beast*smooth(292, 262, x)*smooth(945, 980, y); north = north + 11*cl*smooth(0, 14, d); fo = np.hypot(x-FORT[0], (y-FORT[1])*1.35); north = np.where(fo < 40, 2.4, north)
    st = near(x, y, y > 885, lambda a, b: np.max([smooth(4.2, 3.2, seg_dist(a, b, L_)[0]) for L_ in ST_NW + ST_E], 0), 0.)
    land = out*(1-cg) + town*cg; land = land*(1-nm) + north*nm; lim = smooth(0, 55, ed); land = np.where(ed < 55, np.minimum(land, 6 + 60*lim), land)
    uk = (y > 200) & (y < 450) & (np.abs(x) < 180); ul = np.zeros(x.shape); flu = np.zeros(x.shape); cav = np.zeros(x.shape)
    if np.any(uk): ul[uk], flu[uk], cav[uk] = uluru(x[uk], y[uk], True)
    land = land + ul
    # shore: quay walls in town and at the cruise terminal, seawall at the garden, sand on the red side and on the surf beach, sandstone shelf in the north
    nwq = smooth(-410, -404, x)*smooth(-203, -209, x)*(y > 930)*(y < 990); sw = (seg_dist(x, y, SEAWALL)[0] < 14)*(x > 163.4)*(x < 238); hard = np.clip(np.maximum(np.maximum(smooth(-46, -30, x)*smooth(182, 168, x)*(y < 800), nwq*(d < 40)), np.maximum(sw, fo < 40)), 0, 1)
    sh = np.clip(d, 0, None); bd = seg_dist(x, y, BEACH)[0]; bm = smooth(34, 20, bd)*smooth(256, 272, x); beach = np.minimum(land, .25 + sh*.085 + .3*fbm(x/14, y/14, 3, 40)); surf = np.minimum(land, .15 + sh*.12 + .12*fbm(x/9, y/9, 3, 42)); rocky = np.minimum(land, 1.2 + sh*(.8 + 1.6*cl) + 1.2*fbm(x/6, y/6, 4, 41)); soft = beach*(1-nm) + (rocky*(1-bm) + surf*bm)*nm
    qz = np.where(op > 0, QUAY_Z, np.where(d < np.where(nwq > 0, 26, np.where(sw, 3.5, 14)), QUAY_Z, land)); land = np.where(hard > .5, qz, np.where(sh < 60, soft, land))
    dp = np.clip(-d, 0, None); bed = -(1.2 + 26*smooth(0, 95, dp)) + (2.2*fbm(x/30, y/30, 5, 50) + .5*fbm(x/5, y/5, 4, 51))*smooth(0, 30, dp); surfz = beast*smooth(1040, 1060, y); bed = bed*(1-surfz) - surfz*(.5 + .055*dp + .5*fbm(x/16, y/16, 3, 52)); bed = np.where(hard > .5, np.minimum(bed, np.where(fo < 40, -3, np.where(sw, -1.2 - .22*dp, -6))), bed)
    wreck = np.exp(-(((x+281)/22)**2 + ((y-708)/17)**2)); bed = bed*(1-wreck*.5) - 24*wreck*.5
    hole = np.exp(-(((x-262)/30)**2 + ((y-652)/26)**2)); bed = bed - 8*np.clip(hole*1.5, 0, 1)*smooth(3, 22, dp); reef = np.exp(-(((x-268)/34)**2 + ((y-640)/36)**2))*smooth(8, 26, dp); bed = bed + reef*(1.7*np.abs(fbm(x/7, y/7, 4, 53)) + .9*fbm(x/2.6, y/2.6, 3, 54))          # where the flight leaves: reef with room for the camera
    rf = x*math.sin(wd.HALF) + y*math.cos(wd.HALF); df = x*-math.cos(wd.HALF) + y*math.sin(wd.HALF); kb = (df > -9) & (df < 40) & (rf > 655) & (rf < 760) & (d < 0)          # reef towers beside the lane and the ledge that holds the wreck, in face coordinates (r along, d inwards)
    if np.any(kb):
        a_, b_ = rf[kb] + 1.6*fbm(x[kb]/5, y[kb]/5, 3, 57), df[kb] + 1.6*fbm(x[kb]/5, y[kb]/5, 3, 58); B_ = bed[kb]; led = smooth(9, 2, np.abs(a_-712))*smooth(19, 10, b_); B_ = np.where(B_ < -19.6, B_*(1-led) + -19.6*led, B_)
        for r0, d0, R0, top in ((727, 7, 10, -9.5), (736, 17, 10, -13), (722, 24, 9, -14.5), (684, 15, 6.5, -7.5), (677, 6, 5, -4.2), (690, 26, 7, -11.5), (748, 8, 9, -16)): k_ = smooth(R0, R0*.42, np.hypot(a_-r0, b_-d0)); B_ = np.maximum(B_, B_*(1-k_) + (top + 1.8*fbm(x[kb]/2.6, y[kb]/2.6, 4, 59))*k_)
        bed = bed.copy(); bed[kb] = B_; reef = reef.copy(); reef[kb] = np.maximum(reef[kb], .8*smooth(3, 20, dp[kb]))
    z = np.where(d > 0, land, bed)
    if not full: return z
    grass = np.clip(np.maximum(nm*smooth(1, 6, d)*(1-bm*smooth(28, 21, sh))*(fo > 40), gd*(d > 0)), 0, 1)*(d > 0)
    return z, dict(land=(d > 0).astype(float), city=np.clip(city*(1-gd) + nwq*(d < 27), 0, 1)*(d > 0), rock=np.clip(ul/6, 0, 1), kata=np.clip(kt/2, 0, 1), beach=np.maximum(smooth(22, 3, d)*(1-nm), bm*smooth(30, 22, sh))*(d > 0)*(1-hard), north=grass, road=rw*(1-cg)*(1-nm), sea=np.clip(-z/30, 0, 1)*(d <= 0), edge=np.clip(ed/40, 0, 1), salt=lake*(1-cg), creek=bed_c*(1-cg)*(1-nm), opal=opal*(1-cg), vine=vi, tar=np.maximum(st*nm*(d > 0), near(x, y, (y > 405) & (y < 612) & (x > -110) & (x < 185), lambda a, b: smooth(2.7, 3.0, clear_city(a, b))*smooth(-1, -5, sdf(a, b, CITY)), 0.)*city*(1-gd)), reef=reef, flute=flu, cave=cav)
